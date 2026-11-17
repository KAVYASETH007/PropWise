import mongoose from 'mongoose';

const replyMessageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  senderName: {
    type: String,
    default: 'User'
  },
  text: {
    type: String,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const inquirySchema = new mongoose.Schema({
  property: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Property',
    required: true
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true // The owner or agent of the property
  },
  type: {
    type: String,
    enum: ['Message', 'Visit'],
    default: 'Message'
  },
  message: {
    type: String,
    required: true
  },
  // ---> NEW: Back-and-forth chat thread for Message inquiries <---
  conversation: [replyMessageSchema],
  requestedDate: {
    type: Date, // Only required if type === 'Visit'
  },
  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Declined', 'Resolved', 'Closed'],
    default: 'Pending'
  }
}, { timestamps: true });

export default mongoose.model('Inquiry', inquirySchema);