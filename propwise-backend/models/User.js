import mongoose from 'mongoose';

// 1. Define the Blueprint (Schema) for a User
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true, 
      trim: true,     
    },
    email: {
      type: String,
      required: true,
      unique: true,   
      lowercase: true,
    },
    password: {
      type: String,
      required: function () {
        return !this.googleId; // Password required unless logging in via Google OAuth
      },
    },
    mobileNumber: {
      type: String,
      default: 'Not Provided',
    },
    googleId: {
      type: String,
      default: null,
    },
    avatar: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: ['user', 'admin'], 
      default: 'user',         
    },
    // Shortlist field to permanently store saved property references
    shortlist: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Property'
      }
    ],
    // Field to permanently store saved comparisons
    savedComparisons: [
      {
        comparisonType: { 
          type: String, 
          enum: ['Property', 'Area'], 
          required: true 
        },
        title: { 
          type: String, 
          default: 'Saved Comparison' 
        },
        itemIds: [
          {
            type: String
          }
        ],
        savedAt: { 
          type: Date, 
          default: Date.now 
        }
      }
    ],
    // ---> NEW: Property Search Alert & Feedback Form Preferences <---
    alertPreferences: {
      enabled: {
        type: Boolean,
        default: false
      },
      areas: [
        {
          type: String,
          trim: true
        }
      ],
      propertyTypes: [
        {
          type: String,
          trim: true
        }
      ],
      listingPurpose: {
        type: String,
        enum: ['All', 'Sell', 'Rent', 'Buy'],
        default: 'All'
      },
      feedbackNote: {
        type: String,
        default: ''
      },
      skippedAt: {
        type: Date,
        default: null
      },
      updatedAt: {
        type: Date,
        default: Date.now
      }
    },
    // ---> NEW: In-App + Email Property Match Notifications <---
    notifications: [
      {
        title: {
          type: String,
          required: true
        },
        message: {
          type: String,
          required: true
        },
        propertyId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Property'
        },
        areaName: {
          type: String,
          default: ''
        },
        isRead: {
          type: Boolean,
          default: false
        },
        createdAt: {
          type: Date,
          default: Date.now
        }
      }
    ]
  },
  {
    timestamps: true, 
  }
);

const User = mongoose.model('User', userSchema);

export default User;