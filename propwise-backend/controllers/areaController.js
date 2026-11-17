import Area from '../models/Area.js';
import Property from '../models/Property.js';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

// Helper that automatically tries active Groq models so a deprecated/disabled model never causes a 404
const callGroqWithFallbackModels = async (prompt) => {
  if (!process.env.GROQ_API_KEY) return null;

  try {
    const Groq = (await import('groq-sdk')).default;
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const candidateModels = [
      process.env.GROQ_MODEL,
      'llama-3.3-70b-versatile',
      'llama3-70b-8192',
      'llama3-8b-8192',
      'gemma2-9b-it',
      'mixtral-8x7b-32768'
    ].filter(Boolean);

    for (const modelName of candidateModels) {
      try {
        const completion = await groq.chat.completions.create({
          model: modelName,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.3
        });
        const raw = completion.choices[0]?.message?.content || '';
        const match = raw.match(/\{[\s\S]*\}/);
        if (match) {
          return JSON.parse(match[0]);
        }
      } catch (err) {
        // Silently try the next active Groq model if one is 404 or rate-limited
        continue;
      }
    }
  } catch (err) {
    console.log('Groq SDK load error:', err.message);
  }
  return null;
};

// Helper to call valid Gemini models if Groq is unavailable
const callGeminiWithFallback = async (prompt) => {
  if (!process.env.GEMINI_API_KEY) return null;

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const geminiModels = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];

    for (const modelName of geminiModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt
        });
        const raw = (response.text || '').replace(/```json|```/g, '').trim();
        const match = raw.match(/\{[\s\S]*\}/);
        if (match) {
          return JSON.parse(match[0]);
        }
      } catch (err) {
        continue;
      }
    }
  } catch (err) {
    console.log('Gemini fallback error:', err.message);
  }
  return null;
};

