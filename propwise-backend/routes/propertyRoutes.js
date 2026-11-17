import express from 'express';
import Property from '../models/Property.js';
import { 
  getProperties, 
  createProperty, 
  getPropertyById, 
  deleteProperty,        
  updatePropertyStatus,   
  updateProperty,
  incrementPropertyViews,
  getAdminDashboardStats,
  generateAIVerdict,
  generateAreaIntelligence,
  comparePropertiesByIntent
} from '../controllers/propertyController.js';

import { protect } from '../middleware/authMiddleware.js'; 
import { requireAdmin } from '../middleware/adminMiddleware.js';
import { upload } from '../config/cloudinary.js';

const router = express.Router();

// ---> Fetch Routes <---
router.get('/', getProperties);

// ---> Create Property with Image Upload (up to 5 images) <---
router.post('/', protect, upload.array('images', 5), createProperty);

// ---> AI Evaluation & Area Intelligence Routes <---
router.post('/ai-evaluate', protect, generateAIVerdict);
router.post('/ai-area-intel', protect, generateAreaIntelligence);

// ---> Admin Stats & Matchmaker Routes (MUST go before /:id routes) <---
router.get('/admin-stats', protect, requireAdmin, getAdminDashboardStats);
router.post('/ai-matchmaker', protect, comparePropertiesByIntent);

