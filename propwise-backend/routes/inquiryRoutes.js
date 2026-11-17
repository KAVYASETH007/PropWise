import express from 'express';
import Inquiry from '../models/Inquiry.js';
import Property from '../models/Property.js';
import { protect, requireAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

// @route   POST /api/inquiries
// @desc    Create a new inquiry (Visit request) or start a Message thread
router.post('/', protect, async (req, res) => {
  try {
    const { propertyId, type, message, requestedDate } = req.body;

    // Find the property to identify the recipient (owner/agent)
    const property = await Property.findById(propertyId);
    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }

    const recipientId = property.ownerId || property.owner || property.user;
    
    if (!recipientId) {
      console.log(`🚨 INQUIRY FAILED: Property ${propertyId} has no ownerId in the database!`);
      return res.status(400).json({ message: 'Property has no associated owner to receive inquiries' });
    }

    const senderId = req.user._id || req.user.id;

    const inquiry = await Inquiry.create({
      property: propertyId,
      sender: senderId, 
      recipient: recipientId,
      type: type || 'Message',
      message,
      requestedDate,
      conversation: [
        {
          sender: senderId,
          senderName: req.user.name || 'Buyer',
          text: message,
          createdAt: new Date()
        }
      ]
    });

    const populated = await Inquiry.findById(inquiry._id)
      .populate('property', 'title price location images')
      .populate('sender', 'name email phone mobileNumber')
      .populate('recipient', 'name email phone mobileNumber')
      .populate('conversation.sender', 'name email');

    res.status(201).json(populated);
  } catch (error) {
    console.log("🚨 SERVER ERROR:", error.message);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   GET /api/inquiries/all
// @desc    Admin only: Get ALL platform inquiries for the Admin Panel
router.get('/all', protect, requireAdmin, async (req, res) => {
  try {
    const inquiries = await Inquiry.find()
      .populate('property', 'title customArea type listingPurpose price rentAmount')
      .populate('sender', 'name email mobileNumber phone')
      .populate('recipient', 'name email mobileNumber phone')
      .populate('conversation.sender', 'name email')
      .sort({ updatedAt: -1 });

    res.json(inquiries);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   GET /api/inquiries/inbox
// @desc    Get all inquiries RECEIVED by the logged-in user (Owner/Agent view)
router.get('/inbox', protect, async (req, res) => {
  try {
    const inquiries = await Inquiry.find({ recipient: req.user._id || req.user.id })
      .populate('property', 'title price location images')
      .populate('sender', 'name email phone mobileNumber')
      .populate('recipient', 'name email phone mobileNumber')
      .populate('conversation.sender', 'name email')
      .sort({ updatedAt: -1 });
    
    res.json(inquiries);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   GET /api/inquiries/sent
// @desc    Get all inquiries SENT by the logged-in user (Buyer/Tenant view)
router.get('/sent', protect, async (req, res) => {
  try {
    const inquiries = await Inquiry.find({ sender: req.user._id || req.user.id })
      .populate('property', 'title price location images')
      .populate('sender', 'name email phone mobileNumber')
      .populate('recipient', 'name email phone mobileNumber')
      .populate('conversation.sender', 'name email')
      .sort({ updatedAt: -1 });
    
    res.json(inquiries);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   POST /api/inquiries/:id/reply
// @desc    Send a reply message in a thread (Both Sender and Property Owner can reply)
router.post('/:id/reply', protect, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ message: 'Reply message cannot be empty' });
    }

    const inquiry = await Inquiry.findById(req.params.id);
    if (!inquiry) {
      return res.status(404).json({ message: 'Conversation not found' });
    }

    const userId = (req.user._id || req.user.id).toString();
    const isSender = inquiry.sender.toString() === userId;
    const isRecipient = inquiry.recipient.toString() === userId;
    const isAdmin = req.user.role === 'admin';

    if (!isSender && !isRecipient && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to reply in this conversation' });
    }

    if (inquiry.status === 'Closed') {
      return res.status(400).json({ message: 'This chat has been closed by the property owner.' });
    }

    // Backfill initial message into conversation if this is an older database record
    if (!inquiry.conversation || inquiry.conversation.length === 0) {
      inquiry.conversation = [
        {
          sender: inquiry.sender,
          senderName: 'Buyer',
          text: inquiry.message,
          createdAt: inquiry.createdAt || new Date()
        }
      ];
    }

    inquiry.conversation.push({
      sender: userId,
      senderName: req.user.name || (isRecipient ? 'Property Owner' : 'Buyer'),
      text: text.trim(),
      createdAt: new Date()
    });

    await inquiry.save();

    const updatedInquiry = await Inquiry.findById(inquiry._id)
      .populate('property', 'title price location images')
      .populate('sender', 'name email phone mobileNumber')
      .populate('recipient', 'name email phone mobileNumber')
      .populate('conversation.sender', 'name email');

    res.json(updatedInquiry);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   PATCH /api/inquiries/:id/close
// @desc    Property Owner (or Admin) can close or reopen the message chat
router.patch('/:id/close', protect, async (req, res) => {
  try {
    const inquiry = await Inquiry.findById(req.params.id);
    if (!inquiry) {
      return res.status(404).json({ message: 'Inquiry not found' });
    }

    const userId = (req.user._id || req.user.id).toString();
    const isAdmin = req.user.role === 'admin';

    // Only the property owner (recipient) or admin can close the chat
    if (inquiry.recipient.toString() !== userId && !isAdmin) {
      return res.status(403).json({ message: 'Only the property owner can close this chat' });
    }

    inquiry.status = req.body?.reopen ? 'Pending' : 'Closed';
    await inquiry.save();

    const updatedInquiry = await Inquiry.findById(inquiry._id)
      .populate('property', 'title price location images')
      .populate('sender', 'name email phone mobileNumber')
      .populate('recipient', 'name email phone mobileNumber')
      .populate('conversation.sender', 'name email');

    res.json(updatedInquiry);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   PATCH /api/inquiries/:id/status
// @desc    Update inquiry status (Approve / Decline for Visit Requests)
router.patch('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    
    const inquiry = await Inquiry.findById(req.params.id);
    if (!inquiry) {
      return res.status(404).json({ message: 'Inquiry not found' });
    }

    const userId = (req.user._id || req.user.id).toString();
    const isAdmin = req.user.role === 'admin';

    // Ensure only the property owner/recipient or an admin can update the status
    if (inquiry.recipient.toString() !== userId && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to update this inquiry' });
    }

    inquiry.status = status;
    await inquiry.save();

    const updatedInquiry = await Inquiry.findById(inquiry._id)
      .populate('property', 'title price location images')
      .populate('sender', 'name email phone mobileNumber')
      .populate('recipient', 'name email phone mobileNumber')
      .populate('conversation.sender', 'name email');

    res.json(updatedInquiry);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   DELETE /api/inquiries/:id
// @desc    Admin only: Delete an inquiry record
router.delete('/:id', protect, requireAdmin, async (req, res) => {
  try {
    const inquiry = await Inquiry.findByIdAndDelete(req.params.id);
    if (!inquiry) {
      return res.status(404).json({ message: 'Inquiry not found' });
    }
    res.json({ message: 'Inquiry deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

export default router;