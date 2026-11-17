import React from 'react';
import { Link } from 'react-router-dom';
import { Bed, Bath, Square, Flame, Heart, MapPin } from 'lucide-react';

export default function PropertyCard({ property }) {
  const formatPrice = (amount) => {
    if (!amount) return 'Price on Request';
    const num = Number(amount);
    return isNaN(num) ? amount : num.toLocaleString('en-IN');
  };

  const hasImage = property.images && property.images.length > 0;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-lg transition overflow-hidden flex flex-col">
      
      {/* ---> NEW: Dynamic Background Image <--- */}
      <div 
        className={`h-48 bg-slate-200 flex items-center justify-center relative bg-cover bg-center ${hasImage ? '' : 'bg-slate-200'}`}
        style={hasImage ? { backgroundImage: `url(${property.images[0]})` } : {}}
      >
        {!hasImage && (
          <span className="text-slate-400 font-medium">No Image Available</span>
        )}

        <button className="absolute top-4 right-4 p-2 bg-white/80 rounded-full hover:bg-red-50 hover:text-red-500 transition shadow-sm z-10">
          <Heart className="w-5 h-5 text-gray-500 hover:text-red-500 transition-colors" />
        </button>
        
        <div className="absolute top-4 left-4 z-10">
          <span className={`px-3 py-1 rounded-full text-xs font-bold shadow-sm ${
            property.listingPurpose === 'Rent' 
              ? 'bg-purple-100 text-purple-700 border border-purple-200' 
              : 'bg-blue-100 text-blue-700 border border-blue-200'
          }`}>
            For {property.listingPurpose || 'Sale'}
          </span>
        </div>
      </div>

      <div className="p-5 flex-grow">
        <div className="mb-2">
          {property.listingPurpose === 'Rent' ? (
            <div className="text-2xl font-black text-purple-700 tracking-tight">
              ₹{formatPrice(property.rentAmount)}
              <span className="text-sm font-medium text-gray-500 tracking-normal"> / month</span>
            </div>
          ) : (
            <div className="text-2xl font-black text-blue-700 tracking-tight">
              ₹{formatPrice(property.price)}
            </div>
          )}
        </div>

        <h3 className="text-lg font-bold text-gray-900 mb-1 line-clamp-1">{property.title}</h3>
        
        <p className="text-gray-500 text-sm flex items-center mb-4">
          <MapPin className="w-4 h-4 mr-1 text-gray-400" /> 
          {property.customArea || property.areaId?.name || 'Delhi-NCR'}
        </p>

        <div className="grid grid-cols-3 gap-2 py-3 border-y border-gray-100 mb-4">
          <div className="flex flex-col">
            <span className="text-xs text-gray-500 font-medium flex items-center mb-1">
              <Bed className="w-3.5 h-3.5 mr-1" /> Beds
            </span>
            <span className="font-bold text-gray-900">{property.bedrooms || 'N/A'}</span>
          </div>
          <div className="flex flex-col border-l border-gray-100 pl-3">
            <span className="text-xs text-gray-500 font-medium flex items-center mb-1">
              <Bath className="w-3.5 h-3.5 mr-1" /> Baths
            </span>
            <span className="font-bold text-gray-900">{property.bathrooms || 'N/A'}</span>
          </div>
          <div className="flex flex-col border-l border-gray-100 pl-3">
            <span className="text-xs text-gray-500 font-medium flex items-center mb-1">
              <Square className="w-3.5 h-3.5 mr-1" /> Area
            </span>
            <span className="font-bold text-gray-900">{property.areaSqFt} <span className="text-xs font-medium">sqft</span></span>
          </div>
        </div>

        <div className="bg-rose-50 rounded-xl p-3 flex items-center justify-between text-xs font-semibold text-rose-700 border border-rose-100">
          <div className="flex items-center">
            <Flame className="w-4 h-4 mr-1 text-rose-500" /> High PropWise Interest
          </div>
          <div>{property.userInterest?.shortlists || 12} Shortlists</div>
        </div>
      </div>

      <div className="bg-gray-50 p-4">
        <Link 
          to={`/property/${property._id}`} 
          className="block w-full text-center bg-gray-900 text-white hover:bg-gray-800 font-semibold py-2.5 rounded-xl transition shadow-sm"
        >
          View Property Details
        </Link>
      </div>
    </div>
  );
}