// 1. Fetch all areas from MongoDB (Used for dropdown filters & listing cards)
export const getAreas = async (req, res) => {
  try {
    const areas = await Area.find(); 
    res.status(200).json(areas); 
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// 2. Fetch a single area by its ID (Used for the Area Dashboard)
export const getAreaById = async (req, res) => {
  try {
    const area = await Area.findById(req.params.id);
    if (!area) {
      return res.status(404).json({ message: 'Area not found' });
    }

    // Count active properties associated with this area
    const activeListingsCount = await Property.countDocuments({ 
      areaId: req.params.id, 
      status: 'Active' 
    });

    // Return area data combined with active listings count
    res.status(200).json({
      ...area.toObject(),
      activeListings: activeListingsCount
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// 3. Increment Area Views (Fixed to match userInterest.views schema)
export const incrementAreaViews = async (req, res) => {
  try {
    const area = await Area.findByIdAndUpdate(
      req.params.id,
      { $inc: { 'userInterest.views': 1 } }, 
      { new: true }
    );
    
    if (!area) {
      return res.status(404).json({ message: 'Area not found' });
    }
    
    res.json({ success: true, views: area.userInterest.views });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update area views', error: error.message });
  }
};

// 4. Generate on-demand AI verdict for a specific area (Used by AreaCard & AreaDetails)
export const generateLiveVerdict = async (req, res) => {
  try {
    const area = await Area.findById(req.params.id);
    if (!area) {
      return res.status(404).json({ message: 'Area not found' });
    }

    const prompt = `
      You are PropWise AI powered by Groq LPU. Evaluate this ${area.category} real estate corridor in ${area.city || 'Delhi-NCR'}:
      - Area Name: ${area.name}
      - Category: ${area.category} Corridor
      - Description: ${area.description}
      - Infrastructure: ${area.infrastructure || 'Expanding metro & expressway links'}
      - Price Trend: ${area.priceTrend || 'Appreciating'}
      - Growth Factors: ${(area.growthFactors || []).join(', ')}

      Generate a fresh, high-impact investment verdict for this area card.
      Return ONLY raw valid JSON (no markdown backticks) in this exact format:
      {
        "score": 91,
        "tag": "Strong Buy - High Appreciation",
        "verdict": "2-sentence punchy real estate market verdict explaining why ${area.name} is a top ${area.category} pick and who should invest here.",
        "riskLevel": "Low-Moderate"
      }
    `;

    // 1. Try Groq LPU first, then valid Gemini models
    let aiData = await callGroqWithFallbackModels(prompt);
    if (!aiData) {
      aiData = await callGeminiWithFallback(prompt);
    }

    // 2. Deterministic fallback so the button never fails even if offline or out of quota
    if (!aiData || !aiData.verdict) {
      aiData = {
        score: area.score || (area.category === 'Emerging' ? 91 : 88),
        tag: area.category === 'Emerging' ? 'High-Conviction Growth Hub' : 'Early-Mover Greenfield Pick',
        verdict: `${area.name} in ${area.city || 'Delhi-NCR'} exhibits strong upside backed by ${(area.growthFactors && area.growthFactors[0]) || 'major infrastructure upgrades'}. Well-positioned for ${area.category === 'Emerging' ? '3-5 year capital appreciation and steady rental demand' : 'long-term multi-bagger land and township appreciation'}.`,
        riskLevel: area.category === 'Emerging' ? 'Low-Moderate' : 'Moderate'
      };
    }

    // Update the database with the fresh verdict
    area.score = aiData.score || area.score || 89;
    area.aiRecommendation = {
      tag: aiData.tag || area.aiRecommendation?.tag || 'High-Growth Micro-Market',
      verdict: aiData.verdict,
      riskLevel: aiData.riskLevel || area.aiRecommendation?.riskLevel || 'Moderate'
    };

    await area.save();

    res.status(200).json({
      success: true,
      verdict: area.aiRecommendation.verdict,
      score: area.score,
      aiRecommendation: area.aiRecommendation,
      area
    });
  } catch (error) {
    console.error('AI Verdict Error:', error);
    res.status(500).json({ message: 'Failed to generate live AI verdict', error: error.message });
  }
};

// 5. Generate Multi-Area "Where to Invest" Advice for CompareAreas.jsx
export const generateCompareAreasAdvice = async (req, res) => {
  try {
    const { areaIds, areas } = req.body;

    let selectedAreas = areas || [];
    if ((!selectedAreas || selectedAreas.length === 0) && Array.isArray(areaIds) && areaIds.length > 0) {
      selectedAreas = await Area.find({ _id: { $in: areaIds } });
    }

    if (!selectedAreas || selectedAreas.length < 2) {
      return res.status(400).json({ message: 'Please select at least 2 areas to compare.' });
    }

    const areaListText = selectedAreas
      .map((a, idx) => `${idx + 1}. ${a.name} (${a.category} Corridor, ${a.city || 'Delhi-NCR'}): Score ${a.score || 88}/100, Price Trend: ${a.priceTrend || 'Rising'}, Rental Potential: ${a.rentalPotential || 'Steady'}, Growth Factors: ${(a.growthFactors || []).join(', ')}`)
      .join('\n');

    const prompt = `
      You are PropWise Chief Real Estate Investment Advisor powered by Groq LPU.
      A user is comparing these ${selectedAreas.length} Delhi-NCR real estate corridors and asking: "Where should I invest?"

      Corridors Being Compared:
      ${areaListText}

      Give clear, sharp investment advice in a few lines covering ALL compared areas and naming the #1 best area to invest in.
      Return ONLY raw valid JSON (no markdown backticks) in this exact format:
      {
        "topPick": "Exact Name of the #1 Recommended Area",
        "overallAdvice": "3-4 concise lines comparing all selected areas and clearly advising where the investor should put their money and why.",
        "areaAdviceList": [
          {
            "areaId": "ID if available or name",
            "areaName": "Exact Area Name",
            "score": 92,
            "tag": "Best for Capital Growth / Best for Early Entry / Best for Rental Yield",
            "shortAdvice": "1-2 concise lines of tailored advice for this specific area."
          }
        ]
      }
    `;

    // 1. Try Groq LPU first, then valid Gemini models
    let aiResponse = await callGroqWithFallbackModels(prompt);
    if (!aiResponse) {
      aiResponse = await callGeminiWithFallback(prompt);
    }

    // 2. Deterministic Fallback
    if (!aiResponse || !aiResponse.topPick) {
      const sorted = [...selectedAreas].sort((a, b) => (b.score || 85) - (a.score || 85));
      const winner = sorted[0];
      aiResponse = {
        topPick: winner.name,
        overallAdvice: `Across ${selectedAreas.map(a => a.name).join(', ')}, ${winner.name} (${winner.category}) stands out as the #1 allocation choice with an AI score of ${winner.score || 90}/100 and strong infrastructure momentum. Investors seeking faster appreciation and liquidity should prioritize ${winner.name}, while pairing it with the other compared corridors based on holding horizon.`,
        areaAdviceList: selectedAreas.map((a, i) => ({
          areaId: a._id,
          areaName: a.name,
          score: a.score || (90 - i * 2),
          tag: a.category === 'Upcoming' ? 'Best for Early-Mover Upside' : 'Best for Balanced Growth & Yield',
          shortAdvice: `${a.name} (${a.category}) offers ${a.priceTrend || 'steady appreciation'} driven by ${(a.growthFactors && a.growthFactors[0]) || 'upcoming expressway & metro connectivity'}.`
        }))
      };
    }

    res.status(200).json({
      success: true,
      ...aiResponse,
      evaluatedAt: new Date()
    });
  } catch (error) {
    console.error('Error in compare-advice:', error);
    res.status(500).json({ message: 'Failed to generate AI comparison advice', error: error.message });
  }
};