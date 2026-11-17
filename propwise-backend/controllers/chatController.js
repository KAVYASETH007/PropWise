import Property from '../models/Property.js';
import Area from '../models/Area.js';
import Chat from '../models/Chat.js';
import { Groq } from 'groq-sdk';
import XLSX from 'xlsx';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Helper to query Groq starting with your working model ("openai/gpt-oss-20b") + safe fallbacks
const queryGroqChatWithFallbacks = async (messagesPayload) => {
  const candidateModels = [
    process.env.GROQ_MODEL,
    'openai/gpt-oss-20b',
    'llama-3.3-70b-versatile',
    'llama-3.1-70b-versatile',
    'llama3-70b-8192',
    'llama3-8b-8192',
    'gemma2-9b-it'
  ].filter(Boolean);

  for (const modelName of candidateModels) {
    try {
      const completion = await groq.chat.completions.create({
        messages: messagesPayload,
        model: modelName,
        temperature: 0.3,
        max_completion_tokens: 1200,
      });
      const content = completion.choices[0]?.message?.content;
      if (content) return content;
    } catch (err) {
      continue;
    }
  }
  return null;
};

// 1. Fetch ALL chat sessions for the sidebar list
export const getAllChats = async (req, res) => {
  try {
    const chats = await Chat.find({ user: req.user._id })
      .select('title updatedAt')
      .sort({ updatedAt: -1 }); // Show newest chats first
    res.json(chats);
  } catch (error) {
    console.error('Error fetching chat list:', error);
    res.status(500).json({ message: 'Error fetching chat list' });
  }
};

// 2. Fetch messages for a SPECIFIC chat thread
export const getChatHistory = async (req, res) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.id, user: req.user._id });
    if (!chat) return res.json({ messages: [] });
    res.json({ messages: chat.messages });
  } catch (error) {
    console.error('Error fetching chat history:', error);
    res.status(500).json({ message: 'Error fetching chat history' });
  }
};

// 3. Delete a specific chat
export const deleteChat = async (req, res) => {
  try {
    await Chat.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ message: 'Chat deleted successfully' });
  } catch (error) {
    console.error('Error deleting chat:', error);
    res.status(500).json({ message: 'Error deleting chat' });
  }
};

