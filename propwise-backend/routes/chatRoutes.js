import express from 'express';
import { chatWithAIConsultant, getAllChats, getChatHistory, deleteChat } from '../controllers/chatController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/sessions', protect, getAllChats);          // Get sidebar list
router.get('/history/:id', protect, getChatHistory);    // Get specific chat messages
router.delete('/:id', protect, deleteChat);             // Delete specific chat
router.post('/', protect, chatWithAIConsultant);        // Send message

export default router;