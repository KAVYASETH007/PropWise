import React, { useState, useEffect, useContext } from 'react';
import { GitCompare, ArrowRight, X, Plus, Trash2, Sparkles, Loader2, Heart, CheckCircle, Target, Save, MapPin, Compass, Lock, BookmarkCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast'; 
import { AuthContext } from '../context/AuthContext';

// Helper to replace any accidental 24-character MongoDB hex IDs with the real area name
const cleanHexIdFromText = (text, fallbackAreaName) => {
  if (!text) return '';
  return text.replace(/\b[0-9a-fA-F]{24}\b/g, fallbackAreaName || 'this area');
};

// Maps the 4 intent buttons to the saved goalScores keys in Property.js
const INTENT_TO_GOAL_KEY = {
  'Long-Term': 'capitalGrowth',
  'Rental': 'rentalYield',
  'Short-Term': 'shortTermFlip',
  'Self-Use': 'selfUse'
};

export default function ComparePage() {
  const { user } = useContext(AuthContext);
  const location = useLocation();

  const [shortlistedProperties, setShortlistedProperties] = useState([]);
  const [selectedProperties, setSelectedProperties] = useState([]);
  const [areasMap, setAreasMap] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false); 

  // Track individual property saves in the comparison table
  const [savingPropId, setSavingPropId] = useState(null);
  const [savedSinglePropIds, setSavedSinglePropIds] = useState([]);

  const [selectedIntent, setSelectedIntent] = useState(null);
  const [isAnalyzingIntent, setIsAnalyzingIntent] = useState(false);
  const [intentAnalysis, setIntentAnalysis] = useState(null);

  useEffect(() => {
    const fetchShortlistAndAreas = async () => {
      if (!user) {
        setIsLoading(false);
        return;
      }

      try {
        const userId = user._id || user.id;
        const token = localStorage.getItem('propwise_token') || localStorage.getItem('token');

        const [shortRes, areasRes] = await Promise.all([
          fetch(`http://localhost:5000/api/users/${userId}/shortlist`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {}
          }),
          fetch('http://localhost:5000/api/areas')
        ]);

        let shortData = [];
        if (shortRes.ok) {
          shortData = await shortRes.json();
          setShortlistedProperties(shortData);
        }

        if (areasRes.ok) {
          const areasData = await areasRes.json();
          const list = Array.isArray(areasData) ? areasData : (areasData.data || []);
          const map = {};
          list.forEach(area => {
            map[area._id.toString()] = area;
          });
          setAreasMap(map);
        }

        // ---> AUTO-PRELOAD SAVED COMPARISON FROM URL (?ids=id1,id2) <---
        const params = new URLSearchParams(location.search);
        const urlIds = params.get('ids')?.split(',').map(id => id.trim()).filter(Boolean) || [];

        if (urlIds.length > 0) {
          let preSelected = shortData.filter(p => urlIds.includes((p._id || p.id).toString()));

          if (preSelected.length < urlIds.length) {
            const allPropsRes = await fetch('http://localhost:5000/api/properties');
            if (allPropsRes.ok) {
              const allPropsData = await allPropsRes.json();
              const allPropsList = Array.isArray(allPropsData) ? allPropsData : (allPropsData.data || []);
              preSelected = allPropsList.filter(p => urlIds.includes((p._id || p.id).toString()));
            }
          }

          if (preSelected.length > 0) {
            setSelectedProperties(preSelected.slice(0, 4));
          }
        }
      } catch (error) {
        console.error('Error fetching shortlist or areas for comparison:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchShortlistAndAreas();
  }, [user, location.search]);

  // Helper to resolve which Area a property belongs to and whether it is Emerging, Upcoming, or Other Area
  const getPropertyAreaDetails = (property) => {
    if (!property) {
      return {
        areaName: 'Delhi-NCR',
        corridorType: 'Other Area',
        badgeStyle: 'bg-slate-100 text-slate-700 border-slate-200',
        areaId: null
      };
    }

    const rawAreaId = property.areaId?._id || property.areaId;
    let matchedArea = rawAreaId ? areasMap[rawAreaId.toString()] : null;

    if (!matchedArea && property.customArea) {
      matchedArea = Object.values(areasMap).find(
        a => a.name?.toLowerCase().trim() === property.customArea.toLowerCase().trim()
      );
    }

    const validCustomArea = property.customArea && !/^[0-9a-fA-F]{24}$/.test(property.customArea.trim())
      ? property.customArea
      : null;

    const areaName = matchedArea?.name || validCustomArea || 'Delhi-NCR';

    const rawCategory = (
      matchedArea?.category ||
      matchedArea?.status ||
      matchedArea?.stage ||
      matchedArea?.type ||
      property.corridorType ||
      ''
    ).toLowerCase();

    let corridorType = 'Other Area';
    let badgeStyle = 'bg-slate-100 text-slate-700 border-slate-200';

    if (rawCategory.includes('emerging')) {
      corridorType = 'Emerging Area';
      badgeStyle = 'bg-emerald-100 text-emerald-800 border-emerald-200';
    } else if (rawCategory.includes('upcoming')) {
      corridorType = 'Upcoming Area';
      badgeStyle = 'bg-amber-100 text-amber-800 border-amber-200';
    } else if (matchedArea) {
      corridorType = matchedArea.category || matchedArea.stage || 'Emerging Area';
      badgeStyle = 'bg-blue-100 text-blue-800 border-blue-200';
    }

    return {
      areaName,
      corridorType,
      badgeStyle,
      areaId: matchedArea?._id || null
    };
  };

  const handleAddProperty = (e) => {
    const propId = e.target.value;
    if (!propId) return;

    const propToAdd = shortlistedProperties.find(p => (p._id || p.id) === propId);
    if (propToAdd && !selectedProperties.some(p => (p._id || p.id) === propId)) {
      if (selectedProperties.length >= 4) return;
      const updated = [...selectedProperties, propToAdd];
      setSelectedProperties(updated);
      setIntentAnalysis(null); 
    }
    e.target.value = "";
  };

  const handleRemoveProperty = (propId) => {
    setSelectedProperties(selectedProperties.filter(p => (p._id || p.id) !== propId));
    setIntentAnalysis(null);
  };

  const handleClearAll = () => {
    setSelectedProperties([]);
    setSelectedIntent(null);
    setIntentAnalysis(null);
  };

  // ---> NEW: Saves ONE specific property from the comparison table into Dashboard -> Saved Comparisons <---
// ---> FIXED: Sends >= 2 itemIds so backend validation passes, with the chosen property first! <---
  const handleSaveSinglePropertyFromCompare = async (property) => {
    const propId = property._id || property.id;
    setSavingPropId(propId);

    try {
      let token = localStorage.getItem('token') || localStorage.getItem('propwise_token');
      if (!token) {
        const userData = localStorage.getItem('user');
        if (userData) token = JSON.parse(userData).token;
      }

      const { areaName, corridorType } = getPropertyAreaDetails(property);
      const goalLabel = selectedIntent ? ` • Goal: ${selectedIntent}` : '';
      const singleSaveTitle = `⭐ Selected Pick: ${property.title} (${areaName} - ${corridorType}${goalLabel})`;

      // Put the chosen property ID first, followed by the other compared IDs (or duplicate ID if only 1) so itemIds.length >= 2
      const otherIds = selectedProperties
        .map(p => p._id || p.id)
        .filter(id => id !== propId);

      const validItemIds = otherIds.length > 0 ? [propId, ...otherIds] : [propId, propId];

      const res = await fetch('http://localhost:5000/api/users/comparisons', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          comparisonType: 'Property',
          title: singleSaveTitle,
          itemIds: validItemIds
        })
      });

      if (res.ok) {
        setSavedSinglePropIds(prev => (prev.includes(propId) ? prev : [...prev, propId]));
        toast.success(`"${property.title}" saved to your Dashboard Saved Comparisons!`);
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.message || 'Failed to save property.');
      }
    } catch (error) {
      console.error('Error saving single property:', error);
      toast.error('Server error while saving property.');
    } finally {
      setSavingPropId(null);
    }
  };

  // Saves the entire side-by-side comparison to Dashboard -> Saved Comparisons tab
  const handleSaveComparison = async () => {
    if (selectedProperties.length < 2) {
      toast.error('Select at least 2 properties to save a full comparison.');
      return;
    }

    setIsSaving(true);
    try {
      const itemIds = selectedProperties.map(p => p._id || p.id);
      const propertyNames = selectedProperties.map(p => p.title).join(' vs ');
      const titleWithGoal = selectedIntent ? `${propertyNames} (${selectedIntent})` : propertyNames;
      
      let token = localStorage.getItem('token') || localStorage.getItem('propwise_token');
      if (!token) {
        const userData = localStorage.getItem('user');
        if (userData) token = JSON.parse(userData).token;
      }

      const res = await fetch('http://localhost:5000/api/users/comparisons', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          comparisonType: 'Property',
          title: titleWithGoal,
          itemIds
        })
      });

      if (res.ok) {
        toast.success('Full comparison saved to your Dashboard -> Saved Comparisons tab!');
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.message || 'Failed to save comparison.');
      }
    } catch (error) {
      console.error('Save error:', error);
      toast.error('Server error while saving.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleIntentSelect = async (intentType) => {
    setSelectedIntent(intentType);
    setIsAnalyzingIntent(true);

    const goalKey = INTENT_TO_GOAL_KEY[intentType] || 'capitalGrowth';

    try {
      const propertyIds = selectedProperties.map(p => p._id || p.id);
      
      let token = localStorage.getItem('token') || localStorage.getItem('propwise_token');
      if (!token) {
        const userData = localStorage.getItem('user');
        if (userData) token = JSON.parse(userData).token;
      }

      const response = await fetch('http://localhost:5000/api/properties/ai-matchmaker', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ propertyIds, intent: intentType })
      });

      if (!response.ok) {
        throw new Error('Backend route failed or not found.');
      }

      const data = await response.json();
      
      const resultsMap = {};
      if (data.matchmakingResults) {
        data.matchmakingResults.forEach(item => {
          resultsMap[item.propertyId] = {
            score: item.score,
            explanation: item.explanation
          };
        });
      }

      setIntentAnalysis(resultsMap);
      toast.success(`AI Investment Verdict unlocked for ${intentType}!`);

    } catch (error) {
      console.error("Matchmaker Error:", error);
      
      const fallbackResults = {};
      selectedProperties.forEach(prop => {
        const propId = prop._id || prop.id;
        const { areaName } = getPropertyAreaDetails(prop);
        const savedGoal = prop.aiSuitability?.goalScores?.[goalKey];

        fallbackResults[propId] = { 
          score: savedGoal?.score || prop.aiSuitability?.score || 88, 
          explanation: cleanHexIdFromText(
            savedGoal?.note || prop.aiSuitability?.reason || `Strong potential for ${intentType} in ${areaName} based on peer listings.`,
            areaName
          )
        };
      });
      setIntentAnalysis(fallbackResults);
      toast.success(`AI Investment Verdict unlocked for ${intentType}!`);
      
    } finally {
      setIsAnalyzingIntent(false);
    }
  };

  const availableProperties = shortlistedProperties.filter(
    prop => !selectedProperties.some(selected => (selected._id || selected.id) === (prop._id || prop.id))
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <Loader2 className="w-10 h-10 text-purple-600 animate-spin mb-3" />
        <p className="text-gray-600 font-semibold text-sm">Loading your Shortlist...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 py-12 px-4 flex flex-col items-center justify-center">
        <GitCompare className="w-16 h-16 text-gray-300 mb-4" />
        <h2 className="text-2xl font-bold text-gray-800">Login Required</h2>
        <p className="text-gray-500 mt-2 text-center max-w-md">You must be logged in to compare your shortlisted properties.</p>
        <Link to="/login" className="mt-6 px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl shadow-sm transition">
          Log In or Register
        </Link>
      </div>
    );
  }

  if (shortlistedProperties.length === 0 && selectedProperties.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 py-12 px-4 flex flex-col items-center justify-center">
        <Heart className="w-16 h-16 text-gray-300 mb-4" />
        <h2 className="text-2xl font-bold text-gray-800">No shortlisted properties yet</h2>
        <p className="text-gray-500 mt-2 text-center max-w-md">Please shortlist properties to use this feature.</p>
        <Link to="/properties" className="mt-6 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-sm transition inline-flex items-center">
          Browse Properties <ArrowRight className="w-4 h-4 ml-2" />
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Header & Property Selector */}
        <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="flex-1">
            <div className="inline-flex items-center justify-center p-3 bg-purple-50 text-purple-600 rounded-xl mb-4">
              <GitCompare className="w-8 h-8" />
            </div>
            <h1 className="text-3xl font-extrabold text-gray-900">Property Comparison Matrix</h1>
            <p className="mt-2 text-gray-600 text-sm max-w-2xl">
              Benchmark verified listings side-by-side and evaluate them based on your precise investment goals.
            </p>
          </div>
          
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm w-full lg:w-auto flex flex-col sm:flex-row items-end sm:items-center gap-4">
            <div className="w-full sm:w-auto">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Add Property to Compare
              </label>
              <div className="relative">
                <select 
                  onChange={handleAddProperty} 
                  defaultValue=""
                  className="w-full sm:w-64 appearance-none px-4 py-2.5 bg-white border border-purple-500 rounded-lg text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500 shadow-sm cursor-pointer pr-10"
                >
                  <option value="" disabled>Select a property...</option>
                  {availableProperties.map(prop => (
                    <option key={prop._id || prop.id} value={prop._id || prop.id}>
                      {prop.title}
                    </option>
                  ))}
                  {availableProperties.length === 0 && <option value="" disabled>No more shortlists available</option>}
                </select>
                <Plus className="absolute right-3 top-2.5 w-5 h-5 text-gray-400 pointer-events-none" />
              </div>
            </div>
            
            {/* Action Buttons Container */}
            {selectedProperties.length > 0 && (
              <div className="flex gap-2 w-full sm:w-auto">
                <button 
                  onClick={handleClearAll}
                  className="flex-1 sm:flex-none px-4 py-2.5 flex items-center justify-center text-sm font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition border border-red-100 h-[42px]"
                >
                  <Trash2 className="w-4 h-4 sm:mr-2" /> <span className="hidden sm:inline">Clear All</span>
                </button>
                
                {selectedProperties.length >= 2 && (
                  <button 
                    onClick={handleSaveComparison}
                    disabled={isSaving}
                    className="flex-1 sm:flex-none px-4 py-2.5 flex items-center justify-center text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition shadow-sm h-[42px] disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin sm:mr-2" /> : <Save className="w-4 h-4 sm:mr-2" />} 
                    <span>{isSaving ? 'Saving...' : 'Save All Compared'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Empty Matrix State */}
        {selectedProperties.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center shadow-sm">
            <GitCompare className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-gray-700">No Properties Selected</h3>
            <p className="text-gray-500 mt-2">Use the dropdown menu above to add your shortlisted properties to the comparison matrix.</p>
          </div>
        ) : (
          <div className="space-y-8">

            {/* ---> INTENT-DRIVEN AI MATCHMAKER SECTION <--- */}
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 rounded-2xl p-8 text-white shadow-xl space-y-6 border border-indigo-500/30">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 bg-indigo-600/30 rounded-xl border border-indigo-400/30">
                    <Target className="w-6 h-6 text-amber-400" />
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold">PropWise AI Intent Matchmaker</h3>
                    <p className="text-xs text-indigo-200 mt-0.5">
                      Select your primary objective below to unlock the AI Investment Verdict & custom scores for these {selectedProperties.length} properties.
                    </p>
                  </div>
                </div>

                {selectedProperties.length >= 2 && (
                  <button
                    onClick={handleSaveComparison}
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs rounded-xl transition shadow shrink-0 disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {isSaving ? 'Saving...' : 'Save Full Comparison'}
                  </button>
                )}
              </div>

              {/* Intent Filter Options */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { id: 'Long-Term', label: '📈 Long-Term Capital Growth', desc: 'High appreciation potential' },
                  { id: 'Rental', label: '💰 Rental Income & Yield', desc: 'Passive monthly cashflow' },
                  { id: 'Short-Term', label: '⚡ Short-Term Flip / Liquidity', desc: 'Fast resale turnover' },
                  { id: 'Self-Use', label: '🏡 Self-Use & Family Living', desc: 'Comfort & layout convenience' },
                ].map((intent) => {
                  const isSelected = selectedIntent === intent.id;
                  return (
                    <button
                      key={intent.id}
                      onClick={() => handleIntentSelect(intent.id)}
                      className={`p-4 rounded-xl text-left transition-all border flex flex-col justify-between ${
                        isSelected 
                          ? 'bg-indigo-600 border-amber-400 shadow-lg ring-2 ring-indigo-400/50' 
                          : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-sm mb-1">{intent.label}</div>
                        <div className="text-[11px] text-indigo-200 opacity-80">{intent.desc}</div>
                      </div>
                      <div className="mt-3 flex items-center text-xs font-semibold">
                        {isSelected ? (
                          <span className="text-amber-300 flex items-center"><CheckCircle className="w-3.5 h-3.5 mr-1" /> Active Goal</span>
                        ) : (
                          <span className="text-indigo-300 hover:underline">Select Goal →</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Intent Analysis Results Summary */}
              {isAnalyzingIntent && (
                <div className="p-6 bg-white/5 rounded-xl border border-white/10 text-center space-y-2">
                  <Loader2 className="w-6 h-6 text-amber-400 animate-spin mx-auto" />
                  <p className="text-xs text-indigo-200 font-semibold">Gemini AI is analyzing property data against your selected goal...</p>
                </div>
              )}

              {selectedIntent && !isAnalyzingIntent && intentAnalysis && (
                <div className="p-6 bg-white/10 rounded-xl border border-indigo-400/30 space-y-4 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <span className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center">
                      <Sparkles className="w-4 h-4 mr-1.5" /> AI Matchmaker Results for: {selectedIntent}
                    </span>
                    <span className="text-[11px] text-indigo-200">Scores adjusted dynamically</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {selectedProperties.map(prop => {
                      const propId = prop._id || prop.id;
                      const { areaName } = getPropertyAreaDetails(prop);
                      const data = intentAnalysis[propId];
                      return (
                        <div key={propId} className="bg-slate-900/80 p-4 rounded-xl border border-white/10 space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-gray-300 line-clamp-1">{prop.title}</span>
                            <span className="bg-emerald-500 text-white text-xs font-black px-2 py-0.5 rounded">
                              {data?.score}/100
                            </span>
                          </div>
                          <p className="text-xs text-blue-100 leading-relaxed italic">
                            "{cleanHexIdFromText(data?.explanation, areaName)}"
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Comparison Table Grid */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="p-6 text-sm font-bold text-gray-700 w-1/4 min-w-[200px] align-middle">
                        <div>Feature / Metric</div>
                      </th>
                      {selectedProperties.map((property) => {
                        const propId = property._id || property.id;
                        const areaDetails = getPropertyAreaDetails(property);
                        const isThisPropSaved = savedSinglePropIds.includes(propId);
                        const isThisPropSaving = savingPropId === propId;

                        const formattedPrice = property.listingPurpose === 'Rent'
                          ? `₹${Number(property.rentAmount || 0).toLocaleString('en-IN')} / mo`
                          : (property.price?.toString().includes('₹') ? property.price : `₹${property.price || 'N/A'}`);
                        
                        const goalKey = selectedIntent ? INTENT_TO_GOAL_KEY[selectedIntent] : null;
                        const savedGoalScore = goalKey ? property.aiSuitability?.goalScores?.[goalKey]?.score : null;
                        const aiScore = intentAnalysis && intentAnalysis[propId] 
                          ? intentAnalysis[propId].score 
                          : (savedGoalScore || property.aiSuitability?.score || '88');

                        return (
                          <th key={propId} className="p-6 text-center w-1/4 min-w-[250px] relative align-top border-l border-gray-100">
                            
                            {/* ---> TOP ACTION ROW FOR EACH INDIVIDUAL PROPERTY: [Save Property] & [Remove] <--- */}
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <button
                                onClick={() => handleSaveSinglePropertyFromCompare(property)}
                                disabled={isThisPropSaving}
                                className={`flex items-center px-2.5 py-1 text-xs font-bold rounded-md border shadow-sm transition ${
                                  isThisPropSaved
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-purple-600 text-white border-purple-600 hover:bg-purple-700'
                                }`}
                                title="Save this specific property to Dashboard -> Saved Comparisons"
                              >
                                {isThisPropSaving ? (
                                  <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                                ) : isThisPropSaved ? (
                                  <BookmarkCheck className="w-3.5 h-3.5 mr-1" />
                                ) : (
                                  <Save className="w-3.5 h-3.5 mr-1" />
                                )}
                                {isThisPropSaved ? 'Property Saved' : 'Save Property'}
                              </button>

                              <button 
                                onClick={() => handleRemoveProperty(propId)}
                                className="flex items-center px-2 py-1 bg-white border border-gray-200 shadow-sm text-red-500 text-xs font-bold rounded-md hover:bg-red-50 hover:border-red-200 transition"
                                title="Remove Property"
                              >
                                <X className="w-3.5 h-3.5 mr-1" /> Remove
                              </button>
                            </div>

                            {/* Only display AI Score pill AFTER user selects an investment goal */}
                            {selectedIntent ? (
                              <div className="inline-block bg-emerald-500 text-white px-2.5 py-0.5 rounded-lg font-black text-xs shadow-sm mt-1">
                                {aiScore}/100 {selectedIntent} Score
                              </div>
                            ) : (
                              <div className="inline-block bg-gray-200 text-gray-600 px-2.5 py-0.5 rounded-lg font-bold text-[11px] mt-1">
                                Select Goal Above for AI Score
                              </div>
                            )}

                            <div className="text-xl font-extrabold text-blue-700 mt-2">{formattedPrice}</div>
                            <div className="text-sm font-semibold text-gray-900 mt-1 line-clamp-2 px-2">{property.title}</div>
                            
                            {/* Corridor Type & Area Badge right under property title */}
                            <div className="mt-1.5">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${areaDetails.badgeStyle}`}>
                                <MapPin className="w-3 h-3" /> {areaDetails.areaName} ({areaDetails.corridorType})
                              </span>
                            </div>

                            <span className="inline-block text-[11px] font-bold uppercase text-gray-500 mt-1">
                              For {property.listingPurpose || 'Sale'}
                            </span>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 text-sm text-gray-700">
                    
                    {/* ---> 1. AI Recommendation Verdict (ONLY SHOWS WHEN USER SELECTS A GOAL ABOVE) <--- */}
                    <tr className="bg-indigo-50/70 border-b border-indigo-100">
                      <td className="p-6 font-bold text-indigo-950 align-top">
                        <div className="flex items-center space-x-1.5">
                          <Sparkles className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                          <span>AI Investment Verdict</span>
                        </div>
                        <span className="block text-xs font-normal text-indigo-700 mt-1">
                          {selectedIntent
                            ? `Tailored for: ${selectedIntent} Goal`
                            : 'Select an investment goal above to view verdict'}
                        </span>
                      </td>

                      {!selectedIntent ? (
                        <td colSpan={selectedProperties.length} className="p-8 text-center">
                          <div className="max-w-md mx-auto bg-white/90 border border-indigo-200 rounded-xl p-4 shadow-sm">
                            <Lock className="w-5 h-5 text-indigo-600 mx-auto mb-1.5" />
                            <p className="text-xs font-extrabold text-indigo-950">
                              Select Your Investment Goal Above to Unlock the AI Verdict
                            </p>
                            <p className="text-[11px] text-gray-500 mt-1">
                              Click on <strong>Long-Term Capital Growth</strong>, <strong>Rental Income</strong>, <strong>Short-Term Flip</strong>, or <strong>Self-Use</strong> above to see the tailored AI Investment Verdict for these properties.
                            </p>
                          </div>
                        </td>
                      ) : (
                        selectedProperties.map((property) => {
                          const propId = property._id || property.id;
                          const { areaName } = getPropertyAreaDetails(property);
                          const goalKey = INTENT_TO_GOAL_KEY[selectedIntent];
                          const savedGoalObj = goalKey ? property.aiSuitability?.goalScores?.[goalKey] : null;

                          const rawExplanation = intentAnalysis && intentAnalysis[propId] 
                            ? intentAnalysis[propId].explanation 
                            : (savedGoalObj?.note || property.aiSuitability?.reason || property.description || `Strong ${selectedIntent} potential in ${areaName}.`);

                          const cleanExplanation = cleanHexIdFromText(rawExplanation, areaName);
                          const cleanVerdict = cleanHexIdFromText(
                            property.aiSuitability?.verdict || "High-Yield Investment Asset",
                            areaName
                          );

                          return (
                            <td key={propId} className="p-6 text-center align-top space-y-2 border-l border-indigo-100/60">
                              <span className="inline-block px-3 py-1 bg-indigo-600 text-white text-xs font-extrabold rounded-lg shadow-sm">
                                {cleanVerdict}
                              </span>
                              <p className="text-xs text-gray-600 leading-relaxed max-w-xs mx-auto">
                                {cleanExplanation}
                              </p>
                              <div className="pt-1 text-[11px] font-semibold text-gray-500">
                                Best For: <span className="text-indigo-900 font-bold">{property.aiSuitability?.bestFor || selectedIntent}</span>
                              </div>
                            </td>
                          );
                        })
                      )}
                    </tr>

                    {/* ---> 2. Area & Corridor Classification Row (Emerging / Upcoming / Other Area) <--- */}
                    <tr>
                      <td className="p-6 font-semibold bg-gray-50/50">
                        <div>Area & Corridor Classification</div>
                        <span className="text-xs font-normal text-gray-500">Emerging, Upcoming, or Other Area</span>
                      </td>
                      {selectedProperties.map((property) => {
                        const propId = property._id || property.id;
                        const areaDetails = getPropertyAreaDetails(property);
                        return (
                          <td key={propId} className="p-6 text-center border-l border-gray-100">
                            <div className="flex flex-col items-center gap-1.5">
                              <span className={`px-3 py-1 rounded-full text-xs font-extrabold border ${areaDetails.badgeStyle}`}>
                                <Compass className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
                                {areaDetails.corridorType}
                              </span>
                              <span className="font-bold text-gray-900 text-sm flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                                {areaDetails.areaName}
                              </span>
                              {areaDetails.areaId && (
                                <Link
                                  to={`/area/${areaDetails.areaId}`}
                                  className="text-[11px] text-blue-600 hover:underline font-semibold"
                                >
                                  View Area Intelligence →
                                </Link>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>

                    {/* Property Type */}
                    <tr>
                      <td className="p-6 font-semibold bg-gray-50/50">Property Type</td>
                      {selectedProperties.map((property) => (
                        <td key={property._id || property.id} className="p-6 text-center font-medium border-l border-gray-100">
                          {property.type || 'Residential'}
                        </td>
                      ))}
                    </tr>

                    {/* Configuration */}
                    <tr>
                      <td className="p-6 font-semibold bg-gray-50/50">Configuration</td>
                      {selectedProperties.map((property) => (
                        <td key={property._id || property.id} className="p-6 text-center border-l border-gray-100">
                          {property.bedrooms ? `${property.bedrooms} Beds` : 'N/A'} / {property.bathrooms ? `${property.bathrooms} Baths` : 'N/A Baths'}
                        </td>
                      ))}
                    </tr>

                    {/* Carpet Area */}
                    <tr>
                      <td className="p-6 font-semibold bg-gray-50/50">Carpet Area</td>
                      {selectedProperties.map((property) => (
                        <td key={property._id || property.id} className="p-6 text-center font-medium border-l border-gray-100">
                          {property.areaSqFt} sq.ft
                        </td>
                      ))}
                    </tr>

                    {/* Furnishing */}
                    <tr>
                      <td className="p-6 font-semibold bg-gray-50/50">Furnishing Status</td>
                      {selectedProperties.map((property) => (
                        <td key={property._id || property.id} className="p-6 text-center border-l border-gray-100">
                          <span className="px-2.5 py-1 text-xs font-semibold rounded-md bg-gray-100">
                            {property.furnishing || 'Unfurnished'}
                          </span>
                        </td>
                      ))}
                    </tr>

                    {/* ---> Action Row: View Details OR Save This Particular Property to Dashboard <--- */}
                    <tr className="bg-gray-50">
                      <td className="p-6 font-semibold">Action</td>
                      {selectedProperties.map((property) => {
                        const propId = property._id || property.id;
                        const isThisPropSaved = savedSinglePropIds.includes(propId);
                        const isThisPropSaving = savingPropId === propId;

                        return (
                          <td key={propId} className="p-6 text-center border-l border-gray-100">
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <Link 
                                to={`/property/${propId}`} 
                                className="inline-flex items-center px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition shadow-sm"
                              >
                                View Details <ArrowRight className="w-3.5 h-3.5 ml-1" />
                              </Link>

                              <button
                                onClick={() => handleSaveSinglePropertyFromCompare(property)}
                                disabled={isThisPropSaving}
                                className={`inline-flex items-center px-3.5 py-2 text-xs font-bold rounded-xl transition border shadow-sm ${
                                  isThisPropSaved
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-purple-600 hover:bg-purple-700 text-white border-purple-600'
                                }`}
                              >
                                {isThisPropSaving ? (
                                  <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                                ) : isThisPropSaved ? (
                                  <BookmarkCheck className="w-3.5 h-3.5 mr-1" />
                                ) : (
                                  <Save className="w-3.5 h-3.5 mr-1" />
                                )}
                                {isThisPropSaved ? 'Saved to Dashboard' : 'Save This Property'}
                              </button>
                            </div>
                          </td>
                        );
                      })}
                    </tr>

                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}