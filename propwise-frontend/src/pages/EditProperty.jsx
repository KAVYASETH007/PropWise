import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { 
  ArrowLeft, 
  IndianRupee, 
  Save, 
  Loader2,
  UploadCloud,
  ImageIcon,
  X 
} from 'lucide-react';

export default function EditProperty() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [areas, setAreas] = useState([]);

  // ---> NEW: State to hold new image files and existing URLs <---
  const [imageFiles, setImageFiles] = useState([]); 
  const [existingImages, setExistingImages] = useState([]);

  const [formData, setFormData] = useState({
    title: '',
    type: 'Apartment',
    listingPurpose: 'Sale',
    price: '',
    rentAmount: '',
    securityDepositMonths: 2,
    areaSqFt: '',
    bedrooms: 2,
    bathrooms: 2,
    furnishing: 'Semi-Furnished',
    status: 'Active',
    areaId: '',
    customArea: '',
    description: ''
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [propRes, areaRes] = await Promise.all([
          fetch(`http://localhost:5000/api/properties/${id}`),
          fetch('http://localhost:5000/api/areas')
        ]);

        if (!propRes.ok) throw new Error('Failed to load property');
        const propData = await propRes.json();

        if (areaRes.ok) {
          const areaData = await areaRes.json();
          setAreas(areaData);
        }

        setFormData({
          title: propData.title || '',
          type: propData.type || 'Apartment',
          listingPurpose: propData.listingPurpose || 'Sale',
          price: propData.price || '',
          rentAmount: propData.rentAmount || '',
          securityDepositMonths: propData.securityDepositMonths || 2,
          areaSqFt: propData.areaSqFt || '',
          bedrooms: propData.bedrooms ?? 2,
          bathrooms: propData.bathrooms ?? 2,
          furnishing: propData.furnishing || 'Semi-Furnished',
          status: propData.status || 'Active',
          areaId: propData.areaId?._id || propData.areaId || '',
          customArea: propData.customArea || '',
          description: propData.description || ''
        });

        // Store existing Cloudinary URLs so we can show them on the page
        if (propData.images && propData.images.length > 0) {
          setExistingImages(propData.images);
        }

        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching property data:', error);
        toast.error('Could not load property details');
        setIsLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  // ---> NEW: Handle adding files without overwriting <---
  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    
    setImageFiles(prev => {
      const combined = [...prev, ...files];
      if (existingImages.length + combined.length > 5) {
        toast.error("You can only have a maximum of 5 images in total.");
        // Only slice up to the allowed remaining amount
        return combined.slice(0, 5 - existingImages.length);
      }
      return combined;
    });
    
    // Reset input so you can click the same file again if needed
    e.target.value = ''; 
  };

  // ---> NEW: Delete functions for UI <---
  const removeExistingImage = (indexToRemove) => {
    setExistingImages(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const removeNewImage = (indexToRemove) => {
    setImageFiles(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  // Helper function to safely get the token
  const getToken = () => {
    let token = localStorage.getItem('token');
    if (!token) {
      const userData = localStorage.getItem('user');
      if (userData) token = JSON.parse(userData).token;
    }
    return token;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const submitData = new FormData();

      // Append text fields
      Object.keys(formData).forEach(key => {
        if (formData[key] !== null && formData[key] !== undefined) {
          submitData.append(key, formData[key]);
        }
      });

      // Ensure number formatting
      submitData.set('areaSqFt', Number(formData.areaSqFt));
      submitData.set('bedrooms', Number(formData.bedrooms));
      submitData.set('bathrooms', Number(formData.bathrooms));
      submitData.set('securityDepositMonths', Number(formData.securityDepositMonths));

      // ---> NEW: Append the kept OLD images <---
      existingImages.forEach(url => {
        submitData.append('existingImages', url);
      });

      // ---> NEW: Append NEW image files <---
      if (imageFiles.length > 0) {
        imageFiles.forEach(file => {
          submitData.append('images', file);
        });
      }

      const token = getToken();

      const res = await fetch(`http://localhost:5000/api/properties/${id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}` 
        },
        body: submitData
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to update property');
      }

      toast.success('Property updated successfully!');
      navigate(`/property/${id}`);
    } catch (error) {
      console.error('Update error:', error);
      toast.error(error.message || 'An error occurred while saving.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-3" />
        <p className="text-gray-600 font-medium">Loading listing details...</p>
      </div>
    );
  }

  const isRent = formData.listingPurpose === 'Rent';

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        
        <Link 
          to="/dashboard" 
          className="inline-flex items-center text-sm font-semibold text-blue-600 hover:text-blue-800"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
        </Link>

        <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm">
          <div className="border-b pb-4 mb-6">
            <h1 className="text-2xl font-black text-gray-900">Edit Property Listing</h1>
            <p className="text-sm text-gray-500 mt-1">
              Modify specifications, pricing, terms, and status for this listing.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Title & Status */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Listing Title
                </label>
                <input
                  type="text"
                  name="title"
                  required
                  value={formData.title}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  placeholder="e.g., Luxury 3 BHK High-Rise Apartment"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Listing Status
                </label>
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white font-medium"
                >
                  <option value="Active">Active</option>
                  <option value="Sold">Sold</option>
                  <option value="Rented">Rented</option>
                  <option value="Private">Private / Draft</option>
                </select>
              </div>
            </div>

            {/* Purpose & Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Listing Purpose
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, listingPurpose: 'Sale' }))}
                    className={`py-2.5 text-sm font-bold rounded-xl border transition ${
                      !isRent 
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm' 
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    For Sale
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, listingPurpose: 'Rent' }))}
                    className={`py-2.5 text-sm font-bold rounded-xl border transition ${
                      isRent 
                        ? 'bg-purple-600 text-white border-purple-600 shadow-sm' 
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    For Rent
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Property Type
                </label>
                <select
                  name="type"
                  value={formData.type}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                >
                  <option value="Apartment">Apartment</option>
                  <option value="Independent Floor">Independent Floor</option>
                  <option value="Villa">Villa</option>
                  <option value="Plot">Plot / Land</option>
                  <option value="Commercial">Commercial Space</option>
                </select>
              </div>
            </div>

            {/* Financials */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
              <h3 className="text-xs font-bold uppercase text-slate-600 tracking-wider flex items-center">
                <IndianRupee className="w-4 h-4 mr-1 text-slate-700" />
                {isRent ? 'Rental Terms & Security' : 'Sale Pricing'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {!isRent ? (
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Expected Sale Price
                    </label>
                    <input
                      type="text"
                      name="price"
                      required={!isRent}
                      value={formData.price}
                      onChange={handleChange}
                      placeholder="e.g. ₹1.85 Cr or 18500000"
                      className="w-full px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Monthly Rent
                      </label>
                      <input
                        type="text"
                        name="rentAmount"
                        required={isRent}
                        value={formData.rentAmount}
                        onChange={handleChange}
                        placeholder="e.g. ₹45,000 / month"
                        className="w-full px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Security Deposit (Months)
                      </label>
                      <input
                        type="number"
                        name="securityDepositMonths"
                        min="1"
                        max="12"
                        value={formData.securityDepositMonths}
                        onChange={handleChange}
                        className="w-full px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none"
                      />
                    </div>
                  </>
                )}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Super Built-up Area (Sq.Ft)
                  </label>
                  <input
                    type="number"
                    name="areaSqFt"
                    required
                    value={formData.areaSqFt}
                    onChange={handleChange}
                    placeholder="e.g. 1650"
                    className="w-full px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Specifications */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Bedrooms
                </label>
                <input
                  type="number"
                  name="bedrooms"
                  min="0"
                  max="10"
                  value={formData.bedrooms}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Bathrooms
                </label>
                <input
                  type="number"
                  name="bathrooms"
                  min="0"
                  max="10"
                  value={formData.bathrooms}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Furnishing
                </label>
                <select
                  name="furnishing"
                  value={formData.furnishing}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                >
                  <option value="Unfurnished">Unfurnished</option>
                  <option value="Semi-Furnished">Semi-Furnished</option>
                  <option value="Fully-Furnished">Fully-Furnished</option>
                </select>
              </div>
            </div>

            {/* Location & Corridor */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Corridor / Seeded Area
                </label>
                <select
                  name="areaId"
                  value={formData.areaId}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                >
                  <option value="">Custom Neighborhood (Not in Seed List)</option>
                  {areas.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.name} ({a.city || 'Delhi-NCR'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Custom Area / Micro-Market Name
                </label>
                <input
                  type="text"
                  name="customArea"
                  value={formData.customArea}
                  onChange={handleChange}
                  placeholder="e.g. Sector 95A Gurugram"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Property Description
              </label>
              <textarea
                name="description"
                rows="4"
                value={formData.description}
                onChange={handleChange}
                placeholder="Detail key property features, connectivity points, and society amenities..."
                className="w-full px-4 py-3 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* ---> NEW: Interactive Image Gallery <--- */}
            <div className="border-t border-gray-200 pt-6 mt-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center">
                <ImageIcon className="w-5 h-5 mr-2 text-blue-600" /> Manage Images ({existingImages.length + imageFiles.length}/5)
              </h3>
              
              <div className="flex flex-wrap gap-4 mb-6">
                
                {/* 1. Map over the images already in the database */}
                {existingImages.map((url, idx) => (
                  <div key={`old-${idx}`} className="relative w-24 h-24 group">
                    <img src={url} alt={`Existing ${idx}`} className="w-full h-full object-cover rounded-lg border border-gray-300 shadow-sm" />
                    
                    {/* RED X BUTTON */}
                    <button 
                      type="button" 
                      onClick={() => removeExistingImage(idx)} 
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center hover:bg-red-600 shadow-md transition transform hover:scale-110"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                
                {/* 2. Map over the newly selected image files from the computer */}
                {imageFiles.map((file, idx) => (
                  <div key={`new-${idx}`} className="relative w-24 h-24 group">
                    <img src={URL.createObjectURL(file)} alt={`New ${idx}`} className="w-full h-full object-cover rounded-lg border-2 border-blue-400 shadow-sm" />
                    <span className="absolute bottom-0 left-0 right-0 bg-blue-500/80 text-white text-[10px] font-bold text-center py-0.5 rounded-b-lg">NEW</span>
                    
                    {/* RED X BUTTON */}
                    <button 
                      type="button" 
                      onClick={() => removeNewImage(idx)} 
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center hover:bg-red-600 shadow-md transition transform hover:scale-110"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {/* 3. Upload Button Box (Disappears when 5 images are reached) */}
                {(existingImages.length + imageFiles.length) < 5 && (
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

            {/* Submit Bar */}
            <div className="pt-6 border-t border-gray-200 flex items-center justify-end space-x-4">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="px-5 py-2.5 border border-gray-300 text-gray-700 font-semibold rounded-xl text-sm hover:bg-gray-100 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm transition shadow disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" /> Save Changes
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}