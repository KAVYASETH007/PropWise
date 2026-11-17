import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import propertyRoutes from './routes/propertyRoutes.js';
import areaRoutes from './routes/areaRoutes.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import inquiryRoutes from './routes/inquiryRoutes.js'; // ---> NEW: Import inquiry routes
import chatRoutes from './routes/chatRoutes.js';

// 1. Initialize Dotenv FIRST so environment variables load correctly
dotenv.config();

// 2. Initialize Express SECOND
const app = express();

// 3. Middleware
app.use(cors()); 
app.use(express.json()); 

// 4. API Routes (Safe because 'app' is fully initialized)
app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/areas', areaRoutes);
app.use('/api/users', userRoutes); 
app.use('/api/inquiries', inquiryRoutes); // ---> NEW: Mount inquiry routes here
app.use('/api/chat', chatRoutes);
// 5. Database Connection Function
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB Connected Successfully');
  } catch (error) {
    console.error('❌ MongoDB Connection Error:', error.message);
    process.exit(1); 
  }
};

// 6. Test Endpoint
app.get('/', (req, res) => {
  res.send('PropWise API is running perfectly!');
});

// 7. Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
  await connectDB(); 
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});