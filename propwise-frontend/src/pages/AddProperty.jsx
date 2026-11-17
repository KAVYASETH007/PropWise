import React, { useState, useEffect, useContext } from 'react';
import toast from 'react-hot-toast';
import { 
  UploadCloud, Building2, MapPin, IndianRupee, Image as ImageIcon, 
  Send, Map, Sparkles, Loader2, FileText, Key, X 
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext'; 

export default function AddProperty() {
  const { user } = useContext(AuthContext); 

  const [areas, setAreas] = useState([]);
  const [areaCategory, setAreaCategory] = useState('');
  
  const [isGeneratingAI, setIsGeneratingAI] = useState(false); 
  const [isAnalyzingArea, setIsAnalyzingArea] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [customAreaReport, setCustomAreaReport] = useState(null);
  
  const [imageFiles, setImageFiles] = useState([]); 

  const [formData, setFormData] = useState({
    title: '', type: 'Apartment', listingPurpose: 'Sell', price: '', rentAmount: '',
    securityDepositMonths: '', areaSqFt: '', bedrooms: '', bathrooms: '',
    furnishing: 'Unfurnished', areaId: '', customArea: '', description: '',
    aiSuitability: null
  });

  useEffect(() => {
    const fetchAreas = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/areas');
        const data = await response.json();
        setAreas(data);
      } catch (error) {
        console.error("Error fetching areas:", error);
        toast.error("Failed to load areas from database.");
      }
    };
    fetchAreas();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;

    // If the area changes after Area Intel was generated, the old result is stale
    if ((name === 'areaId' || name === 'customArea') && customAreaReport) {
      setCustomAreaReport(null);
      setFormData(prev => ({ ...prev, [name]: value, aiSuitability: null }));
      return;
    }

    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleCategoryChange = (e) => {
    setAreaCategory(e.target.value);
    setFormData(prev => ({
      ...prev,
      areaId: '',
      customArea: '',
      // Clear only if it came from Area Intel
      aiSuitability: customAreaReport ? null : prev.aiSuitability
    }));
    setCustomAreaReport(null);
  };

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    
    setImageFiles(prev => {
      const combined = [...prev, ...files];
      if (combined.length > 5) {
        toast.error("You can only upload a maximum of 5 images.");
        return combined.slice(0, 5);
      }
      return combined;
    });
    
    e.target.value = ''; 
  };

  const removeImage = (indexToRemove) => {
    setImageFiles(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const getToken = () => {
    let token = localStorage.getItem('token');
    if (!token) {
      const userData = localStorage.getItem('user');
      if (userData) token = JSON.parse(userData).token;
    }
    return token;
  };

  // ---> UNIFIED AI AREA INTEL <---
  const handleAnalyzeArea = async () => {
    let targetArea = "";
    
    if (areaCategory === 'Other') {
      targetArea = formData.customArea;
    } else {
      const selectedArea = areas.find(a => a._id === formData.areaId);
      if (selectedArea) targetArea = selectedArea.name;
    }

    if (!targetArea || !targetArea.trim()) {
      toast.error("Please select or enter an area first!");
      return;
    }

    setIsAnalyzingArea(true);
    const token = getToken();

    try {
      const response = await fetch('http://localhost:5000/api/properties/ai-area-intel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ customArea: targetArea }) 
      });

      if (!response.ok) throw new Error('Failed to analyze area');

      const data = await response.json();

      setCustomAreaReport({
        score: data.score,
        verdict: data.verdict,
        infrastructure: data.infrastructure,
        priceTrend: data.priceTrend
      });

      // Save the result so it is submitted with the property and
      // shown on the Property Details "PropWise AI Evaluation" card
      setFormData(prev => ({
        ...prev,
        aiSuitability: {
          score: Number(data.score),
          verdict: data.verdict,
          reason: [data.infrastructure, data.priceTrend].filter(Boolean).join(' '),
          bestFor: data.bestFor || 'Smart Real Estate Investors'
        }
      }));
      
      toast.success(`✨ AI Intel generated for ${targetArea}!`);
    } catch (error) {
      console.error("Area Intel Error:", error);
      toast.error("Failed to reach AI service.");
    } finally {
      setIsAnalyzingArea(false);
    }
  };

  // ---> PROPERTY DESCRIPTION AI <---
  const handleGenerateAI = async () => {
    const isRent = formData.listingPurpose === 'Rent';
    if (!formData.title || !formData.areaSqFt || (isRent ? !formData.rentAmount : !formData.price)) {
      toast.error("Please enter a Title, Price/Rent, and Area first so the AI has context!");
      return;
    }

    setIsGeneratingAI(true);
    const token = getToken();

    try {
      const response = await fetch('http://localhost:5000/api/properties/ai-evaluate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData) 
      });

      if (!response.ok) throw new Error('Failed to generate AI content');

      const data = await response.json();
      
      setFormData(prev => ({ 
        ...prev, 
        description: data.description,
        // If Area Intel was already generated, keep that result on the details card
        aiSuitability: customAreaReport ? prev.aiSuitability : data.aiSuitability 
      }));
      
      toast.success(`✨ AI Verdict: ${data.aiSuitability.verdict}`);
      
    } catch (error) {
      console.error("AI Error:", error);
      toast.error("Failed to reach AI service. Is your backend running?");
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    const submitData = new FormData();
    
    Object.keys(formData).forEach(key => {
      if (formData[key]) {
        if (key === 'aiSuitability') {
          // FormData can't hold nested objects, so send it as a JSON string
          submitData.append('aiSuitability', JSON.stringify(formData.aiSuitability));
        } else {
          submitData.append(key, formData[key]);
        }
      }
    });

    if (areaCategory === 'Other') submitData.delete('areaId');
    else submitData.delete('customArea');

    if (formData.listingPurpose === 'Sell') {
      submitData.delete('rentAmount');
      submitData.delete('securityDepositMonths');
    } else {
      submitData.delete('price');
    }

    imageFiles.forEach(file => {
      submitData.append('images', file);
    });

    try {
      const token = getToken();
      
      const response = await fetch('http://localhost:5000/api/properties', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: submitData,
      });

      if (response.ok) {
        toast.success('Property submitted successfully! Images saved to Cloudinary.');
        setAreaCategory('');
        setCustomAreaReport(null);
        setImageFiles([]); 
        setFormData({
          title: '', type: 'Apartment', listingPurpose: 'Sell', price: '', rentAmount: '', securityDepositMonths: '', areaSqFt: '', bedrooms: '', bathrooms: '', furnishing: 'Unfurnished', areaId: '', customArea: '', description: '', aiSuitability: null
        });
      } else {
        const errData = await response.json();
        toast.error(`Failed to submit: ${errData.message || 'Check your inputs.'}`);
      }
    } catch (error) {
      console.error("Submission error:", error);
      toast.error('Server error. Is the backend running?');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isRent = formData.listingPurpose === 'Rent';

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        
        <div className="bg-gradient-to-r from-blue-900 to-indigo-900 rounded-2xl p-10 text-white shadow-md text-center">
          <UploadCloud className="w-12 h-12 text-blue-300 mx-auto mb-4" />
          <h1 className="text-3xl sm:text-4xl font-extrabold mb-2">List Your Property</h1>
          <p className="text-blue-200 text-sm max-w-xl mx-auto">
            Upload your property details below. Our AI will automatically analyze your listing and generate investment insights to attract the right buyers.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8">
          <form onSubmit={handleSubmit} className="space-y-8">
            
            {/* Basic Info Section */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center border-b pb-2">
                <Building2 className="w-5 h-5 mr-2 text-blue-600" /> Basic Details
              </h3>

              <div className="mb-6 p-4 bg-gray-50 rounded-xl border border-gray-200 flex items-center space-x-6">
                <label className="text-sm font-bold text-gray-700">Listing Purpose:</label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="radio" name="listingPurpose" value="Sell" checked={formData.listingPurpose === 'Sell'} onChange={handleChange} className="w-4 h-4 text-blue-600 focus:ring-blue-500" />
                  <span className="font-semibold text-gray-800 text-sm">For Sale</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="radio" name="listingPurpose" value="Rent" checked={formData.listingPurpose === 'Rent'} onChange={handleChange} className="w-4 h-4 text-blue-600 focus:ring-blue-500" />
                  <span className="font-semibold text-gray-800 text-sm">For Rent</span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-gray-700 mb-1">Property Title</label>
                  <input required type="text" name="title" value={formData.title} onChange={handleChange} placeholder="e.g., Luxury 3 BHK in Diplomatic Enclave" className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-blue-500 focus:border-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Property Type</label>
                  <select name="type" value={formData.type} onChange={handleChange} className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-blue-500 focus:border-blue-500">
                    <option value="Apartment">Apartment / Flat</option>
                    <option value="Villa">Villa / Independent House</option>
                    <option value="Plot">Residential Plot</option>
                    <option value="Commercial">Commercial / Office Space</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Furnishing Status</label>
                  <select name="furnishing" value={formData.furnishing} onChange={handleChange} className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-blue-500 focus:border-blue-500">
                    <option value="Unfurnished">Unfurnished</option>
                    <option value="Semi-Furnished">Semi-Furnished</option>
                    <option value="Fully Furnished">Fully Furnished</option>
                    <option value="N/A">N/A (Plots / Commercial)</option>
                  </select>
                </div>
                
                {formData.type !== 'Plot' && formData.type !== 'Commercial' && (
                  <>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Bedrooms</label>
                      <input type="number" name="bedrooms" value={formData.bedrooms} onChange={handleChange} min="1" className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-blue-500 focus:border-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Bathrooms</label>
                      <input type="number" name="bathrooms" value={formData.bathrooms} onChange={handleChange} min="1" className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-blue-500 focus:border-blue-500" />
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Price & Location Section */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center border-b pb-2">
                <MapPin className="w-5 h-5 mr-2 text-blue-600" /> Location & Pricing
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {!isRent ? (
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center">
                      <IndianRupee className="w-4 h-4 mr-1 text-gray-500"/> Sale Price (e.g., ₹ 2.50 Cr)
                    </label>
                    <input required type="text" name="price" value={formData.price} onChange={handleChange} placeholder="₹ 2.50 Cr" className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-blue-500 focus:border-blue-500" />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center">
                        <IndianRupee className="w-4 h-4 mr-1 text-gray-500"/> Monthly Rent
                      </label>
                      <input required type="text" name="rentAmount" value={formData.rentAmount} onChange={handleChange} placeholder="e.g., ₹ 45,000" className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-blue-500 focus:border-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center">
                        <Key className="w-4 h-4 mr-1 text-gray-500"/> Security Deposit (Months)
                      </label>
                      <input required type="number" name="securityDepositMonths" value={formData.securityDepositMonths} onChange={handleChange} min="1" max="12" placeholder="e.g., 2" className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-blue-500 focus:border-blue-500" />
                    </div>
                  </>
                )}

                <div className={!isRent ? '' : 'md:col-span-2'}>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Carpet Area (sq.ft)</label>
                  <input required type="number" name="areaSqFt" value={formData.areaSqFt} onChange={handleChange} placeholder="e.g., 1850" className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-blue-500 focus:border-blue-500" />
                </div>
                
                {/* ---> UNIFIED AREA INTELLIGENCE UI <--- */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center">
                    <Map className="w-4 h-4 mr-1 text-gray-500"/>
                    Area Category
                  </label>
                  <select 
                    required
                    value={areaCategory} 
                    onChange={handleCategoryChange} 
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-blue-500 focus:border-blue-500 mb-4"
                  >
                    <option value="" disabled>Select Area Category...</option>
                    <option value="Emerging">Emerging Areas</option>
                    <option value="Upcoming">Upcoming Areas</option>
                    <option value="Other">Other (Type manually)</option>
                  </select>

                  {(areaCategory === 'Emerging' || areaCategory === 'Upcoming') && (
                    <div className="flex gap-3 mb-4">
                      <select required name="areaId" value={formData.areaId} onChange={handleChange} className="w-full px-4 py-2.5 border border-blue-200 rounded-xl focus:ring-blue-500 focus:border-blue-500 bg-white">
                        <option value="" disabled>Choose the specific area...</option>
                        {areas.filter(area => (area.category || '').toLowerCase() === areaCategory.toLowerCase()).map(area => (
                          <option key={area._id} value={area._id}>{area.name}</option>
                        ))}
                      </select>
                      <button type="button" onClick={handleAnalyzeArea} disabled={isAnalyzingArea || !formData.areaId} className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition flex items-center flex-shrink-0 disabled:opacity-50">
                        {isAnalyzingArea ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1.5" />}
                        AI Area Intel
                      </button>
                    </div>
                  )}

                  {areaCategory === 'Other' && (
                    <div className="flex gap-3 mb-4">
                      <input required type="text" name="customArea" value={formData.customArea} onChange={handleChange} placeholder="e.g., Vasant Vihar, South Delhi" className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-blue-500 focus:border-blue-500 bg-white" />
                      <button type="button" onClick={handleAnalyzeArea} disabled={isAnalyzingArea || !formData.customArea} className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition flex items-center flex-shrink-0 disabled:opacity-50">
                        {isAnalyzingArea ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1.5" />}
                        AI Area Intel
                      </button>
                    </div>
                  )}

                  {customAreaReport && (
                    <div className="bg-gradient-to-br from-blue-900 to-indigo-900 rounded-xl p-5 text-white shadow-inner space-y-2 text-xs">
                      <div className="flex items-center justify-between text-blue-300 font-bold border-b border-blue-800 pb-2 mb-3">
                        <span className="flex items-center"><Sparkles className="w-3.5 h-3.5 mr-1 text-amber-400" /> PropWise Corridor Audit</span>
                        <span className="bg-emerald-500 text-white px-2.5 py-0.5 rounded text-[10px]">Score: {customAreaReport.score}/100</span>
                      </div>
                      <p><strong>Verdict:</strong> {customAreaReport.verdict}</p>
                      <p><strong>Infrastructure:</strong> {customAreaReport.infrastructure}</p>
                      <p><strong>Market Trend:</strong> {customAreaReport.priceTrend}</p>
                      <p className="text-emerald-300 font-semibold pt-1">✓ This audit will be shown on your property page.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* AI Description Section */}
            <div>
              <div className="flex justify-between items-end mb-4 border-b pb-2">
                <h3 className="text-lg font-bold text-gray-900 flex items-center">
                  <FileText className="w-5 h-5 mr-2 text-blue-600" /> Property Description
                </h3>
                <button type="button" onClick={handleGenerateAI} disabled={isGeneratingAI} className="flex items-center text-xs font-bold bg-indigo-100 hover:bg-indigo-200 text-indigo-700 px-3 py-1.5 rounded-lg transition disabled:opacity-50">
                  {isGeneratingAI ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 mr-1" />}
                  Auto-Write with AI
                </button>
              </div>
              <textarea required name="description" value={formData.description} onChange={handleChange} rows="5" placeholder="Describe the property, amenities, and neighborhood..." className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-blue-500 focus:border-blue-500 resize-none"></textarea>
            </div>

            {/* Interactive Thumbnail Gallery */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center border-b pb-2">
                <ImageIcon className="w-5 h-5 mr-2 text-blue-600" /> Property Images ({imageFiles.length}/5)
              </h3>
              
              <div className="flex flex-wrap gap-4 mb-6">
                
                {imageFiles.map((file, idx) => (
                  <div key={idx} className="relative w-24 h-24 group">
                    <img src={URL.createObjectURL(file)} alt={`Upload ${idx}`} className="w-full h-full object-cover rounded-lg border border-gray-300 shadow-sm" />
                    
                    <button 
                      type="button" 
                      onClick={() => removeImage(idx)} 
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center hover:bg-red-600 shadow-md transition transform hover:scale-110"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {imageFiles.length < 5 && (
                  <div className="relative w-24 h-24 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center text-gray-500 bg-gray-50 hover:bg-blue-50 hover:border-blue-300 cursor-pointer transition">
                    <input 
                      type="file" 
                      multiple 
                      accept="image/jpeg, image/png, image/webp"
                      onChange={handleImageChange}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <UploadCloud className="w-6 h-6 text-blue-500 mb-1" />
                    <span className="text-[10px] font-bold">Add Photo</span>
                  </div>
                )}
                
              </div>
            </div>

            <div className="pt-4">
              <button 
                type="submit" 
                disabled={isSubmitting}
                className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white font-black text-lg rounded-xl shadow-lg transition flex justify-center items-center disabled:opacity-70"
              >
                {isSubmitting ? (
                  <><Loader2 className="w-6 h-6 mr-2 animate-spin" /> Uploading to Cloudinary...</>
                ) : (
                  <><Send className="w-5 h-5 mr-2" /> Submit Property to PropWise</>
                )}
              </button>
            </div>

          </form>
        </div>

      </div>
    </div>
  );
}