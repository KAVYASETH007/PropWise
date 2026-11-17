import mongoose from 'mongoose';

const propertySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    type: { 
      type: String, 
      enum: ['Apartment', 'Villa', 'Plot', 'Commercial'], 
      required: true 
    },
    
    listingPurpose: { type: String, enum: ['Sell', 'Rent'], default: 'Sell' },
    price: { type: String },
    rentAmount: { type: String },
    securityDepositMonths: { type: Number },

    areaSqFt: { type: Number, required: true },
    bedrooms: { type: Number }, 
    bathrooms: { type: Number },
    furnishing: { type: String, default: 'Unfurnished' },
    
    status: { 
      type: String, 
      enum: ['Active', 'Private', 'Sold', 'Rented'], 
      default: 'Active' 
    },

    description: { type: String },
    sourceUrl: { type: String }, // Stores Excel portal source links

    areaId: { type: String },
    customArea: { type: String },

    // Image Array for Cloudinary URLs
    images: {
      type: [String],
      default: []
    },

    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },

    // Upgraded AI Evaluation & 4-Goal Scores (Permanently Saved per Property)
    aiSuitability: {
      score: { type: Number },
      verdict: { type: String },
      reason: { type: String },
      bestFor: { type: String },
      explanation: { type: String },
      peerCount: { type: Number, default: 1 },
      totalPlatformCount: { type: Number, default: 1 },
      areaAvgPrice: { type: String },
      goalScores: {
        capitalGrowth: {
          score: { type: Number },
          note: { type: String }
        },
        rentalYield: {
          score: { type: Number },
          note: { type: String }
        },
        shortTermFlip: {
          score: { type: Number },
          note: { type: String }
        },
        selfUse: {
          score: { type: Number },
          note: { type: String }
        }
      },
      lastEvaluatedAt: { type: Date }
    },
    
    userInterest: {
      views: { type: Number, default: 0 },
      shortlists: { type: Number, default: 0 }
    }
  },
  {
    timestamps: true,
  }
);

const Property = mongoose.model('Property', propertySchema);

export default Property;