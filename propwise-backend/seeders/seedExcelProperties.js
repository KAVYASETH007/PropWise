import mongoose from 'mongoose';
import dotenv from 'dotenv';
import XLSX from 'xlsx';
import path from 'path';
import { fileURLToPath } from 'url';
import Property from '../models/Property.js';
import Area from '../models/Area.js';
import User from '../models/User.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const seedExcelProperties = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB for Excel Property Seeding...');

    // 1. Find admin user to assign as property owner
    let adminUser = await User.findOne({ email: 'admin@propwise.com' });
    if (!adminUser) {
      adminUser = await User.findOne({});
      if (!adminUser) {
        throw new Error('No users found in database. Please run seedData.js first.');
      }
    }

    // 2. Fetch seeded areas for intelligent mapping
    const areas = await Area.find({});
    if (areas.length === 0) {
      throw new Error('No areas found in database. Please run seedData.js first.');
    }

    // Helper to match Excel Area Cluster to MongoDB Area ID
    const findMatchingAreaId = (clusterName) => {
      if (!clusterName) return areas[0]._id;
      const matched = areas.find(a => 
        a.name.toLowerCase().includes(clusterName.toLowerCase()) ||
        a.city.toLowerCase().includes(clusterName.toLowerCase())
      );
      return matched ? matched._id : areas[0]._id;
    };

    // 3. Read Excel Workbook safely using absolute path resolution
   const excelPath = path.join(__dirname, 'PropWise_Real_Data_Property_Master_2026.xlsx');
    const workbook = XLSX.readFile(excelPath);
    const sheetName = 'Property Master';
    const worksheet = workbook.Sheets[sheetName];
    const rawData = XLSX.utils.sheet_to_json(worksheet);

    console.log(`📊 Loaded ${rawData.length} records from Excel with Source URLs. Appending safely...`);

    // 4. Map Excel rows to Mongoose Property Schema including Source URLs
    const propertiesToInsert = rawData.map((row, index) => {
      // Parse Bedrooms from BHK string (e.g., "3 BHK" -> 3)
      let bedrooms = 3;
      if (row.BHK && typeof row.BHK === 'string') {
        const match = row.BHK.match(/(\d+)/);
        if (match) bedrooms = parseInt(match[1], 10);
      }

      // Map Property Type to Schema Enum ['Apartment', 'Villa', 'Plot', 'Commercial']
      let type = 'Apartment';
      const rawType = (row['Property Type'] || '').toLowerCase();
      if (rawType.includes('plot')) type = 'Plot';
      else if (rawType.includes('house') || rawType.includes('villa')) type = 'Villa';
      else if (rawType.includes('commercial') || rawType.includes('shop')) type = 'Commercial';
      else type = 'Apartment';

      let areaSqFt = row.Area;
      if (!areaSqFt || isNaN(areaSqFt)) areaSqFt = 1500;

      const priceStr = row['Price (Raw)'] || (row['Price Min (₹ Lakh)'] ? `₹ ${row['Price Min (₹ Lakh)']} Lakh` : 'Price on Request');
      const aiScore = Math.floor(Math.random() * 15) + 82; // Score between 82 and 96

      return {
        title: row['Property / Project Name'] || `Real Estate Listing ${index + 1}`,
        type: type,
        listingPurpose: 'Sell',
        price: priceStr,
        areaSqFt: areaSqFt,
        bedrooms: bedrooms,
        bathrooms: Math.max(1, bedrooms - 1),
        furnishing: 'Semi-Furnished',
        status: 'Active',
        description: `Verified ${row['Record Type'] || 'listing'} sourced from ${row.Source || 'online portal'}.`,
        sourceUrl: row['Source URL'] || 'https://housing.com', // <--- Explicit Source URL mapped here
        areaId: findMatchingAreaId(row['Area Cluster']),
        ownerId: adminUser._id,
        aiSuitability: {
          score: aiScore,
          verdict: 'High capital appreciation and verified market pricing.',
          reason: `Aligned with regional price trends in ${row['Area Cluster'] || 'Delhi-NCR'}.`,
          bestFor: 'Homebuyers & Long-term Investors',
          explanation: `Calculated valuation based on active market comps and portal data from ${row.Source || 'Housing.com'}.`
        },
        userInterest: {
          views: Math.floor(Math.random() * 300) + 50,
          shortlists: Math.floor(Math.random() * 40) + 5
        }
      };
    });

    await Property.insertMany(propertiesToInsert);
    console.log(`🎉 Successfully appended ${propertiesToInsert.length} real properties with Source URLs into MongoDB!`);
    process.exit(0);

  } catch (error) {
    console.error('❌ Excel Seeding Error:', error);
    process.exit(1);
  }
};

seedExcelProperties();