// ---> Peer-Benchmarked 4-Goal AI Evaluation (Saved to MongoDB) <---
router.post('/:id/ai-evaluate-goals', async (req, res) => {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }

    // 1. Resolve the true human-readable Area Name (never use a 24-char MongoDB hex ID)
    let areaName = req.body?.areaName || property.customArea || '';

    if ((!areaName || /^[0-9a-fA-F]{24}$/.test(areaName.trim())) && property.areaId) {
      try {
        const AreaModel = (await import('../models/Area.js')).default;
        const areaDoc = await AreaModel.findById(property.areaId);
        if (areaDoc && areaDoc.name) {
          areaName = areaDoc.name;
        }
      } catch (err) {
        console.log('Could not lookup Area model by ID:', err.message);
      }
    }

    // Fallback if areaName is still empty or accidentally holds a 24-char ObjectId
    if (!areaName || /^[0-9a-fA-F]{24}$/.test(areaName.trim())) {
      areaName = property.customArea && !/^[0-9a-fA-F]{24}$/.test(property.customArea.trim())
        ? property.customArea
        : 'Delhi-NCR';
    }

    const baseAreaKeyword = areaName.split(',')[0].trim();
    const areaRegex = new RegExp(baseAreaKeyword, 'i');

    // 2. Match ALL properties in this same area (by areaId OR by customArea/title name)
    const orConditions = [
      { customArea: { $regex: areaRegex } },
      { title: { $regex: areaRegex } }
    ];
    if (property.areaId) {
      orConditions.push({ areaId: property.areaId.toString() });
    }

    const [similarAreaProperties, totalPlatformCount] = await Promise.all([
      Property.find({ $or: orConditions }).select('title price rentAmount type listingPurpose areaSqFt'),
      Property.countDocuments()
    ]);

    const peerCount = Math.max(1, similarAreaProperties.length);

    // Helper to convert price strings ("1.45 Cr", "85 Lakh", "45,000") to Lakhs for accurate local comparison
    const parsePriceToLakhs = (priceStr) => {
      if (!priceStr) return 0;
      const clean = String(priceStr).toLowerCase().replace(/,/g, '').trim();
      const num = parseFloat(clean.match(/[\d.]+/)?.[0] || 0);
      if (!num) return 0;
      if (clean.includes('cr')) return num * 100;
      if (clean.includes('lakh') || clean.includes('lac')) return num;
      if (num > 100000) return num / 100000;
      return num;
    };

    const currentPriceLakhs = parsePriceToLakhs(property.price || property.rentAmount);
    const peerPrices = similarAreaProperties
      .map(p => parsePriceToLakhs(p.price || p.rentAmount))
      .filter(v => v > 0);

    const avgAreaLakhs = peerPrices.length > 0
      ? peerPrices.reduce((a, b) => a + b, 0) / peerPrices.length
      : currentPriceLakhs;

    const formattedAreaAvg = avgAreaLakhs >= 100
      ? `₹${(avgAreaLakhs / 100).toFixed(2)} Cr`
      : avgAreaLakhs > 0
      ? `₹${Math.round(avgAreaLakhs)} Lakhs`
      : (property.price || property.rentAmount || 'Market Rate');

    const prompt = `
      You are PropWise AI. Evaluate this property strictly by comparing it against similar properties listed in the SAME area (${areaName}) on our PropWise platform, not general global listings.

      Property Under Evaluation:
      - Title: ${property.title}
      - Micro-Market / Area: ${areaName}
      - Property Type: ${property.type} (${property.listingPurpose || 'Sell'})
      - Size: ${property.areaSqFt} Sq.Ft | Bedrooms: ${property.bedrooms || 'N/A'}
      - Price: ${property.listingPurpose === 'Rent' ? property.rentAmount : property.price}

      PropWise Local Area Inventory Benchmark:
      - Properties listed in ${areaName} on PropWise: ${peerCount} similar properties
      - Total properties listed on PropWise site when evaluated: ${totalPlatformCount} total listings
      - Average price of the ${peerCount} peer properties in ${areaName}: ${formattedAreaAvg}

      Score this property from 0 to 100 overall and across the 4 specific buyer goals below.
      Return ONLY raw valid JSON (no markdown backticks) in this exact format:
      {
        "score": 93,
        "verdict": "High capital appreciation and verified market pricing vs ${peerCount} peer listings in ${areaName}.",
        "reason": "Benchmarked against ${peerCount} similar properties in ${areaName} (Area Avg: ${formattedAreaAvg}) out of ${totalPlatformCount} total PropWise listings.",
        "bestFor": "Homebuyers & Long-term Investors",
        "explanation": "2-sentence detailed explanation comparing its price/Sq.Ft and configuration against the ${peerCount} properties in ${areaName}.",
        "goalScores": {
          "capitalGrowth": {
            "score": 94,
            "note": "1-sentence verdict on Long-Term Capital Growth & appreciation potential in ${areaName}."
          },
          "rentalYield": {
            "score": 87,
            "note": "1-sentence verdict on Rental Income & monthly cashflow yield in ${areaName}."
          },
          "shortTermFlip": {
            "score": 83,
            "note": "1-sentence verdict on Short-Term Flip & resale liquidity speed vs ${peerCount} local peers."
          },
          "selfUse": {
            "score": 92,
            "note": "1-sentence verdict on Self-Use & Family Living comfort and layout convenience."
          }
        }
      }
    `;

    let aiResult = null;

    // 3. Try Google Gemini first, then Groq LPU fallback, then deterministic local-area calculation
    try {
      if (process.env.GEMINI_API_KEY) {
        const { GoogleGenAI } = await import('@google/genai');
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt
        });
        const text = response.text.replace(/```json|```/g, '').trim();
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) aiResult = JSON.parse(jsonMatch[0]);
      }
    } catch (geminiErr) {
      console.log('Gemini busy for goal evaluation, switching to Groq LPU fallback...');
      try {
        if (process.env.GROQ_API_KEY) {
          const Groq = (await import('groq-sdk')).default;
          const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
          const completion = await groq.chat.completions.create({
            model: 'llama-3.1-8b-instant',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3
          });
          const raw = completion.choices[0]?.message?.content || '';
          const jsonMatch = raw.match(/\{[\s\S]*\}/);
          if (jsonMatch) aiResult = JSON.parse(jsonMatch[0]);
        }
      } catch (groqErr) {
        console.log('Using deterministic area-peer calculation.');
      }
    }

    // Deterministic Local-Area Peer Fallback (guarantees 100% reliability even if API quota is exhausted)
    if (!aiResult || !aiResult.goalScores) {
      const priceRatio = avgAreaLakhs > 0 && currentPriceLakhs > 0 ? currentPriceLakhs / avgAreaLakhs : 1;
      const valueAdjustment = priceRatio <= 1.0 ? 5 : priceRatio <= 1.15 ? 2 : -3;
      const baseScore = Math.min(96, Math.max(78, (property.aiSuitability?.score || 88) + valueAdjustment));

      aiResult = {
        score: baseScore,
        verdict: priceRatio <= 1.05
          ? `Competitive valuation against ${peerCount} peer listings in ${areaName} with strong appreciation.`
          : `Premium listing in ${areaName} benchmarked against ${peerCount} local peer properties.`,
        reason: `Benchmarked against ${peerCount} properties listed in ${areaName} (Peer Avg: ${formattedAreaAvg}) out of ${totalPlatformCount} total properties on PropWise.`,
        bestFor: property.aiSuitability?.bestFor || 'Homebuyers & Long-term Investors',
        explanation: `Compared directly to ${peerCount} active listings in ${areaName} on PropWise, this ${property.areaSqFt} sq.ft ${property.type} offers verified livability and strong micro-market fundamentals.`,
        goalScores: {
          capitalGrowth: {
            score: Math.min(98, baseScore + 3),
            note: `High appreciation trajectory compared to ${peerCount} peer properties listed in ${areaName}.`
          },
          rentalYield: {
            score: Math.min(95, baseScore - 2),
            note: `Steady passive monthly cashflow backed by tenant demand in ${areaName}.`
          },
          shortTermFlip: {
            score: Math.min(94, priceRatio <= 1.0 ? baseScore + 2 : baseScore - 4),
            note: priceRatio <= 1.0
              ? `Priced attractively vs ${formattedAreaAvg} area average, supporting faster resale liquidity.`
              : `Best suited for medium-to-long term holding rather than immediate short-term flip.`
          },
          selfUse: {
            score: Math.min(97, baseScore + 1),
            note: `Spacious ${property.areaSqFt} sq.ft ${property.furnishing || ''} layout ideal for family comfort in ${areaName}.`
          }
        }
      };
    }

    // 4. Permanently save inside property.aiSuitability in MongoDB
    property.aiSuitability = {
      ...(property.aiSuitability || {}),
      score: aiResult.score || property.aiSuitability?.score || 90,
      verdict: aiResult.verdict || property.aiSuitability?.verdict,
      reason: `Benchmarked against ${peerCount} properties listed in ${areaName} (Peer Avg: ${formattedAreaAvg}) out of ${totalPlatformCount} total properties on PropWise.`,
      bestFor: aiResult.bestFor || property.aiSuitability?.bestFor || 'Homebuyers & Long-term Investors',
      explanation: aiResult.explanation || property.aiSuitability?.explanation,
      peerCount,
      totalPlatformCount,
      areaAvgPrice: formattedAreaAvg,
      goalScores: aiResult.goalScores,
      lastEvaluatedAt: new Date()
    };

    await property.save();

    res.status(200).json({
      success: true,
      aiSuitability: property.aiSuitability,
      property
    });
  } catch (error) {
    console.error('Error in AI goal evaluation:', error);
    res.status(500).json({ message: 'Failed to evaluate property goals', error: error.message });
  }
});

// ---> Single Property Routes <---
router.get('/:id', getPropertyById); 

// ---> Increment Views Route <---
router.post('/:id/view', incrementPropertyViews); 

// ---> Full Edit / Update Route with Image Upload <---
router.put('/:id', protect, upload.array('images', 5), updateProperty); 

// ---> Delete and Status Routes <---
router.delete('/:id', protect, deleteProperty); 
router.patch('/:id', protect, updatePropertyStatus); 

export default router;