// 4. Handle AI Chat Inference and saving to specific threads
export const chatWithAIConsultant = async (req, res) => {
  try {
    const { message, chatId } = req.body; 
    if (!message) return res.status(400).json({ message: 'Message prompt is required' });

    // 1. Read Excel Research Data safely
    let emergingContext = '';
    let upcomingContext = '';
    try {
      const excelPath = path.join(__dirname, '../seeders/Delhi_NCR_Upcoming_Emerging_Real_Estate_Research_2026 (1).xlsx');
      const workbook = XLSX.readFile(excelPath);
      
      const emergingSheet = workbook.Sheets['Emerging Areas'];
      if (emergingSheet) {
        emergingContext = XLSX.utils.sheet_to_json(emergingSheet).map(row => 
          `- Corridor: ${row['Area / Corridor']} (${row['City / Authority']}) | Driver: ${row['Main growth / price driver']}`
        ).join('\n');
      }

      const upcomingSheet = workbook.Sheets['Upcoming Areas'];
      if (upcomingSheet) {
        upcomingContext = XLSX.utils.sheet_to_json(upcomingSheet).map(row => 
          `- Corridor: ${row['Area / Corridor']} (${row['City / Authority']}) | Catalyst: ${row['Main growth / price driver']}`
        ).join('\n');
      }
    } catch (excelErr) {
      console.log('Excel research file read skipped, using MongoDB Area & Property records.');
    }

    // 2. Fetch Live Areas & Properties from MongoDB so counts and details are 100% accurate
    const [dbAreas, properties, totalPropertiesCount] = await Promise.all([
      Area.find({}).lean(),
      Property.find({}).limit(40).populate('areaId').lean(),
      Property.countDocuments()
    ]);

    const dbAreaContext = dbAreas.map(a =>
      `- ${a.name} (${a.category} Corridor, ${a.city || 'Delhi-NCR'}) | AI Score: ${a.score || 88}/100 | Trend: ${a.priceTrend || 'Rising'} | Verdict: ${a.aiRecommendation?.verdict || a.description || ''}`
    ).join('\n');

    const propertyContext = properties.map(p => {
      const areaLabel = p.areaId?.name || p.customArea || 'Delhi-NCR';
      const priceLabel = p.listingPurpose === 'Rent' ? `${p.rentAmount}/month (Rent)` : `${p.price} (Buy)`;
      const bhkLabel = p.bedrooms ? `${p.bedrooms} BHK` : p.type;
      const aiScore = p.aiSuitability?.score || 88;
      return `- Title: ${p.title} | Location: ${areaLabel} | Config: ${bhkLabel} (${p.type}) | Price: ${priceLabel} | Size: ${p.areaSqFt} sq.ft | AI Score: ${aiScore}/100`;
    }).join('\n');

    const fullContext = `
=== PLATFORM SUMMARY ===
Total Verified Properties Listed on PropWise: ${totalPropertiesCount}
Total Tracked Growth Corridors: ${dbAreas.length}

=== TRACKED CORRIDORS (MONGODB) ===
${dbAreaContext}

=== EMERGING AREAS RESEARCH ===
${emergingContext}

=== UPCOMING AREAS RESEARCH ===
${upcomingContext}

=== LIVE PROPERTY LISTINGS ON PROPWISE ===
${propertyContext}
    `.trim();

    // 3. Load existing thread history so follow-up questions have full context
    let existingChat = null;
    if (req.user && req.user._id && chatId) {
      existingChat = await Chat.findOne({ _id: chatId, user: req.user._id });
    }

    const recentHistoryMessages = (existingChat?.messages || [])
      .slice(-6)
      .map(m => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text
      }));

    const systemPrompt = `
You are **PropWise AI Consultant**, an elite, ChatGPT-caliber Delhi-NCR real estate and investment advisor.
Use the provided PropWise platform data to give accurate, well-structured, executive-grade answers.

### Formatting Rules (Follow Strictly):
1. **Direct Opening**: Start with a clear 1-2 sentence direct answer to the user's question, bolding key numbers and locations using \`**bold**\`.
2. **Clean Markdown Tables**: Whenever listing or comparing 2 or more properties or areas, present them in a clean Markdown table:
   | Property / Corridor | Location | Configuration & Size | Price | AI Score & Key Highlight |
3. **Structured Sections & Bullet Points**: Use \`### Section Heading\` and concise bullet points (\`- \`) for growth drivers, rental yields, or alternative recommendations.
4. **Actionable Closing Callout**: End investment or property queries with a single blockquote takeaway line starting with:
   \`> 💡 **PropWise Verdict:** ...\`
5. Never output raw HTML tags (like \`<br>\`) inside tables. Keep every table cell concise and clean.
    `.trim();

    const messagesPayload = [
      { role: 'system', content: systemPrompt },
      ...recentHistoryMessages,
      { role: 'user', content: `Platform Data Context:\n${fullContext}\n\nUser Question: "${message}"` }
    ];

    const reply =
      (await queryGroqChatWithFallbacks(messagesPayload)) ||
      "I couldn't analyze that request right now. Please try again.";
    
    // 4. Save to Database in the correct thread
    let savedChatId = null;
    let savedTitle = "";

    if (req.user && req.user._id) {
      let chat = existingChat;
      
      if (!chat) {
        const title = message.length > 35 ? message.substring(0, 35) + '...' : message;
        chat = new Chat({ user: req.user._id, title, messages: [] });
      }
      
      chat.messages.push({ sender: 'user', text: message });
      chat.messages.push({ sender: 'ai', text: reply });
      await chat.save();
      
      savedChatId = chat._id;
      savedTitle = chat.title;
    }

    res.json({ reply, chatId: savedChatId, title: savedTitle });

  } catch (error) {
    console.error('Groq RAG Chatbot Error:', error);
    res.status(500).json({ message: 'AI Consultant is temporarily busy. Please try again.' });
  }
};