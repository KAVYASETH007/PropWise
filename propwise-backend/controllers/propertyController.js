import Property from '../models/Property.js';
import Area from '../models/Area.js';
import User from '../models/User.js';
import { GoogleGenAI } from '@google/genai';
import Groq from 'groq-sdk';
import { sendAlertEmail } from '../utils/sendEmail.js';

// Model names (override in .env when a model is retired)
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';

// Helper function to safely instantiate Groq on demand (prevents startup crash)
const getGroqClient = () => {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("The GROQ_API_KEY environment variable is missing or empty.");
  }
  return new Groq({ apiKey });
};

// Multi-model Groq fallback helper
const callGroqJson = async (prompt) => {
  const groq = getGroqClient();
  const candidateModels = [
    GROQ_MODEL,
    'openai/gpt-oss-20b',
    'llama-3.3-70b-versatile',
    'llama3-70b-8192',
    'llama3-8b-8192',
    'gemma2-9b-it'
  ].filter(Boolean);

  for (const modelName of candidateModels) {
    try {
      const completion = await groq.chat.completions.create({
        messages: [{ role: 'user', content: prompt + '\nReturn ONLY valid JSON with no markdown backticks.' }],
        model: modelName,
        temperature: 0.3
      });
      const text = completion.choices[0]?.message?.content || '';
      const match = text.match(/\{[\s\S]*\}/);
      if (match) return match[0];
    } catch (err) {
      continue;
    }
  }
  throw new Error('All Groq models were unavailable.');
};

// Parses aiSuitability sent either as a JSON string (FormData) or as an object
const parseAiSuitability = (raw) => {
  if (!raw) return undefined;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};

