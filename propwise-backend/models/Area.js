import mongoose from 'mongoose';

const areaSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ['Emerging', 'Upcoming'],
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    growthFactors: [{ type: String }],
    risks: [{ type: String }],
    
    // ---> NEW: Gemini AI Generated Fields <---
    score: { type: Number },
    aiRecommendation: {
      tag: { type: String },
      verdict: { type: String },
      riskLevel: { type: String }
    },
    infrastructure: { type: String },
    priceTrend: { type: String },
    rentalPotential: { type: String },
    
    // ---> UPDATED: Replaced analytics with userInterest to match frontend & seed <---
    userInterest: {
      views: { type: Number, default: 0 },
      shortlists: { type: Number, default: 0 }
    }
  },
  {
    timestamps: true,
  }
);

const Area = mongoose.model('Area', areaSchema);

export default Area;