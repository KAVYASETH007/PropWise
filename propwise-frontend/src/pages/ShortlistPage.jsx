import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Trash2, GitCompare, Building2, MapPin, ArrowRight, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';

// Safe check for Rent vs Sale logic
const getPropertyPurpose = (property) => {
  if (property.listingPurpose === 'Rent' || property.listingPurpose === 'Sale') {
    return property.listingPurpose;
  }
  const rentValue = Number(property.rentAmount);
  return (!isNaN(rentValue) && rentValue > 0) ? 'Rent' : 'Sale';
};

export default function ShortlistPage() {
  const [shortlistedItems, setShortlistedItems] = useState([]);
  const [isPageLoading, setIsPageLoading] = useState(true);

  const { user, isLoading: isAuthLoading } = useContext(AuthContext);

  useEffect(() => {
    if (isAuthLoading) return;

    if (!user) {
      setShortlistedItems([]);
      setIsPageLoading(false);
      return;
    }

    fetchShortlist();
  }, [user, isAuthLoading]);

  const fetchShortlist = async () => {
    try {
      const userId = user._id || user.id;
      const token = localStorage.getItem('propwise_token'); // <-- Added token retrieval

      const res = await fetch(`http://localhost:5000/api/users/${userId}/shortlist`, {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });

      if (res.ok) {
        const data = await res.json();
        setShortlistedItems(data);
      }
    } catch (error) {
      console.error('Error fetching shortlist:', error);
      toast.error('Failed to load your shortlist');
    } finally {
      setIsPageLoading(false);
    }
  };

  const handleRemove = async (propertyId) => {
    try {
      const userId = user._id || user.id;
      const token = localStorage.getItem('propwise_token'); // <-- Added token retrieval

      const res = await fetch(`http://localhost:5000/api/users/${userId}/shortlist`, {
        method: 'POST', 
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ propertyId })
      });

      if (res.ok) {
        setShortlistedItems(prev => prev.filter(item => item._id !== propertyId));
        toast.success('Removed from shortlist');
      } else {
        toast.error('Could not remove property');
      }
    } catch (error) {
      toast.error('Network error. Try again.');
    }
  };

  if (isAuthLoading || isPageLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-3" />
        <p className="text-gray-500 font-medium">Loading your portfolio...</p>
      </div>
    );
  }

  // If logged out, show the clean login required card matching Compare Properties
  if (!user) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6">
        <div className="bg-white p-10 rounded-2xl text-center max-w-md">
          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <GitCompare className="w-8 h-8 text-slate-400" />
          </div>
          <h2 className="text-2xl font-black text-gray-900 mb-2">Login Required</h2>
          <p className="text-gray-500 mb-6 text-sm">
            You must be logged in to access and compare your personally saved shortlist.
          </p>
          <Link 
            to="/login" 
            className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl transition w-full block shadow-sm text-center"
          >
            Log In or Register
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="inline-flex items-center justify-center p-3 bg-red-100 rounded-xl mb-3">
              <Heart className="w-8 h-8 text-red-600 fill-red-600" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">My Personal Shortlist</h1>
            <p className="mt-1 text-gray-600 text-sm">
              Your saved properties workspace. Stored permanently to your account for ongoing research.
            </p>
          </div>
          
          <Link 
            to="/compare-properties" 
            className="inline-flex items-center px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-xl shadow-sm transition text-sm"
          >
            <GitCompare className="w-4 h-4 mr-2" /> Compare Shortlisted ({shortlistedItems.length})
          </Link>
        </div>

        {/* Shortlisted Items List / Grid */}
        {shortlistedItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center space-y-4 shadow-sm">
            <Building2 className="w-12 h-12 text-gray-400 mx-auto" />
            <h3 className="text-xl font-bold text-gray-700">Your shortlist is empty</h3>
            <p className="text-gray-500 text-sm max-w-md mx-auto">
              Browse our verified property listings and click the heart icon to save properties to your research workspace.
            </p>
            <Link 
              to="/properties" 
              className="inline-block mt-4 px-6 py-2.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-500 transition text-sm shadow-sm"
            >
              Explore Properties
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {shortlistedItems.map((property) => {
              const cardPurpose = getPropertyPurpose(property);
              const isUnavailable = property.status === 'Sold' || property.status === 'Rented';

              return (
                <div key={property._id} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition">
                  
                  {/* Image/Price Header Block */}
                  <div className={`h-40 p-5 flex flex-col justify-end relative ${isUnavailable ? 'bg-gradient-to-br from-gray-500 to-gray-700 grayscale' : cardPurpose === 'Rent' ? 'bg-gradient-to-br from-purple-900 to-slate-800' : 'bg-gradient-to-br from-blue-900 to-slate-800'}`}>
                    
                    <div className="absolute top-4 left-4">
                      <span className={`px-3 py-1 rounded-md text-xs font-extrabold shadow-sm ${cardPurpose === 'Rent' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}`}>
                        For {cardPurpose}
                      </span>
                    </div>

                    <div className="text-2xl font-black text-white mt-auto">
                      {cardPurpose === 'Rent' ? (
                        <span>
                          ₹{property.rentAmount ? Number(property.rentAmount).toLocaleString('en-IN') : 'N/A'}
                          <span className="text-xs font-medium text-white/80 ml-1">/ mo</span>
                        </span>
                      ) : (
                        <span>{property.price?.toString().includes('₹') ? property.price : `₹${property.price}`}</span>
                      )}
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-6 flex-grow flex flex-col">
                    <h3 className={`text-lg font-bold mb-2 line-clamp-1 ${isUnavailable ? 'text-gray-500 line-through' : 'text-gray-900'}`}>
                      {property.title}
                    </h3>
                    
                    <div className="flex items-center text-gray-500 text-sm mb-4">
                      <MapPin className="w-4 h-4 mr-1 text-gray-400" /> 
                      {property.customArea || property.areaId?.name || 'Custom Location'}
                    </div>
                    
                    <div className="space-y-2 text-sm text-gray-600 mb-4">
                      <p><strong>Type:</strong> {property.type}</p>
                      <p><strong>Config:</strong> {property.bedrooms} Beds, {property.bathrooms} Baths</p>
                      <p><strong>Area:</strong> {property.areaSqFt} sq.ft</p>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="bg-gray-50 border-t border-gray-100 p-4 flex items-center justify-between gap-3">
                    <Link 
                      to={`/property/${property._id}`} 
                      className="flex-grow flex justify-center items-center bg-gray-900 hover:bg-blue-600 text-white text-xs font-semibold py-2.5 rounded-xl transition"
                    >
                      View Details <ArrowRight className="w-3 h-3 ml-1" />
                    </Link>
                    <button 
                      onClick={() => handleRemove(property._id)}
                      className="p-2.5 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white rounded-xl transition shadow-sm"
                      title="Remove from Shortlist"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
}