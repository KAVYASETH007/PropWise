import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import multer from 'multer';
import dotenv from 'dotenv';

dotenv.config();

// 1. Configure Cloudinary with your .env credentials
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// 2. Configure Multer to use Cloudinary as the storage engine
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'propwise_properties', // This folder will be automatically created in your Cloudinary account
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'], // Keeps your database clean of random file types
    transformation: [{ width: 1200, crop: 'limit' }] // Automatically shrinks massive 4K images to save loading time
  }
});

// 3. Initialize the upload middleware
const upload = multer({ storage: storage });

export { upload, cloudinary };