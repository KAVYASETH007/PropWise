import React, { useState, useEffect, useContext } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { 
  Search, 
  Filter, 
  Building2, 
  MapPin, 
  Sparkles, 
  ArrowRight, 
  Home, 
  RefreshCw, 
  PlusCircle, 
  Map, 
  Loader2, 
  Heart, 
  Bell, 
  BellRing, 
  X, 
  CheckCircle2, 
  Mail 
} from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';

const parsePriceToNumber = (priceStr) => {
  if (!priceStr) return 0;
  let num = parseFloat(priceStr.toString().replace(/[^0-9.]/g, ''));
  if (priceStr.toString().includes('Cr')) return num * 10000000;
  if (priceStr.toString().includes('L') || priceStr.toString().includes('Lac')) return num * 100000;
  return num;
};

const getPropertyPurpose = (property) => {
  if (property.listingPurpose === 'Rent' || property.listingPurpose === 'Sale') {
    return property.listingPurpose; 
  }
  const rentValue = Number(property.rentAmount);
  return (!isNaN(rentValue) && rentValue > 0) ? 'Rent' : 'Sale';
};

const PROPERTY_TYPE_OPTIONS = [
  'Apartment',
  'Villa',
  'Plot',
  'Commercial',
  'Builder Floor'
];