// ---> Send Email & In-App Notifications when a matching property is added <---
const notifyMatchingUsersOnNewProperty = async (newProperty) => {
  try {
    // 1. Resolve human-readable Area Name
    let areaName = (newProperty.customArea || '').trim();
    if (newProperty.areaId) {
      try {
        const areaDoc = await Area.findById(newProperty.areaId);
        if (areaDoc?.name) areaName = areaDoc.name.trim();
      } catch {
        // ignore lookup error
      }
    }
    if (!areaName) areaName = 'Delhi-NCR';

    const propType = (newProperty.type || '').toLowerCase();
    const propPurpose = (newProperty.listingPurpose || 'Sale').toLowerCase();
    const priceDisplay = newProperty.listingPurpose === 'Rent'
      ? `₹${newProperty.rentAmount}/month`
      : `₹${newProperty.price}`;

    // 2. Find all users who opted into Property Alerts (including yourself for testing!)
    const subscribedUsers = await User.find({
      'alertPreferences.enabled': true
    });

    if (!subscribedUsers.length) return;

    for (const subscriber of subscribedUsers) {
      const prefs = subscriber.alertPreferences || {};
      const prefAreas = (prefs.areas || []).map(a => a.toLowerCase().trim()).filter(Boolean);
      const prefTypes = (prefs.propertyTypes || []).map(t => t.toLowerCase().trim()).filter(Boolean);
      const prefPurpose = (prefs.listingPurpose || 'All').toLowerCase();

      const areaLower = areaName.toLowerCase();
      const customAreaLower = (newProperty.customArea || '').toLowerCase();
      const titleLower = (newProperty.title || '').toLowerCase();

      // Match Area: if user left areas empty ("All Areas") or any subscribed area matches areaName/customArea/title
      const matchesArea =
        prefAreas.length === 0 ||
        prefAreas.some(pa =>
          areaLower.includes(pa) ||
          pa.includes(areaLower) ||
          customAreaLower.includes(pa) ||
          titleLower.includes(pa)
        );

      // Match Property Type: if user left types empty ("All Types") or matches newProperty.type
      const matchesType =
        prefTypes.length === 0 ||
        prefTypes.some(pt => propType.includes(pt) || pt.includes(propType));

      // Match Purpose (handles Buy, Sale, Sell, Rent, All)
      const matchesPurpose =
        prefPurpose === 'all' ||
        ((prefPurpose === 'buy' || prefPurpose === 'sale' || prefPurpose === 'sell') &&
          (propPurpose === 'sale' || propPurpose === 'sell')) ||
        prefPurpose === propPurpose;

      if (matchesArea && matchesType && matchesPurpose) {
        const notifTitle = `New ${newProperty.type || 'Property'} in ${areaName}`;
        const notifMessage = `"${newProperty.title}" (${priceDisplay}, ${newProperty.areaSqFt || ''} sq.ft) was just listed in ${areaName} matching your alert preferences!`;

        // Save in-app notification
        subscriber.notifications = subscriber.notifications || [];
        subscriber.notifications.unshift({
          title: notifTitle,
          message: notifMessage,
          propertyId: newProperty._id,
          areaName,
          isRead: false,
          createdAt: new Date()
        });
        await subscriber.save();

        console.log(`🔔 [Property Alert Matched] Notification saved for ${subscriber.email} -> "${newProperty.title}" in ${areaName}`);

        // Send Email Notification via centralized utils/sendEmail.js
        if (subscriber.email) {
          const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
          await sendAlertEmail({
            to: subscriber.email,
            subject: `🔔 PropWise Alert: ${notifTitle} (${priceDisplay})`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
                <div style="background: #0f172a; color: #ffffff; padding: 20px 24px;">
                  <h2 style="margin: 0; font-size: 18px;">PropWise Real Estate Alert</h2>
                  <p style="margin: 4px 0 0; font-size: 12px; color: #94a3b8;">A new property matching your search preferences was just listed!</p>
                </div>
                <div style="padding: 24px; background: #ffffff; color: #1e293b;">
                  <p style="margin-top: 0;">Hi <strong>${subscriber.name}</strong>,</p>
                  <p>A new property in <strong>${areaName}</strong> matching your saved alert criteria has been added to PropWise:</p>
                  <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin: 16px 0;">
                    <h3 style="margin: 0 0 8px; color: #0f172a;">${newProperty.title}</h3>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Location:</strong> ${areaName}</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Type:</strong> ${newProperty.type} (${newProperty.listingPurpose || 'Sale'})</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Price:</strong> <span style="color: #059669; font-weight: bold;">${priceDisplay}</span></p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Area:</strong> ${newProperty.areaSqFt || 'N/A'} Sq.Ft</p>
                  </div>
                  <a href="${frontendUrl}/property/${newProperty._id}" style="display: inline-block; background: #059669; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: bold; font-size: 14px;">View Property on PropWise →</a>
                </div>
              </div>
            `
          });
        }
      }
    }
  } catch (err) {
    console.error('Silent error in notifyMatchingUsersOnNewProperty:', err.message);
  }
};

// 1. Fetch all properties with populated area names
export const getProperties = async (req, res) => {
  try {
    const properties = await Property.find().populate('areaId');
    res.status(200).json(properties);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// 2. Add a new property (UPDATED FOR CLOUDINARY IMAGES + AI EVALUATION + SUBSCRIBER EMAIL ALERTS)
export const createProperty = async (req, res) => {
  try {
    const propertyData = { ...req.body };

    const ai = parseAiSuitability(req.body.aiSuitability);
    if (ai) propertyData.aiSuitability = ai;
    else delete propertyData.aiSuitability;

    if (req.files && req.files.length > 0) {
      const imageUrls = req.files.map(file => file.path);
      propertyData.images = imageUrls;
    }

    if (req.user) {
      propertyData.ownerId = req.user._id;
    }

    const newProperty = new Property(propertyData);
    await newProperty.save();

    // Trigger asynchronous email & in-app alerts to users searching in this area/type
    await notifyMatchingUsersOnNewProperty(newProperty);

    res.status(201).json(newProperty);
  } catch (error) {
    console.error('Error creating property:', error);
    res.status(500).json({ message: 'Failed to save property', error: error.message });
  }
};

// 3. Fetch a single property by its ID
export const getPropertyById = async (req, res) => {
  try {
    const property = await Property.findById(req.params.id).populate('areaId');
    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }
    res.status(200).json(property);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// 4. Delete a property
export const deleteProperty = async (req, res) => {
  try {
    const deletedProperty = await Property.findByIdAndDelete(req.params.id);
    if (!deletedProperty) return res.status(404).json({ message: 'Property not found' });
    res.status(200).json({ message: 'Property deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// 5. Update Property Status (Active/Sold/Private)
export const updatePropertyStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const updatedProperty = await Property.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!updatedProperty) return res.status(404).json({ message: 'Property not found' });
    res.status(200).json(updatedProperty);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// 6. Full Update of a Property (Edit Property Page)
export const updateProperty = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };

    const ai = parseAiSuitability(req.body.aiSuitability);
    if (ai) updateData.aiSuitability = ai;
    else delete updateData.aiSuitability;

    let retainedImages = [];
    if (req.body.existingImages) {
      retainedImages = Array.isArray(req.body.existingImages)
        ? req.body.existingImages
        : [req.body.existingImages];
    }

    let newImages = [];
    if (req.files && req.files.length > 0) {
      newImages = req.files.map(file => file.path);
    }

    updateData.images = [...retainedImages, ...newImages];

    const updatedProperty = await Property.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!updatedProperty) {
      return res.status(404).json({ message: 'Property listing not found' });
    }

    res.status(200).json(updatedProperty);
  } catch (error) {
    console.error('Error updating property:', error);
    res.status(500).json({ message: 'Server error updating property', error: error.message });
  }
};

// 7. Increment Property Views & Area Trackers
export const incrementPropertyViews = async (req, res) => {
  try {
    const property = await Property.findByIdAndUpdate(
      req.params.id,
      { $inc: { 'userInterest.views': 1 } },
      { new: true }
    );

    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }

    if (property.areaId) {
      await Area.findByIdAndUpdate(
        property.areaId,
        { $inc: { 'analytics.searchVolume': 1 } }
      ).catch(err => console.error('Silent error updating area trackers:', err));
    }

    res.json({ success: true, views: property.userInterest.views });
  } catch (error) {
    console.error('Error updating views:', error);
    res.status(500).json({ message: 'Failed to update views' });
  }
};

// 8. Admin Dashboard Metrics (Aggregation Pipeline)
export const getAdminDashboardStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();

    const propertyStats = await Property.aggregate([
      {
        $group: {
          _id: null,
          totalProperties: { $sum: 1 },
          totalPlatformViews: { $sum: '$userInterest.views' },
          totalShortlists: { $sum: '$userInterest.shortlists' }
        }
      }
    ]);

    const stats = propertyStats[0] || {
      totalProperties: 0,
      totalPlatformViews: 0,
      totalShortlists: 0
    };

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        ...stats
      }
    });
  } catch (error) {
    console.error('Admin Stats Error:', error);
    res.status(500).json({ message: 'Failed to fetch admin metrics' });
  }
};

// 9. Generate AI Description and Suitability Verdict
export const generateAIVerdict = async (req, res) => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const {
      title, type, listingPurpose, price, rentAmount,
      areaSqFt, bedrooms, bathrooms, furnishing, customArea
    } = req.body;

    const pricing = listingPurpose === 'Rent' ? `Monthly Rent: ₹${rentAmount}` : `Sale Price: ₹${price}`;
    const config = (bedrooms && bathrooms) ? `${bedrooms} BHK, ${bathrooms} Baths` : type;
    const location = customArea || 'Delhi-NCR';

    const prompt = `
      You are PropWise AI, an expert real estate appraiser for the Delhi-NCR market.
      Analyze the following property listing and provide a highly professional description and an investment suitability verdict.

      Property Details:
      - Title: ${title}
      - Location: ${location}
      - Type: ${type}
      - Configuration: ${config}
      - Size: ${areaSqFt} sq.ft.
      - Furnishing: ${furnishing}
      - Purpose: ${listingPurpose}
      - Pricing: ${pricing}

      Return ONLY a valid JSON object with the exact following structure (do not use markdown formatting tags):
      {
        "description": "A well-written, engaging 2-paragraph property description highlighting its features, location benefits, and investment potential.",
        "aiSuitability": {
          "score": 85,
          "verdict": "<A short 3-6 word summary>",
          "reason": "<A 1-2 sentence explanation of why it got this score>",
          "bestFor": "<Who this property is best for>"
        }
      }
    `;

    let responseText;
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: { responseMimeType: "application/json" }
      });
      responseText = response.text;
    } catch (geminiError) {
      console.warn(`Gemini (${GEMINI_MODEL}) failed/busy, routing to Groq fallback...`, geminiError.message);
      responseText = await callGroqJson(prompt);
    }

    let rawText = responseText.trim();
    if (rawText.startsWith('```json')) rawText = rawText.replace(/^```json/, '').replace(/```$/, '').trim();
    else if (rawText.startsWith('```')) rawText = rawText.replace(/^```/, '').replace(/```$/, '').trim();

    const resultJson = JSON.parse(rawText);
    res.status(200).json(resultJson);
  } catch (error) {
    console.error("🔴 AI Generation Error:", error);
    res.status(500).json({ message: "Failed to generate AI verdict", error: error.message });
  }
};

// 10. Generate AI Area Intelligence for Custom Areas (with Groq Fallback)
export const generateAreaIntelligence = async (req, res) => {
  try {
    const { customArea } = req.body;
    if (!customArea) return res.status(400).json({ message: "Area name is required" });

    const prompt = `
      You are PropWise AI, an expert real estate market analyst specializing in the Delhi-NCR region.
      Analyze the following micro-market/area: "${customArea}"

      Provide a concise corridor audit evaluating its real estate potential.
      Return ONLY a valid JSON object with the exact following structure. Do NOT include markdown tags:
      {
        "score": <A number between 0 and 100 representing the overall area rating>,
        "verdict": "<A short 3-5 word summary, e.g., 'Emerging IT Corridor' or 'Premium Residential Hub'>",
        "infrastructure": "<A 1-sentence summary of connectivity, metro, and local amenities>",
        "priceTrend": "<A 1-sentence summary of recent property appreciation or rental yields>",
        "bestFor": "<A short phrase on who this area suits best, e.g., 'Homebuyers & Long-term Investors'>"
      }
    `;

    let responseText;
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt
      });
      responseText = response.text;
    } catch (geminiError) {
      console.warn(`Gemini (${GEMINI_MODEL}) busy/error. Switching to Groq fallback...`, geminiError.message);
      responseText = await callGroqJson(prompt);
    }

    let rawText = responseText.trim();
    if (rawText.startsWith('```json')) rawText = rawText.replace(/^```json/, '').replace(/```$/, '').trim();
    else if (rawText.startsWith('```')) rawText = rawText.replace(/^```/, '').replace(/```$/, '').trim();

    const resultJson = JSON.parse(rawText);
    res.status(200).json(resultJson);
  } catch (error) {
    console.error("AI Area Intel Error:", error);
    res.status(500).json({ message: "Failed to generate Area Intel", error: error.message });
  }
};

// 11. Compare properties based on user investment intent using Gemini/Groq
export const comparePropertiesByIntent = async (req, res) => {
  try {
    const { propertyIds, intent } = req.body;

    if (!propertyIds || !propertyIds.length || !intent) {
      return res.status(400).json({ message: "Property IDs and investment intent are required." });
    }

    const properties = await Property.find({ _id: { $in: propertyIds } });
    if (!properties.length) {
      return res.status(404).json({ message: "No matching properties found in database." });
    }

    const prompt = `
      You are PropWise AI, an expert real estate investment analyst.
      Analyze the following ${properties.length} properties for a user whose primary investment objective is: "${intent}" 
      (Possible intents: Long-Term Capital Growth, Rental Income & Yield, Short-Term Flip / Liquidity, Self-Use & Family Living).

      Properties Data:
      ${JSON.stringify(properties.map(p => ({
        id: p._id,
        title: p.title,
        price: p.price || p.rentAmount,
        size: p.areaSqFt,
        bedrooms: p.bedrooms,
        type: p.type,
        listingPurpose: p.listingPurpose
      })))}

      Evaluate these properties relative to each other based strictly on the objective "${intent}".
      Return ONLY a valid JSON object matching this exact structure (do not include any markdown formatting):
      {
        "matchmakingResults": [
          {
            "propertyId": "<matching property id string>",
            "score": <number between 50 and 99>,
            "explanation": "<A sharp, punchy 1-line explanation of why this property fits or doesn't fit the '${intent}' goal relative to the others>"
          }
        ]
      }
    `;

    let responseText;
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt
      });
      responseText = response.text;
    } catch (geminiError) {
      console.warn(`Gemini (${GEMINI_MODEL}) error. Using Groq fallback for matchmaker...`, geminiError.message);
      responseText = await callGroqJson(prompt);
    }

    let rawText = responseText.trim();
    if (rawText.startsWith('```json')) {
      rawText = rawText.replace(/^```json/, '').replace(/```$/, '').trim();
    } else if (rawText.startsWith('```')) {
      rawText = rawText.replace(/^```/, '').replace(/```$/, '').trim();
    }

    const resultJson = JSON.parse(rawText);
    return res.status(200).json(resultJson);

  } catch (error) {
    console.error("AI Matchmaker Backend Error:", error);
    return res.status(500).json({ message: "Failed to generate AI matchmaker insights", error: error.message });
  }
};