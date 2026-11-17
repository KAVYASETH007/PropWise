import express from 'express';
import Area from '../models/Area.js';
import { getAreas, getAreaById } from '../controllers/areaController.js';

const router = express.Router();

// ---> Smart Groq LPU Helper: Automatically tries active models so 404 model_not_found never happens <---
const callGroqWithFallbackModels = async (prompt) => {
  if (!process.env.GROQ_API_KEY) return null;

  try {
    const Groq = (await import('groq-sdk')).default;
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const candidateModels = [
      process.env.GROQ_MODEL,
      'llama-3.3-70b-versatile',
      'llama-3.1-70b-versatile',
      'gemma2-9b-it',
      'llama3-70b-8192',
      'llama3-8b-8192',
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
        continue;
      }
    }
  } catch (err) {
    console.log('Groq SDK initialization fallback:', err.message);
  }
  return null;
};

// ---> Smart Gemini Helper: Tries valid Gemini models if Groq is unavailable <---
const callGeminiWithFallback = async (prompt) => {
  if (!process.env.GEMINI_API_KEY) return null;

  try {
    const { GoogleGenAI } = await import('@google/genai');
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
    // Silently continue to deterministic fallback
  }
  return null;
};

// Fetch all areas
router.get('/', getAreas);

// ---> 1. Groq LPU Multi-Area Investment Advisor ("Ask AI Where to Invest" on CompareAreas) <---
router.post('/compare-advice', async (req, res) => {
  try {
    const { areaIds, areas } = req.body;

    let selectedAreas = areas || [];
    if ((!selectedAreas || selectedAreas.length === 0) && Array.isArray(areaIds) && areaIds.length > 0) {
      selectedAreas = await Area.find({ _id: { $in: areaIds } });
    }

    if (!selectedAreas || selectedAreas.length < 2) {
      return res.status(400).json({ message: 'Please select at least 2 areas to compare.' });
    }

    // Increment BOTH Views and Trackers (userInterest.shortlists) in MongoDB when AI investment advice is requested
    const idsToUpdate = (areaIds && areaIds.length > 0)
      ? areaIds
      : selectedAreas.map(a => a._id || a.id).filter(Boolean);

    if (idsToUpdate.length > 0) {
      await Area.updateMany(
        { _id: { $in: idsToUpdate } },
        {
          $inc: {
            'userInterest.views': 1,
            'userInterest.shortlists': 1
          }
        }
      ).catch(err => console.error('Error updating trackers on compare-advice:', err));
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

    // 1. Primary: Try active Groq LPU models
    let aiResponse = await callGroqWithFallbackModels(prompt);

    // 2. Fallback: Try Gemini if Groq key is missing/busy
    if (!aiResponse) {
      aiResponse = await callGeminiWithFallback(prompt);
    }

    // 3. Deterministic Fallback (100% reliable)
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
});

// ---> Batch Increment Area Trackers (Placed BEFORE /:id so Express routes it properly) <---
router.post('/track-multiple', async (req, res) => {
  try {
    const { areaIds, areaNames } = req.body;

    if (Array.isArray(areaIds) && areaIds.length > 0) {
      await Area.updateMany(
        { _id: { $in: areaIds } },
        { $inc: { 'userInterest.shortlists': 1 } }
      );
    }

    if (Array.isArray(areaNames) && areaNames.length > 0) {
      for (const name of areaNames) {
        if (name && name.trim()) {
          await Area.updateMany(
            { name: { $regex: name.trim(), $options: 'i' } },
            { $inc: { 'userInterest.shortlists': 1 } }
          );
        }
      }
    }

    res.status(200).json({ success: true, message: 'Area trackers incremented successfully' });
  } catch (error) {
    console.error('Error in track-multiple:', error);
    res.status(500).json({ message: 'Failed to increment area trackers', error: error.message });
  }
});

// Fetch specific area by ID
router.get('/:id', getAreaById);

// ---> Increment area views (Supports both POST and PATCH) <---
const handleIncrementView = async (req, res) => {
  try {
    const updatedArea = await Area.findByIdAndUpdate(
      req.params.id,
      { $inc: { 'userInterest.views': 1 } },
      { new: true }
    );
    if (!updatedArea) {
      return res.status(404).json({ message: 'Area not found' });
    }
    res.status(200).json(updatedArea);
  } catch (error) {
    res.status(500).json({ message: 'Failed to increment area views', error: error.message });
  }
};

router.post('/:id/view', handleIncrementView);
router.patch('/:id/view', handleIncrementView);

// ---> Increment single area tracker directly (Supports both POST and PATCH) <---
const handleIncrementTracker = async (req, res) => {
  try {
    const updatedArea = await Area.findByIdAndUpdate(
      req.params.id,
      { $inc: { 'userInterest.shortlists': 1 } },
      { new: true }
    );
    if (!updatedArea) {
      return res.status(404).json({ message: 'Area not found' });
    }
    res.status(200).json(updatedArea);
  } catch (error) {
    res.status(500).json({ message: 'Failed to increment area trackers', error: error.message });
  }
};

router.post('/:id/track', handleIncrementTracker);
router.patch('/:id/track', handleIncrementTracker);

// ---> 2. Generate live AI verdict for Emerging & Upcoming Area Cards using Groq LPU <---
router.post('/:id/ask-ai', async (req, res) => {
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
      - Growth Factors: ${(area.growthFactors || []).join(', ')}
      - Risks: ${(area.risks || []).join(', ')}
      - Price Trend: ${area.priceTrend || 'Appreciating'} | Rental Potential: ${area.rentalPotential || 'Moderate-High'}

      Generate a concise, high-impact investment verdict for the area card.
      Return ONLY raw valid JSON (no markdown backticks) in this exact format:
      {
        "score": 91,
        "tag": "Strong Buy - High Appreciation",
        "verdict": "2-sentence sharp investment verdict explaining why ${area.name} is a top ${area.category} pick and who should invest here.",
        "riskLevel": "Low-Moderate"
      }
    `;

    // 1. Primary: Try active Groq LPU models
    let aiData = await callGroqWithFallbackModels(prompt);

    // 2. Fallback: Gemini if Groq is unavailable
    if (!aiData) {
      aiData = await callGeminiWithFallback(prompt);
    }

    // 3. Deterministic Fallback
    if (!aiData || !aiData.verdict) {
      aiData = {
        score: area.score || (area.category === 'Emerging' ? 91 : 88),
        tag: area.category === 'Emerging' ? 'High-Conviction Growth Hub' : 'Early-Mover Greenfield Pick',
        verdict: `${area.name} in ${area.city || 'Delhi-NCR'} exhibits strong upside backed by ${(area.growthFactors && area.growthFactors[0]) || 'major infrastructure upgrades'}. Well-positioned for ${area.category === 'Emerging' ? '3-5 year capital appreciation and steady rental demand' : 'long-term multi-bagger land and township appreciation'}.`,
        riskLevel: area.category === 'Emerging' ? 'Low-Moderate' : 'Moderate (Long Horizon)'
      };
    }

    // Save permanently into the Area document in MongoDB + bump views
    area.score = aiData.score || area.score || 89;
    area.aiRecommendation = {
      tag: aiData.tag || area.aiRecommendation?.tag || 'High-Growth Micro-Market',
      verdict: aiData.verdict,
      riskLevel: aiData.riskLevel || area.aiRecommendation?.riskLevel || 'Moderate'
    };

    if (!area.userInterest) {
      area.userInterest = { views: 0, shortlists: 0 };
    }
    area.userInterest.views = (area.userInterest.views || 0) + 1;

    await area.save();

    res.status(200).json({
      success: true,
      verdict: area.aiRecommendation.verdict,
      score: area.score,
      aiRecommendation: area.aiRecommendation,
      area
    });
  } catch (error) {
    console.error('Error generating Groq area verdict:', error);
    res.status(500).json({ message: 'Failed to generate AI verdict', error: error.message });
  }
});

export default router;