export default function Properties() {
  const [properties, setProperties] = useState([]);
  const [areas, setAreas] = useState([]);
  const [shortlistedIds, setShortlistedIds] = useState([]); 
  const [isLoading, setIsLoading] = useState(true);

  const [searchParams] = useSearchParams();
  const urlAreaId = searchParams.get('areaId');

  const [purposeFilter, setPurposeFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [propertyTypeFilter, setPropertyTypeFilter] = useState('All'); 
  const [areaCategoryFilter, setAreaCategoryFilter] = useState('All'); 
  const [specificAreaFilter, setSpecificAreaFilter] = useState('All'); 
  const [bhkFilter, setBhkFilter] = useState('All');
  const [budgetFilter, setBudgetFilter] = useState('All');

  const [visibleCount, setVisibleCount] = useState(6);

  // ---> Property Alert & Feedback Modal + Notifications State <---
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [showNotificationsDrawer, setShowNotificationsDrawer] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [savingAlerts, setSavingAlerts] = useState(false);

  const [alertForm, setAlertForm] = useState({
    enabled: true,
    areas: [],
    customAreaInput: '',
    propertyTypes: [],
    listingPurpose: 'All',
    feedbackNote: ''
  });

  const { user } = useContext(AuthContext);

  const getToken = () => {
    let token = localStorage.getItem('propwise_token') || localStorage.getItem('token');
    if (!token) {
      const savedUser = localStorage.getItem('user');
      if (savedUser) {
        try {
          token = JSON.parse(savedUser).token;
        } catch {
          // ignore
        }
      }
    }
    return token;
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [propRes, areaRes] = await Promise.all([
          fetch('http://localhost:5000/api/properties'),
          fetch('http://localhost:5000/api/areas')
        ]);
        
        const propData = await propRes.json();
        const areaData = await areaRes.json();
        
        const publicProperties = Array.isArray(propData) 
          ? propData.filter(p => p.status !== 'Private') 
          : [];
        
        setProperties(publicProperties);
        setAreas(Array.isArray(areaData) ? areaData : []);

        if (urlAreaId && Array.isArray(areaData)) {
          setSpecificAreaFilter(urlAreaId);
          const matchedArea = areaData.find(a => a._id.toString() === urlAreaId.toString());
          if (matchedArea && matchedArea.category) {
            setAreaCategoryFilter(matchedArea.category);
          }
        }

        if (user) {
          const userId = user._id || user.id;
          const token = getToken();

          const [userRes, prefRes, notifRes] = await Promise.all([
            fetch(`http://localhost:5000/api/users/${userId}/shortlist`),
            fetch('http://localhost:5000/api/users/alert-preferences', {
              headers: { Authorization: `Bearer ${token}` }
            }),
            fetch('http://localhost:5000/api/users/notifications', {
              headers: { Authorization: `Bearer ${token}` }
            })
          ]);

          if (userRes.ok) {
            const shortlistData = await userRes.json();
            setShortlistedIds(shortlistData.map(item => item._id || item));
          }

          if (notifRes.ok) {
            const notifList = await notifRes.json();
            if (Array.isArray(notifList)) {
              setNotifications(notifList);
              setUnreadCount(notifList.filter(n => !n.isRead).length);
            }
          }

          if (prefRes.ok) {
            const prefData = await prefRes.json();
            const prefs = prefData.alertPreferences || {};
            setAlertForm({
              enabled: prefs.enabled ?? true,
              areas: Array.isArray(prefs.areas) ? prefs.areas : [],
              customAreaInput: '',
              propertyTypes: Array.isArray(prefs.propertyTypes) ? prefs.propertyTypes : [],
              listingPurpose: prefs.listingPurpose || 'All',
              feedbackNote: prefs.feedbackNote || ''
            });

            // Show the search feedback/alert prompt once per session if user hasn't configured or skipped it yet
            const sessionSkipped = sessionStorage.getItem('propwise_alert_prompt_shown');
            const hasConfigured = prefs.enabled && ((prefs.areas && prefs.areas.length > 0) || (prefs.propertyTypes && prefs.propertyTypes.length > 0));
            if (!hasConfigured && !prefs.skippedAt && !sessionSkipped) {
              setTimeout(() => {
                setShowAlertModal(true);
                sessionStorage.setItem('propwise_alert_prompt_shown', 'true');
              }, 1200);
            }
          }
        }

        setIsLoading(false);
      } catch (error) {
        console.error("Error fetching live data:", error);
        setIsLoading(false);
      }
    };

    fetchData();
  }, [urlAreaId, user]);

  // Pre-fill the alert form if the user searches or selects a specific area/type filter
  const openAlertModalWithCurrentSearch = () => {
    if (!user) {
      toast.error('Please log in to set up email property alerts');
      return;
    }

    const selectedAreaObj = areas.find(a => a._id === specificAreaFilter);
    const prefilledAreas = [...alertForm.areas];
    if (selectedAreaObj && !prefilledAreas.includes(selectedAreaObj.name)) {
      prefilledAreas.push(selectedAreaObj.name);
    } else if (searchTerm.trim() && !prefilledAreas.includes(searchTerm.trim())) {
      prefilledAreas.push(searchTerm.trim());
    }

    const prefilledTypes = [...alertForm.propertyTypes];
    if (propertyTypeFilter !== 'All' && !prefilledTypes.includes(propertyTypeFilter)) {
      prefilledTypes.push(propertyTypeFilter);
    }

    setAlertForm(prev => ({
      ...prev,
      enabled: true,
      areas: prefilledAreas,
      propertyTypes: prefilledTypes
    }));
    setShowAlertModal(true);
  };

  const toggleAreaSelection = (areaName) => {
    setAlertForm(prev => {
      const exists = prev.areas.includes(areaName);
      return {
        ...prev,
        areas: exists ? prev.areas.filter(a => a !== areaName) : [...prev.areas, areaName]
      };
    });
  };

  const toggleTypeSelection = (typeName) => {
    setAlertForm(prev => {
      const exists = prev.propertyTypes.includes(typeName);
      return {
        ...prev,
        propertyTypes: exists ? prev.propertyTypes.filter(t => t !== typeName) : [...prev.propertyTypes, typeName]
      };
    });
  };

  const handleAddCustomAreaChip = () => {
    const trimmed = alertForm.customAreaInput.trim();
    if (!trimmed) return;
    if (!alertForm.areas.includes(trimmed)) {
      setAlertForm(prev => ({
        ...prev,
        areas: [...prev.areas, trimmed],
        customAreaInput: ''
      }));
    } else {
      setAlertForm(prev => ({ ...prev, customAreaInput: '' }));
    }
  };

  const handleSaveAlertPreferences = async (skipped = false) => {
    if (!user) {
      setShowAlertModal(false);
      return;
    }

    setSavingAlerts(true);
    try {
      const token = getToken();
      const finalAreas = [...alertForm.areas];
      if (alertForm.customAreaInput.trim() && !finalAreas.includes(alertForm.customAreaInput.trim())) {
        finalAreas.push(alertForm.customAreaInput.trim());
      }

      const res = await fetch('http://localhost:5000/api/users/alert-preferences', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          skipped,
          enabled: skipped ? false : alertForm.enabled,
          areas: finalAreas,
          propertyTypes: alertForm.propertyTypes,
          listingPurpose: alertForm.listingPurpose,
          feedbackNote: alertForm.feedbackNote
        })
      });

      const data = await res.json();
      if (res.ok) {
        if (skipped) {
          toast('Skipped property alerts for now. You can enable them anytime from the top bar!', { icon: '👍' });
        } else {
          // Immediately refresh notifications state from backend response (or fallback fetch)
          let updatedNotifications = Array.isArray(data.notifications) ? data.notifications : null;
          if (!updatedNotifications) {
            const notifRes = await fetch('http://localhost:5000/api/users/notifications', {
              headers: { Authorization: `Bearer ${token}` }
            });
            if (notifRes.ok) {
              updatedNotifications = await notifRes.json();
            }
          }

          if (Array.isArray(updatedNotifications)) {
            const sorted = [...updatedNotifications].sort(
              (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
            );
            setNotifications(sorted);
            const unread = sorted.filter(n => !n.isRead).length;
            setUnreadCount(unread);

            if (unread > 0) {
              toast.success(`Preferences saved! Found ${unread} matching property alert(s).`);
              setShowNotificationsDrawer(true);
            } else {
              toast.success('Email & Property Alert preferences saved!');
            }
          } else {
            toast.success('Email & Property Alert preferences saved!');
          }
        }
        setAlertForm(prev => ({ ...prev, areas: finalAreas, customAreaInput: '' }));
        setShowAlertModal(false);
      } else {
        toast.error(data.message || 'Could not save preferences');
      }
    } catch (err) {
      toast.error('Server error saving alert preferences');
    } finally {
      setSavingAlerts(false);
    }
  };

  const handleOpenNotifications = async () => {
    if (!user) {
      toast.error('Please log in to view property notifications');
      return;
    }
    setShowNotificationsDrawer(true);
    try {
      const token = getToken();
      // Always fetch latest notifications when opening drawer
      const notifRes = await fetch('http://localhost:5000/api/users/notifications', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (notifRes.ok) {
        const latestList = await notifRes.json();
        if (Array.isArray(latestList)) {
          setNotifications(latestList);
        }
      }

      if (unreadCount > 0) {
        await fetch('http://localhost:5000/api/users/notifications/read', {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` }
        });
        setUnreadCount(0);
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      }
    } catch {
      // silent
    }
  };

  const handleShortlistToggle = async (propertyId) => {
    if (!user) {
      toast.error('Please log in to shortlist properties');
      return;
    }
    
    const userId = user._id || user.id;
    const token = getToken();

    const isCurrentlyShortlisted = shortlistedIds.includes(propertyId);
    if (isCurrentlyShortlisted) {
      setShortlistedIds(prev => prev.filter(id => id !== propertyId));
    } else {
      setShortlistedIds(prev => [...prev, propertyId]);
    }

    try {
      const res = await fetch(`http://localhost:5000/api/users/${userId}/shortlist`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ propertyId })
      });
      
      if (res.ok) {
        const data = await res.json();
        toast.success(data.message || 'Shortlist updated!'); 
      } else {
        if (isCurrentlyShortlisted) {
          setShortlistedIds(prev => [...prev, propertyId]);
        } else {
          setShortlistedIds(prev => prev.filter(id => id !== propertyId));
        }
        toast.error('Failed to update shortlist');
      }
    } catch (error) {
      if (isCurrentlyShortlisted) {
        setShortlistedIds(prev => [...prev, propertyId]);
      } else {
        setShortlistedIds(prev => prev.filter(id => id !== propertyId));
      }
      toast.error('Network error. Could not connect to server.');
    }
  };

  const filteredProperties = properties.filter(property => {
    const inferredPurpose = getPropertyPurpose(property);
    const matchesPurpose = purposeFilter === 'All' || inferredPurpose === purposeFilter;

    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      (property.title || '').toLowerCase().includes(searchLower) ||
      (property.type || '').toLowerCase().includes(searchLower) ||
      (property.customArea || '').toLowerCase().includes(searchLower);
    
    const matchesType = propertyTypeFilter === 'All' || 
                        (property.type || '').toLowerCase().includes(propertyTypeFilter.toLowerCase());
    
    let matchesArea = true;
    if (areaCategoryFilter !== 'All') {
      const propArea = areas.find(a => a._id.toString() === (property.areaId?._id || property.areaId)?.toString());
      
      if (areaCategoryFilter === 'Other') {
        matchesArea = !propArea || ((propArea.category || '').toLowerCase() !== 'emerging' && (propArea.category || '').toLowerCase() !== 'upcoming');
      } else {
        matchesArea = propArea && (propArea.category || '').toLowerCase() === areaCategoryFilter.toLowerCase();
      }
    }

    let matchesSpecificArea = true;
    if (specificAreaFilter !== 'All') {
      const propAreaId = property.areaId?._id ? property.areaId._id.toString() : property.areaId?.toString();
      matchesSpecificArea = propAreaId === specificAreaFilter;
    }
    
    let matchesBhk = true;
    if (bhkFilter !== 'All') {
      if (!property.bedrooms) {
        matchesBhk = false; 
      } else if (bhkFilter === '5+') {
        matchesBhk = property.bedrooms >= 5;
      } else {
        matchesBhk = property.bedrooms.toString() === bhkFilter;
      }
    }

    let matchesBudget = true;
    if (budgetFilter !== 'All') {
      if (inferredPurpose === 'Rent') {
        matchesBudget = true; 
      } else {
        const priceVal = parsePriceToNumber(property.price);
        if (budgetFilter === 'Under 2 Cr') matchesBudget = priceVal < 20000000;
        if (budgetFilter === '2 Cr - 3 Cr') matchesBudget = priceVal >= 20000000 && priceVal <= 30000000;
        if (budgetFilter === '3 Cr - 4 Cr') matchesBudget = priceVal > 30000000 && priceVal <= 40000000;
        if (budgetFilter === '4 Cr and Above') matchesBudget = priceVal > 40000000;
      }
    }

    return matchesPurpose && matchesSearch && matchesType && matchesArea && matchesSpecificArea && matchesBhk && matchesBudget;
  });

  useEffect(() => {
    setVisibleCount(6);
  }, [purposeFilter, searchTerm, propertyTypeFilter, areaCategoryFilter, specificAreaFilter, bhkFilter, budgetFilter]);

  const displayedProperties = filteredProperties.slice(0, visibleCount);

  const handleLoadMore = () => {
    setVisibleCount(prevCount => prevCount + 6);
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'Sold': return 'bg-red-500 text-white';
      case 'Rented': return 'bg-purple-500 text-white';
      default: return 'bg-emerald-500 text-white'; 
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <Loader2 className="w-12 h-12 text-blue-600 animate-spin mb-4" />
        <h2 className="text-xl font-bold text-gray-700">Loading Real Estate Data...</h2>
        <p className="text-gray-500">Connecting to PropWise Database</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Top Header Card */}
        <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex-1">
            <div className="inline-flex items-center justify-center p-3 bg-blue-100 rounded-xl mb-3">
              <Building2 className="w-8 h-8 text-blue-700" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Verified Properties</h1>
            <p className="mt-1 text-gray-600 text-sm max-w-2xl">
              Browse and filter top-rated real estate across Delhi-NCR using PropWise AI filters. 
              Get instant email notifications when a new property is listed in your preferred area.
            </p>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 w-full md:w-auto">
            <div className="text-center sm:text-right border-r border-gray-200 pr-4 hidden xl:block">
              <span className="text-2xl font-black text-blue-700">{filteredProperties.length}</span>
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block">Found</span>
            </div>

            {/* Notification Feed Button */}
            <button
              type="button"
              onClick={handleOpenNotifications}
              className="relative inline-flex items-center px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm rounded-xl transition"
              title="View Property Match Notifications"
            >
              <Bell className="w-5 h-5 mr-1.5 text-blue-600" />
              <span>Alerts</span>
              {unreadCount > 0 && (
                <span className="ml-1.5 bg-red-500 text-white text-[11px] font-extrabold px-2 py-0.5 rounded-full">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Set Area / Property Email Alert Preferences Button */}
            <button
              type="button"
              onClick={openAlertModalWithCurrentSearch}
              className="inline-flex items-center px-4 py-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-sm rounded-xl transition"
            >
              <BellRing className="w-4 h-4 mr-2 text-emerald-600" />
              Get Area Alerts
            </button>

            <Link 
              to="/add-property" 
              className="inline-flex items-center px-5 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm rounded-xl shadow-md transition justify-center"
            >
              <PlusCircle className="w-5 h-5 mr-2" /> List Your Property
            </Link>
          </div>
        </div>

        {/* Inline Banner while searching/filtering */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 bg-emerald-500/20 border border-emerald-400/30 rounded-xl text-emerald-300 shrink-0">
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold">
                Looking for a specific corridor or property type in Delhi-NCR?
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Tell us which areas or property types you're searching for—we'll email you the moment a matching listing goes live.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openAlertModalWithCurrentSearch}
            className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs rounded-xl transition shrink-0 shadow"
          >
            Configure Email Alerts →
          </button>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          
          <div className="w-full lg:w-1/4 space-y-6">
            <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm sticky top-24">
              <div className="flex justify-between items-center mb-6 border-b pb-3">
                <h2 className="text-lg font-bold text-gray-900 flex items-center">
                  <Filter className="w-5 h-5 mr-2 text-blue-600" /> Smart Filters
                </h2>
                {urlAreaId && (
                  <a href="/properties" className="text-xs text-blue-600 hover:underline font-bold">
                    Clear Area Filter
                  </a>
                )}
              </div>

              <div className="mb-6">
                <div className="flex bg-gray-100 p-1.5 rounded-xl w-full">
                  {['All', 'Sale', 'Rent'].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setPurposeFilter(tab)}
                      className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${
                        purposeFilter === tab
                          ? 'bg-white text-blue-700 shadow-sm'
                          : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      {tab === 'Sale' ? 'Buy' : tab === 'Rent' ? 'Rent' : 'All'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Search</label>
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input 
                    type="text" 
                    placeholder="Search titles or areas..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center">
                  <Home className="w-3.5 h-3.5 mr-1 text-gray-400" /> Property Type
                </label>
                <select 
                  value={propertyTypeFilter} 
                  onChange={(e) => setPropertyTypeFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="All">All Properties</option>
                  <option value="Apartment">Apartment / Flat</option>
                  <option value="Villa">Villa / Independent House</option>
                  <option value="Plot">Residential Plot</option>
                  <option value="Commercial">Commercial / Office Space</option>
                </select>
              </div>

              <div className="mb-6">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center">
                   Area Category
                </label>
                <select 
                  value={areaCategoryFilter} 
                  onChange={(e) => {
                    setAreaCategoryFilter(e.target.value);
                    setSpecificAreaFilter('All'); 
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="All">All Categories</option>
                  <option value="Emerging">Emerging Areas</option>
                  <option value="Upcoming">Upcoming Areas</option>
                  <option value="Other">Other Areas</option>
                </select>
              </div>

              {(areaCategoryFilter === 'Emerging' || areaCategoryFilter === 'Upcoming') && (
                <div className="mb-6 bg-blue-50/50 p-3 rounded-xl border border-blue-100">
                  <label className="block text-xs font-bold text-blue-700 uppercase tracking-wider mb-2 flex items-center">
                    <MapPin className="w-3.5 h-3.5 mr-1 text-blue-500" /> Select Specific Area
                  </label>
                  <select 
                    value={specificAreaFilter} 
                    onChange={(e) => setSpecificAreaFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-blue-200 rounded-lg text-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
                  >
                    <option value="All">All {areaCategoryFilter} Areas</option>
                    {areas
                      .filter(area => (area.category || '').toLowerCase() === areaCategoryFilter.toLowerCase())
                      .map(area => (
                        <option key={area._id} value={area._id}>{area.name}</option>
                      ))
                    }
                  </select>
                </div>
              )}

              <div className="mb-6">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Budget Range (Sale Only)</label>
                <select 
                  value={budgetFilter} 
                  onChange={(e) => setBudgetFilter(e.target.value)}
                  disabled={purposeFilter === 'Rent'} 
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:opacity-50"
                >
                  <option value="All">Any Budget</option>
                  <option value="Under 2 Cr">Under ₹ 2 Cr</option>
                  <option value="2 Cr - 3 Cr">₹ 2 Cr - ₹ 3 Cr</option>
                  <option value="3 Cr - 4 Cr">₹ 3 Cr - ₹ 4 Cr</option>
                  <option value="4 Cr and Above">₹ 4 Cr and Above</option>
                </select>
              </div>

              <div className="mb-6">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Configuration</label>
                <select 
                  value={bhkFilter} 
                  onChange={(e) => setBhkFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="All">Any Configuration</option>
                  <option value="2">2 BHK</option>
                  <option value="3">3 BHK</option>
                  <option value="4">4 BHK</option>
                  <option value="5+">5 BHK+</option>
                </select>
              </div>

              <button 
                onClick={() => {
                  setPurposeFilter('All');
                  setSearchTerm('');
                  setPropertyTypeFilter('All');
                  setAreaCategoryFilter('All');
                  setSpecificAreaFilter('All');
                  setBhkFilter('All');
                  setBudgetFilter('All');
                }}
                className="w-full py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl text-sm transition"
              >
                Reset All Filters
              </button>
            </div>
          </div>

          <div className="w-full lg:w-3/4 space-y-8">
            {filteredProperties.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center shadow-sm space-y-4">
                <Search className="w-12 h-12 text-gray-300 mx-auto" />
                <h3 className="text-xl font-bold text-gray-700">No matching properties right now</h3>
                <p className="text-gray-500 text-sm max-w-md mx-auto">
                  Don't miss out! Set an email alert for this search and we'll notify you as soon as a property is listed in your target area.
                </p>
                <button
                  type="button"
                  onClick={openAlertModalWithCurrentSearch}
                  className="inline-flex items-center px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl shadow-sm transition"
                >
                  <BellRing className="w-4 h-4 mr-2" /> Notify Me When Added
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {displayedProperties.map((property) => {
                    const matchedArea = areas.find(a => a._id.toString() === (property.areaId?._id || property.areaId)?.toString());
                    const isUnavailable = property.status === 'Sold' || property.status === 'Rented';
                    const cardPurpose = getPropertyPurpose(property);
                    
                    const isShortlisted = shortlistedIds.includes(property._id);
                    
                    return (
                      <div key={property._id} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition">
                        
                        <div 
                          className={`h-48 p-6 flex flex-col justify-end relative transition-all bg-cover bg-center ${isUnavailable ? 'grayscale' : ''} ${!(property.images && property.images.length > 0) ? (cardPurpose === 'Rent' ? 'bg-gradient-to-br from-purple-900 to-slate-800' : 'bg-gradient-to-br from-blue-900 to-slate-800') : ''}`}
                          style={property.images && property.images.length > 0 ? { backgroundImage: `linear-gradient(to top, rgba(0,0,0,0.9), rgba(0,0,0,0.1)), url(${property.images[0]})` } : {}}
                        >
                          
                          <div className="absolute top-4 left-4 flex flex-col gap-2 z-10">
                            <div className={`px-3 py-1 rounded-md text-xs font-extrabold shadow-sm ${cardPurpose === 'Rent' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}`}>
                              For {cardPurpose}
                            </div>

                            {property.aiSuitability?.bestFor && !isUnavailable && (
                              <div className="bg-white/90 backdrop-blur-sm px-3 py-1.5 rounded-md text-xs font-extrabold text-blue-900 flex items-center shadow-sm">
                                <Sparkles className="w-3.5 h-3.5 mr-1 text-blue-600" />
                                {property.aiSuitability.bestFor}
                              </div>
                            )}
                          </div>

                          <button 
                            onClick={(e) => {
                              e.preventDefault();
                              handleShortlistToggle(property._id);
                            }}
                            className="absolute top-4 right-4 p-2 bg-white/80 hover:bg-red-50 backdrop-blur-sm rounded-full text-gray-500 hover:text-red-500 transition shadow-sm z-10"
                            title="Save to Shortlist"
                          >
                            <Heart className={`w-5 h-5 ${isShortlisted ? 'text-red-600 fill-red-600' : 'text-gray-400'}`} />
                          </button>
                          
                          <div className="text-3xl font-black text-white mt-10 z-10">
                            {cardPurpose === 'Rent' ? (
                              <span>
                                ₹{property.rentAmount ? Number(property.rentAmount).toLocaleString('en-IN') : 'N/A'}
                                <span className="text-sm font-medium text-white/80 ml-1 tracking-wide">/ mo</span>
                              </span>
                            ) : (
                              <span>
                                {property.price && property.price.toString().includes('₹') ? property.price : `₹${property.price || ' On Request'}`}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="p-6 flex-grow flex flex-col">
                          <div className="flex justify-between items-center mb-2">
                            <div className="flex items-center text-xs font-bold text-blue-600 uppercase tracking-wider">
                              {property.type}
                            </div>
                            <span className={`text-[10px] font-extrabold uppercase px-2 py-1 rounded-md shadow-sm tracking-wider ${getStatusColor(property.status || 'Active')}`}>
                              {property.status || 'Active'}
                            </span>
                          </div>

                          <h3 className={`text-lg font-bold mb-2 line-clamp-1 ${isUnavailable ? 'text-gray-500 line-through' : 'text-gray-900'}`}>
                            {property.title}
                          </h3>
                          
                          <div className="flex items-center text-gray-500 text-sm mb-4">
                            <MapPin className={`w-4 h-4 mr-1 ${isUnavailable ? 'text-gray-400' : 'text-blue-500'}`} /> 
                            {property.customArea || matchedArea?.name || 'Custom Location'}
                          </div>
                          
                          <div className="grid grid-cols-2 gap-y-2 text-sm text-gray-700 mb-6 flex-grow">
                            <div><strong>Config:</strong> {property.bedrooms ? `${property.bedrooms} Beds` : 'N/A'}</div>
                            <div><strong>Area:</strong> {property.areaSqFt} sq.ft</div>
                            <div><strong>Status:</strong> {property.furnishing}</div>
                          </div>

                          <Link 
                            to={`/property/${property._id}`} 
                            className={`w-full flex items-center justify-center py-2.5 font-semibold rounded-xl text-sm transition border ${cardPurpose === 'Rent' ? 'bg-purple-50 hover:bg-purple-600 hover:text-white text-purple-700 border-purple-100 hover:border-purple-600' : 'bg-gray-50 hover:bg-blue-600 hover:text-white text-blue-700 border-gray-100 hover:border-blue-600'}`}
                          >
                            View Full Details <ArrowRight className="w-4 h-4 ml-2" />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {visibleCount < filteredProperties.length && (
                  <div className="flex justify-center pt-4">
                    <button 
                      onClick={handleLoadMore}
                      className="flex items-center px-6 py-3 bg-white border border-gray-300 hover:border-blue-500 hover:text-blue-700 text-gray-700 font-bold rounded-xl shadow-sm transition"
                    >
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Load More Properties
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
          
        </div>
      </div>

      {/* ---> MODAL 1: PROPERTY SEARCH FEEDBACK & EMAIL ALERT PREFERENCES <--- */}
      {showAlertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 space-y-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-emerald-100 text-emerald-700 rounded-xl">
                  <BellRing className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-gray-900">
                    Property Search & Alert Preferences
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Which areas or property types would you like to receive instant email alerts for?
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAlertModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 1. Preferred Corridors / Areas */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                1. Select Preferred Areas / Corridors (Leave empty for All Delhi-NCR)
              </label>
              <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-1">
                {areas.map((area) => {
                  const selected = alertForm.areas.includes(area.name);
                  return (
                    <button
                      key={area._id}
                      type="button"
                      onClick={() => toggleAreaSelection(area.name)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition flex items-center gap-1.5 ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-slate-50 text-gray-700 border-gray-200 hover:border-emerald-400'
                      }`}
                    >
                      {selected && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {area.name}
                    </button>
                  );
                })}
              </div>

              {/* Add any custom locality (e.g., Dwarka, Sector 10, Gurugram) */}
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={alertForm.customAreaInput}
                  onChange={(e) => setAlertForm(prev => ({ ...prev, customAreaInput: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomAreaChip();
                    }
                  }}
                  placeholder="Or type a specific locality (e.g. Dwarka, Sector 62, Greater Noida)..."
                  className="flex-1 px-3.5 py-2 border border-gray-300 rounded-xl text-xs focus:ring-emerald-500 focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleAddCustomAreaChip}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition"
                >
                  + Add Area
                </button>
              </div>

              {alertForm.areas.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {alertForm.areas.map((areaName, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold"
                    >
                      {areaName}
                      <X
                        className="w-3 h-3 cursor-pointer hover:text-red-600"
                        onClick={() => toggleAreaSelection(areaName)}
                      />
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Preferred Property Types */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                2. Property Types You're Interested In
              </label>
              <div className="flex flex-wrap gap-2">
                {PROPERTY_TYPE_OPTIONS.map((type) => {
                  const selected = alertForm.propertyTypes.includes(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => toggleTypeSelection(type)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                        selected
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-slate-50 text-gray-700 border-gray-200 hover:border-blue-400'
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Purpose & Optional Search Feedback Note */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  3. Looking To
                </label>
                <select
                  value={alertForm.listingPurpose}
                  onChange={(e) => setAlertForm(prev => ({ ...prev, listingPurpose: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs font-semibold focus:ring-blue-500"
                >
                  <option value="All">Buy or Rent (All)</option>
                  <option value="Buy">Buy Property</option>
                  <option value="Rent">Rent Property</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  4. Specific Requirement / Feedback
                </label>
                <input
                  type="text"
                  value={alertForm.feedbackNote}
                  onChange={(e) => setAlertForm(prev => ({ ...prev, feedbackNote: e.target.value }))}
                  placeholder="e.g. 3 BHK under 2.5 Cr near metro..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Footer Actions: Skip for Now OR Save Preferences */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => handleSaveAlertPreferences(true)}
                disabled={savingAlerts}
                className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-xl transition"
              >
                Skip for Now
              </button>

              <button
                type="button"
                onClick={() => handleSaveAlertPreferences(false)}
                disabled={savingAlerts}
                className="w-full sm:w-auto px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {savingAlerts ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <BellRing className="w-4 h-4" />
                )}
                <span>Save & Receive Email Alerts</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---> MODAL 2: MATCHED PROPERTY NOTIFICATIONS DRAWER <--- */}
      {showNotificationsDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2.5">
                <Bell className="w-5 h-5 text-blue-600" />
                <h3 className="text-lg font-extrabold text-gray-900">Your Property Alerts</h3>
              </div>
              <button
                onClick={() => setShowNotificationsDrawer(false)}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-3">
              {notifications.length === 0 ? (
                <div className="text-center py-10 text-gray-400 text-sm">
                  No new property alerts yet. When a property matching your saved areas or types is added, it will appear here and in your email!
                </div>
              ) : (
                notifications.map((notif, idx) => {
                  const propId = notif.propertyId?._id || notif.propertyId;
                  return (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-gray-200 bg-slate-50 hover:bg-white transition space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-emerald-700 uppercase">
                          {notif.title}
                        </span>
                        <span className="text-[11px] text-gray-400">
                          {notif.createdAt ? new Date(notif.createdAt).toLocaleDateString() : ''}
                        </span>
                      </div>
                      <p className="text-xs text-gray-700 leading-relaxed">{notif.message}</p>
                      {propId && (
                        <Link
                          to={`/property/${propId}`}
                          onClick={() => setShowNotificationsDrawer(false)}
                          className="inline-flex items-center text-xs font-bold text-blue-600 hover:underline pt-1"
                        >
                          View Matched Property <ArrowRight className="w-3.5 h-3.5 ml-1" />
                        </Link>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => {
                  setShowNotificationsDrawer(false);
                  setShowAlertModal(true);
                }}
                className="text-xs font-bold text-emerald-700 hover:underline"
              >
                Edit Alert Preferences
              </button>
              <button
                type="button"
                onClick={() => setShowNotificationsDrawer(false)}
                className="px-4 py-2 bg-gray-900 text-white text-xs font-bold rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}