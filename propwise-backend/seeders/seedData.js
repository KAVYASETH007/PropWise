import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Area from '../models/Area.js';
import Property from '../models/Property.js';
import User from '../models/User.js';

dotenv.config();

const live10Areas = [
  { type: "Emerging", name: "YEIDA / Yamuna Expressway", city: "Noida", description: "Noida International Airport is now an active regional catalyst; YEIDA launched fresh group-housing/hotel plot schemes.", score: 91, verdict: "Airport catalyst driving massive early-mover appreciation.", risk: "Moderate", infra: "Jewar Airport & Yamuna Expressway connectivity.", price: "Rapid appreciation expected near sector clusters.", rental: "Moderate medium-term rental growth." },
  { type: "Emerging", name: "Dwarka Expressway", city: "Gurugram", description: "Major Gurugram sales micromarket; current infrastructure is operational but adjacent sectors continue to urbanise.", score: 89, verdict: "Prime luxury corridor with peak commercial activity.", risk: "Low", infra: "Fully operational multi-lane expressway.", price: "High steady capital growth.", rental: "Strong corporate rental yields." },
  { type: "Emerging", name: "New Gurgaon", city: "Gurugram", description: "Peripheral launch location sitting within the wider Dwarka Expressway/NH-8 employment ecosystem.", score: 85, verdict: "High-density residential hub with established community living.", risk: "Low", infra: "Direct connectivity to NH-8 and Dwarka Expressway.", price: "Consistent mid-to-high appreciation.", rental: "High tenant demand from IT professionals." },
  { type: "Emerging", name: "Manesar / IMT Manesar", city: "Gurugram", description: "Largest peripheral launch location; industrial employment provides a massive demand base.", score: 82, verdict: "Industrial powerhouse driving robust housing demand.", risk: "Moderate", infra: "KMP Expressway and NH-48 access.", price: "Steady long-term value growth.", rental: "High demand for workforce housing." },
  { type: "Emerging", name: "Greater Faridabad / Neharpar", city: "Faridabad", description: "Jewar airport connectivity and wider cross-NCR infrastructure are increasing strategic importance.", score: 80, verdict: "Affordable entry point with high cross-NCR upside.", risk: "Moderate", infra: "Bypass road expansions and bridge links.", price: "Gradual upward pricing trend.", rental: "Steady family rental demand." },
  { type: "Upcoming", name: "Dwarka - Established Sectors", city: "Delhi", description: "Proximity to IGI Airport, upcoming Dwarka Expressway links, and Bharat Vandana Park drive sustained premium demand.", score: 92, verdict: "Established sub-city with zero land supply and high demand.", risk: "Low", infra: "Metro network and Dwarka Expressway proximity.", price: "Premium stable asset class.", rental: "Consistently high rental occupancy." },
  { type: "Upcoming", name: "Noida Expressway (Sec 137-152)", city: "Noida", description: "Established corporate hubs with active secondary market trading and strong rental yields.", score: 90, verdict: "Thriving corporate and residential micro-market.", risk: "Low", infra: "Aqua Line Metro and Noida Expressway.", price: "Mature capital appreciation.", rental: "Exceptional rental yields." },
  { type: "Upcoming", name: "Golf Course Extension Road", city: "Gurugram", description: "Premium luxury corridor bridging established Golf Course Road with emerging peripheral sectors.", score: 94, verdict: "Ultra-luxury hotspot with high-net-worth buyer demand.", risk: "Low", infra: "Rapid Metro extensions and wide express corridors.", price: "High-end capital appreciation.", rental: "Strong luxury leasing market." },
  { type: "Upcoming", name: "Indirapuram / Siddharth Vihar", city: "Ghaziabad", description: "Delhi-Meerut Expressway and RapidX transit access have transformed this into a high-density active hub.", score: 86, verdict: "Fully developed retail and residential ecosystem.", risk: "Low", infra: "Delhi-Meerut Expressway & RapidX corridors.", price: "Stable residential appreciation.", rental: "High continuous rental demand." },
  { type: "Upcoming", name: "Central Greater Noida", city: "Greater Noida", description: "Educational and institutional core (Knowledge Park) supporting steady long-term appreciation.", score: 83, verdict: "Institutional hub with solid long-term value.", risk: "Moderate", infra: "Aqua Line Metro and Yamuna Expressway links.", price: "Steady long-term growth.", rental: "Strong student and faculty rental market." }
];

const seedDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB for Seeding...');

    await Area.deleteMany();
    await Property.deleteMany();
    await User.deleteMany();
    console.log('🗑️ Existing database cleared.');

    const dummyUser = await User.create({
      name: 'Admin User',
      email: 'admin@propwise.com',
      password: 'password123',
      mobileNumber: '9999999999'
    });

    console.log('🚀 Seeding Live 10 Corridors instantly...');
    const createdAreas = [];

    for (const area of live10Areas) {
      const savedArea = await Area.create({
        name: area.name,
        category: area.type,
        city: area.city,
        description: area.description,
        score: area.score,
        aiRecommendation: {
          tag: area.type === 'Emerging' ? 'High Growth' : 'Stable Yield',
          verdict: area.verdict,
          riskLevel: area.risk
        },
        infrastructure: area.infra,
        priceTrend: area.price,
        rentalPotential: area.rental,
        userInterest: { views: Math.floor(Math.random() * 500) + 100, shortlists: Math.floor(Math.random() * 80) + 10 }
      });
      
      createdAreas.push(savedArea);
      console.log(`✅ Saved: ${area.name}`);
    }

    await Property.insertMany([
      { title: "Luxury 3 BHK in Airport Growth Belt", type: "Apartment", price: "₹ 2.50 Cr", areaSqFt: 1850, bedrooms: 3, bathrooms: 3, furnishing: "Semi-Furnished", ownerId: dummyUser._id, areaId: createdAreas[0]._id }, 
      { title: "Premium 4 BHK Golf View Residence", type: "Apartment", price: "₹ 3.10 Cr", areaSqFt: 2400, bedrooms: 4, bathrooms: 4, furnishing: "Unfurnished", ownerId: dummyUser._id, areaId: createdAreas[7]._id },
      { title: "Ultra-Luxury 4 BHK Smart Villa", type: "Villa", price: "₹ 4.80 Cr", areaSqFt: 3500, bedrooms: 4, bathrooms: 5, furnishing: "Semi-Furnished", ownerId: dummyUser._id, areaId: createdAreas[1]._id },
      { title: "Prime Residential Plot", type: "Plot", price: "₹ 1.80 Cr", areaSqFt: 2250, furnishing: "N/A", ownerId: dummyUser._id, areaId: createdAreas[2]._id } 
    ]);

    console.log('🎉 Data successfully seeded to MongoDB instantly!');
    process.exit();
  } catch (error) {
    console.error('❌ Seeding Error:', error);
    process.exit(1);
  }
};

seedDatabase();