import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { 
  Heart, 
  Calendar, 
  MessageSquare, 
  GitCompare, 
  User, 
  Compass, 
  Building2, 
  ArrowRight, 
  Loader2, 
  Home, 
  MapPin, 
  Edit, 
  Trash2, 
  Tag,
  BookmarkCheck,
  Clock
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';

export default function Dashboard() {
  const { user } = useContext(AuthContext);
  const firstName = user?.name ? user.name.split(' ')[0] : 'Guest';

  // Dynamic States for All Metrics
  const [stats, setStats] = useState({
    shortlists: 0,
    visits: 0,
    inquiries: 0,
    comparisons: 0
  });

  const [recommendedArea, setRecommendedArea] = useState(null);
  const [myProperties, setMyProperties] = useState([]);
  const [savedComparisons, setSavedComparisons] = useState([]);
  const [isLoadingProps, setIsLoadingProps] = useState(true);

  // Helper to securely get auth token
  const getToken = () => {
    let token = localStorage.getItem('token') || localStorage.getItem('propwise_token');
    if (!token) {
      const userData = localStorage.getItem('user');
      if (userData) token = JSON.parse(userData).token;
    }
    return token;
  };

  useEffect(() => {
    // 1. Fetch AI Recommended Area
    const fetchRecommendation = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/areas');
        const data = await response.json();
        if (data.length > 0) {
          const emerging = data.find(a => (a.category || '').toLowerCase() === 'emerging') || data[0];
          setRecommendedArea(emerging);
        }
      } catch (error) {
        console.error("Error fetching recommendation:", error);
      }
    };

    // 2. Fetch User's Properties
    const fetchMyProperties = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/properties');
        const data = await response.json();
        
        if (user && data && Array.isArray(data)) {
          const myId = user._id || user.id;
          const userProps = data.filter(p => {
            const propOwnerId = p.ownerId?._id || p.ownerId; 
            return myId && propOwnerId && String(propOwnerId) === String(myId);
          });
          setMyProperties(userProps);
        }
      } catch (error) {
        console.error("Error fetching my properties:", error);
      } finally {
        setIsLoadingProps(false);
      }
    };

    // 3. Fetch All Dashboard Metrics (Shortlists, Visits, Inquiries, Comparisons)
    const fetchDashboardMetrics = async () => {
      if (!user) return;
      const myId = user._id || user.id;
      const token = getToken();

      try {
        // Fetch live shortlist count
        const shortlistRes = await fetch(`http://localhost:5000/api/users/${myId}/shortlist`);
        let shortlistCount = 0;
        if (shortlistRes.ok) {
          const shortlistData = await shortlistRes.json();
          shortlistCount = shortlistData.length || 0;
        }

        // Fetch live inquiries, visits & saved comparisons
        let visitsCount = 0;
        let inquiriesCount = 0;
        let comparisonsCount = 0;

        if (token) {
          // Get Inquiries & Visits
          const statsRes = await fetch('http://localhost:5000/api/users/dashboard-stats', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (statsRes.ok) {
            const statsData = await statsRes.json();
            visitsCount = statsData.visits || 0;
            inquiriesCount = statsData.inquiries || 0;
          }

          // Get Backend Saved Comparisons List & Count
          const compRes = await fetch('http://localhost:5000/api/users/comparisons', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (compRes.ok) {
            const compData = await compRes.json();
            const list = compData.comparisons || [];
            comparisonsCount = list.length;
            // Sort newest first
            setSavedComparisons([...list].reverse());
          }
        }

        // Update all stats at once
        setStats({
          shortlists: shortlistCount,
          visits: visitsCount,
          inquiries: inquiriesCount,
          comparisons: comparisonsCount
        });

      } catch (error) {
        console.error("Error fetching dashboard metrics:", error);
      }
    };

    fetchRecommendation();
    if (user) {
      fetchMyProperties();
      fetchDashboardMetrics();
    }
  }, [user]);

  // Property Delete Function
  const handleDelete = async (propertyId) => {
    if (!window.confirm("Are you sure you want to delete this listing? This action cannot be undone.")) return;

    try {
      const token = getToken();
      const response = await fetch(`http://localhost:5000/api/properties/${propertyId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        toast.success("Listing deleted successfully!");
        setMyProperties(myProperties.filter(p => p._id !== propertyId));
      } else {
        const err = await response.json();
        toast.error(err.message || "Failed to delete the listing.");
      }
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("Server error. Is the backend running?");
    }
  };

  // Property Status Change Function
  const handleStatusChange = async (propertyId, newStatus) => {
    try {
      const token = getToken();
      const response = await fetch(`http://localhost:5000/api/properties/${propertyId}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (response.ok) {
        toast.success(`Status updated to ${newStatus}`);
        setMyProperties(myProperties.map(p => p._id === propertyId ? { ...p, status: newStatus } : p));
      } else {
        if (response.status === 404) {
          const fallbackRes = await fetch(`http://localhost:5000/api/properties/${propertyId}/status`, {
            method: 'PUT',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status: newStatus })
          });
          if (fallbackRes.ok) {
            toast.success(`Status updated to ${newStatus}`);
            setMyProperties(myProperties.map(p => p._id === propertyId ? { ...p, status: newStatus } : p));
            return;
          }
        }
        const err = await response.json();
        toast.error(err.message || "Failed to update status.");
      }
    } catch (error) {
      console.error("Status update error:", error);
      toast.error("Server error updating status.");
    }
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'Sold': return 'bg-red-500';
      case 'Rented': return 'bg-purple-500';
      case 'Private': return 'bg-gray-600';
      default: return 'bg-emerald-500'; 
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Dashboard Welcome Header */}
        <div className="bg-gradient-to-r from-blue-900 to-indigo-900 rounded-2xl p-8 text-white shadow-md flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-blue-800 rounded-2xl flex items-center justify-center text-white font-bold text-2xl border border-blue-700 shadow-inner flex-shrink-0">
              <User className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Welcome back, <span className="capitalize">{firstName}</span>
              </h1>
              <p className="text-blue-200 text-sm mt-1 font-medium">
                Your personal real-estate research and intelligence workspace.
              </p>
            </div>
          </div>
          <Link 
            to="/properties" 
            className="inline-flex items-center px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl transition text-sm shadow flex-shrink-0"
          >
            Explore Properties <ArrowRight className="w-4 h-4 ml-2" />
          </Link>
        </div>

        {/* Quick Stats Summary Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-500">Shortlisted</span>
              <Heart className="w-5 h-5 text-red-500" />
            </div>
            <div className="text-3xl font-extrabold text-gray-900">{stats.shortlists}</div>
            <Link to="/shortlist" className="text-xs text-blue-600 hover:underline mt-2 inline-block font-medium">View Shortlist →</Link>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-500">Visit Requests</span>
              <Calendar className="w-5 h-5 text-blue-500" />
            </div>
            <div className="text-3xl font-extrabold text-gray-900">{stats.visits}</div>
            <Link to="/inbox" className="text-xs text-blue-600 hover:underline mt-2 inline-block font-medium">View Visit Status →</Link>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-500">Active Inquiries</span>
              <MessageSquare className="w-5 h-5 text-emerald-500" />
            </div>
            <div className="text-3xl font-extrabold text-gray-900">{stats.inquiries}</div>
            <Link to="/inbox" className="text-xs text-blue-600 hover:underline mt-2 inline-block font-medium">Open Inbox →</Link>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-500">Saved Comparisons</span>
              <GitCompare className="w-5 h-5 text-purple-500" />
            </div>
            <div className="text-3xl font-extrabold text-gray-900">{stats.comparisons}</div>
            <Link to="/saved-comparisons" className="text-xs text-blue-600 hover:underline mt-2 inline-block font-medium">View all saved →</Link>
          </div>
        </div>

        {/* Quick Workspace Shortcuts & Recommendations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-lg font-bold text-gray-900 flex items-center">
              <Building2 className="w-5 h-5 mr-2 text-blue-600" /> Research Shortcuts
            </h3>
            <div className="space-y-2">
              <Link to="/shortlist" className="block p-3 rounded-xl bg-gray-50 hover:bg-blue-50 text-gray-700 hover:text-blue-700 font-medium transition text-sm">
                📁 Access My Shortlist Workspace
              </Link>
              <Link to="/compare-properties" className="block p-3 rounded-xl bg-gray-50 hover:bg-purple-50 text-gray-700 hover:text-purple-700 font-medium transition text-sm">
                ⚖️ Side-by-Side Property Comparison
              </Link>
              <Link to="/compare-areas" className="block p-3 rounded-xl bg-gray-50 hover:bg-emerald-50 text-gray-700 hover:text-emerald-700 font-medium transition text-sm">
                🧭 Side-by-Side Area Comparison
              </Link>
              <Link to="/ai-consultant" className="block p-3 rounded-xl bg-gray-50 hover:bg-blue-50 text-gray-700 hover:text-blue-700 font-medium transition text-sm">
                📈 Explore AI Area Intelligence
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-lg font-bold text-gray-900 flex items-center">
              <Compass className="w-5 h-5 mr-2 text-emerald-600" /> Recommended Area
            </h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              Based on your search profile, here is a high-potential Delhi-NCR corridor to review:
            </p>
            
            {recommendedArea ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100 flex justify-between items-center">
                <div>
                  <h4 className="font-bold text-emerald-900 text-sm">{recommendedArea.name}</h4>
                  <p className="text-xs text-emerald-700 mt-0.5">AI Score: {recommendedArea.score || 85}/100 • High Demand</p>
                </div>
                <Link to={`/area/${recommendedArea._id}`} className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-500 transition">
                  View
                </Link>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center">
                <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
              </div>
            )}
          </div>
        </div>

        {/* ---> NEW: SAVED COMPARISONS SECTION DIRECTLY ON DASHBOARD <--- */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
                <BookmarkCheck className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  Saved Property & Area Comparisons
                  <span className="bg-purple-100 text-purple-800 text-xs font-extrabold px-2.5 py-0.5 rounded-full">
                    {savedComparisons.length}
                  </span>
                </h2>
                <p className="text-xs text-gray-500">
                  Comparisons you saved from the Property or Area Comparison Matrix.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to="/compare-properties"
                className="text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 px-3.5 py-2 rounded-xl transition"
              >
                + New Property Compare
              </Link>
              <Link
                to="/saved-comparisons"
                className="text-xs font-bold text-blue-600 hover:underline flex items-center"
              >
                View Full Page <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Link>
            </div>
          </div>

          {savedComparisons.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedComparisons.slice(0, 6).map((comp, idx) => {
                const isAreaComp = (comp.comparisonType || '').toLowerCase().includes('area');
                const targetUrl = isAreaComp
                  ? `/compare-areas?ids=${(comp.itemIds || []).join(',')}`
                  : `/compare-properties?ids=${(comp.itemIds || []).join(',')}`;

                return (
                  <div
                    key={comp._id || idx}
                    className="p-4 rounded-xl border border-gray-200 hover:border-purple-300 bg-slate-50/60 hover:bg-white transition flex flex-col justify-between shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          isAreaComp ? 'bg-emerald-100 text-emerald-800' : 'bg-purple-100 text-purple-800'
                        }`}>
                          {comp.comparisonType || 'Property'} Comparison
                        </span>
                        <span className="text-[11px] text-gray-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {comp.createdAt
                            ? new Date(comp.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                            : 'Saved'}
                        </span>
                      </div>

                      <h4 className="font-bold text-gray-900 text-sm line-clamp-2">
                        {comp.title || 'Saved Property Comparison'}
                      </h4>
                      <p className="text-xs text-gray-500 mt-1">
                        Comparing {comp.itemIds?.length || 2} {isAreaComp ? 'corridors' : 'properties'} side-by-side
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-gray-200/70 flex items-center justify-between">
                      <Link
                        to={targetUrl}
                        className="text-xs font-extrabold text-purple-700 hover:text-purple-900 inline-flex items-center gap-1"
                      >
                        Open in Comparison Matrix <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-gray-200">
              <GitCompare className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-gray-700">No Saved Comparisons Yet</p>
              <p className="text-xs text-gray-500 mt-1">
                Go to <strong>Compare Properties</strong> and click <strong>"Save Compare"</strong> to store your comparisons here.
              </p>
            </div>
          )}
        </div>

        {/* DYNAMIC Properties Listed by You Section */}
        <div className="mt-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-gray-900 flex items-center">
              <Home className="w-6 h-6 mr-2 text-blue-600" /> Properties Listed by You
              <span className="ml-3 bg-blue-100 text-blue-800 text-sm font-extrabold px-3 py-0.5 rounded-full">
                {myProperties.length}
              </span>
            </h2>
            {myProperties.length > 0 && (
              <Link to="/add-property" className="px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-500 transition">
                + Add Property
              </Link>
            )}
          </div>
          
          {isLoadingProps ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-10 flex justify-center items-center">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            </div>
          ) : myProperties.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {myProperties.map((property) => (
                <div key={property._id} className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm flex flex-col hover:shadow-md transition">
                  
                  {/* Image & Badges */}
                  <div className="h-40 bg-gray-200 relative">
                    <img 
                      src={property.images && property.images.length > 0 ? property.images[0] : "https://images.unsplash.com/photo-1560518883-ce09059eeffa?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80"} 
                      alt={property.title}
                      className={`w-full h-full object-cover transition ${property.status === 'Sold' || property.status === 'Rented' ? 'grayscale opacity-70' : ''}`}
                    />
                    
                    {/* Status Badge */}
                    <div className={`absolute top-2 left-2 text-white text-xs font-bold px-2.5 py-1 rounded-md shadow-sm ${getStatusColor(property.status || 'Active')}`}>
                      {property.status || 'Active'}
                    </div>

                    <div className="absolute top-2 right-2 bg-blue-600 text-white text-xs font-bold px-2 py-1 rounded-md shadow-sm">
                      {property.listingPurpose === 'Rent' ? `${property.rentAmount} / mo` : `₹${property.price}`}
                    </div>
                  </div>

                  {/* Property Details */}
                  <div className="p-4 flex-grow">
                    <h3 className="font-bold text-gray-900 truncate">{property.title}</h3>
                    <div className="flex items-center text-gray-500 text-sm mt-1 mb-3">
                      <MapPin className="w-4 h-4 mr-1" /> {property.customArea || property.location || 'Location specified'}
                    </div>
                    <Link to={`/property/${property._id}`} className="text-blue-600 font-medium text-sm hover:underline">
                      View Details →
                    </Link>
                  </div>

                  {/* MANAGEMENT ACTION BAR */}
                  <div className="bg-gray-50 border-t border-gray-200 p-3 flex justify-between items-center text-sm">
                    {/* Status Dropdown */}
                    <div className="flex items-center text-gray-600 font-medium">
                      <Tag className="w-4 h-4 mr-1.5 text-gray-400" />
                      <select 
                        value={property.status || 'Active'} 
                        onChange={(e) => handleStatusChange(property._id, e.target.value)}
                        className="bg-transparent border-none p-0 focus:ring-0 text-sm font-semibold cursor-pointer outline-none"
                      >
                        <option value="Active">Active</option>
                        <option value="Private">Private</option>
                        <option value="Sold">Sold</option>
                        <option value="Rented">Rented</option>
                      </select>
                    </div>

                    <div className="flex items-center space-x-3">
                      {/* Edit Button */}
                      <Link to={`/edit-property/${property._id}`} className="text-blue-600 hover:text-blue-800 flex items-center font-medium transition">
                        <Edit className="w-4 h-4 mr-1" /> Edit
                      </Link>
                      
                      {/* Delete Button */}
                      <button 
                        onClick={() => handleDelete(property._id)}
                        className="text-red-500 hover:text-red-700 flex items-center font-medium transition"
                      >
                        <Trash2 className="w-4 h-4 mr-1" /> Delete
                      </button>
                    </div>
                  </div>

                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center shadow-sm flex flex-col items-center justify-center">
              <div className="bg-gray-50 p-4 rounded-full mb-4">
                <Home className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">No active listings</h3>
              <p className="text-sm text-gray-500 mt-1 max-w-sm">
                You haven't posted any properties on PropWise yet. Ready to list your first real estate asset?
              </p>
              <Link 
                to="/add-property"
                className="mt-6 inline-block px-5 py-2.5 bg-blue-50 text-blue-700 font-semibold rounded-xl hover:bg-blue-100 transition border border-blue-100"
              >
                + Post a Property
              </Link>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}