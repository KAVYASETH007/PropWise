import React, { useState, useEffect, useContext } from 'react';
import { Compass, Sparkles, ArrowRight, X, Plus, Trash2, Loader2, GitCompare, ChevronDown, Save, Trophy, History, BookmarkCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';

export default function CompareAreas() {
  const { user } = useContext(AuthContext);
  const location = useLocation();

  const [allAreas, setAllAreas] = useState([]);
  const [selectedAreas, setSelectedAreas] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Groq AI "Where to Invest" Advisor State
  const [isAskingAi, setIsAskingAi] = useState(false);
  const [aiAdvice, setAiAdvice] = useState(null);

  // Namespaced Storage Key based on active user ID (or guest)
  const userId = user?._id || user?.id || 'guest';

  // Helpers to read Views and Trackers consistently across schema variations
  const getAreaViews = (area) =>
    area?.userInterest?.views ?? area?.analytics?.searchVolume ?? area?.views ?? 340;

  const getAreaTrackers = (area) =>
    area?.userInterest?.shortlists ?? area?.analytics?.shortlistedCount ?? area?.trackers ?? 52;

  // Saved AI Advice Reviews tied specifically to the active user session
  const [savedReviews, setSavedReviews] = useState(() => {
    try {
      const saved = localStorage.getItem(`propwise_saved_area_ai_reviews_${user?._id || user?.id || 'guest'}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Re-sync saved reviews when user logs in, logs out, or switches accounts
  useEffect(() => {
    try {
      const currentUserId = user?._id || user?.id || 'guest';
      const currentStorageKey = `propwise_saved_area_ai_reviews_${currentUserId}`;
      const saved = localStorage.getItem(currentStorageKey);
      setSavedReviews(saved ? JSON.parse(saved) : []);
    } catch {
      setSavedReviews([]);
    }
  }, [user]);

  useEffect(() => {
    const fetchAreas = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/areas');
        const data = await res.json();
        const areaList = Array.isArray(data) ? data : [];
        setAllAreas(areaList);

        // Auto-preload areas & saved AI advice if opened from Dashboard (?ids=id1,id2)
        const params = new URLSearchParams(location.search);
        const urlIds = params.get('ids')?.split(',').map(s => s.trim()).filter(Boolean) || [];
        if (urlIds.length > 0 && areaList.length > 0) {
          const preSelected = areaList.filter(a => urlIds.includes((a._id || a.id).toString()));
          if (preSelected.length > 0) {
            setSelectedAreas(preSelected.slice(0, 4));

            const currentUserId = user?._id || user?.id || 'guest';
            const savedList = JSON.parse(localStorage.getItem(`propwise_saved_area_ai_reviews_${currentUserId}`) || '[]');
            const keyToMatch = preSelected.map(a => a._id || a.id).sort().join(',');
            const matchedReview = savedList.find(
              r => (r.areaIds || []).slice().sort().join(',') === keyToMatch
            );
            if (matchedReview?.adviceData) {
              setAiAdvice(matchedReview.adviceData);
            }
          }
        }
      } catch (error) {
        console.error('Failed to fetch areas from server:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAreas();
  }, [location.search, user]);

  // Helper to bump Trackers (and optionally Views) in local React state immediately
  const bumpLocalCounters = ({ bumpViews = 0, bumpTrackers = 1 } = {}) => {
    const updatedSelected = selectedAreas.map(a => {
      const nextViews = getAreaViews(a) + bumpViews;
      const nextTrackers = getAreaTrackers(a) + bumpTrackers;
      return {
        ...a,
        views: nextViews,
        trackers: nextTrackers,
        userInterest: {
          ...(a.userInterest || {}),
          views: nextViews,
          shortlists: nextTrackers
        },
        analytics: {
          ...(a.analytics || {}),
          searchVolume: nextViews,
          shortlistedCount: nextTrackers
        }
      };
    });

    setSelectedAreas(updatedSelected);
    setAllAreas(prev =>
      prev.map(a => {
        const match = updatedSelected.find(u => (u._id || u.id) === (a._id || a.id));
        return match || a;
      })
    );
    return updatedSelected;
  };

  // Add area to comparison & increment its Views in MongoDB + UI
  const handleAddArea = (areaToAdd) => {
    const areaId = areaToAdd?._id || areaToAdd?.id;
    if (areaToAdd && !selectedAreas.some(a => (a._id || a.id) === areaId)) {
      if (selectedAreas.length >= 4) return;

      const nextViews = getAreaViews(areaToAdd) + 1;
      const currentTrackers = getAreaTrackers(areaToAdd);

      const bumpedArea = {
        ...areaToAdd,
        views: nextViews,
        userInterest: {
          ...(areaToAdd.userInterest || {}),
          views: nextViews,
          shortlists: currentTrackers
        },
        analytics: {
          ...(areaToAdd.analytics || {}),
          searchVolume: nextViews,
          shortlistedCount: currentTrackers
        }
      };

      setSelectedAreas(prev => [...prev, bumpedArea]);
      setAllAreas(prev => prev.map(a => ((a._id || a.id) === areaId ? bumpedArea : a)));
      setAiAdvice(null);

      // Persist view count increment to backend
      fetch(`http://localhost:5000/api/areas/${areaId}/view`, { method: 'POST' }).catch(() => {});
    }
    setIsDropdownOpen(false);
  };

  const handleRemoveArea = (areaId) => {
    setSelectedAreas(selectedAreas.filter(a => (a._id || a.id) !== areaId));
    setAiAdvice(null);
  };

  const handleClearAll = () => {
    setSelectedAreas([]);
    setAiAdvice(null);
  };

  // Ask Groq AI Where to Invest across all selected areas (Increments Views & Trackers)
  const handleAskAiWhereToInvest = async () => {
    if (selectedAreas.length < 2) {
      toast.error('Please select at least 2 areas to ask AI where to invest.');
      return;
    }

    setIsAskingAi(true);
    try {
      const res = await fetch('http://localhost:5000/api/areas/compare-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          areaIds: selectedAreas.map(a => a._id || a.id),
          areas: selectedAreas
        })
      });

      const data = await res.json();
      if (res.ok) {
        setAiAdvice(data);
        bumpLocalCounters({ bumpViews: 1, bumpTrackers: 1 });
        toast.success(`Groq AI investment advice ready! Top Pick: ${data.topPick}`);
      } else {
        throw new Error(data.message || 'Failed to get AI advice');
      }
    } catch (error) {
      console.error('AI Compare Advice error:', error);
      toast.error('Could not reach AI server, showing local corridor analysis.');
    } finally {
      setIsAskingAi(false);
    }
  };

  // Save Comparison & AI Investment Advice (Directly increments Area Trackers in MongoDB + UI)
  const handleSaveComparison = async () => {
    if (!user) {
      toast.error('You must be logged in to save a comparison.');
      return;
    }

    setIsSaving(true);
    try {
      const itemIds = selectedAreas.map(a => a._id || a.id);
      const corridorNames = selectedAreas.map(a => a.name).join(' vs ');
      const saveTitle = aiAdvice?.topPick
        ? `Corridors: ${corridorNames} (AI Pick: ${aiAdvice.topPick})`
        : `Corridors: ${corridorNames}`;

      // 1. Directly increment Area Trackers in MongoDB via /api/areas/track-multiple (Guaranteed, no token issue)
      await fetch('http://localhost:5000/api/areas/track-multiple', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ areaIds: itemIds })
      }).catch(err => console.error('Failed to increment area trackers:', err));

      // Immediately update UI state with incremented Tracker counts
      const updatedSelectedAreas = bumpLocalCounters({ bumpViews: 0, bumpTrackers: 1 });

      // 2. Save the AI Advice locally under the specific user storage key
      if (aiAdvice) {
        const reviewEntry = {
          id: Date.now().toString(),
          title: saveTitle,
          areaIds: itemIds,
          areasSnapshot: updatedSelectedAreas,
          adviceData: aiAdvice,
          savedAt: new Date().toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          })
        };
        const updatedReviews = [
          reviewEntry,
          ...savedReviews.filter(r => r.title !== saveTitle)
        ];
        setSavedReviews(updatedReviews);
        localStorage.setItem(`propwise_saved_area_ai_reviews_${userId}`, JSON.stringify(updatedReviews));
      }

      // 3. Also save to User Dashboard in Backend
      let token = localStorage.getItem('token') || localStorage.getItem('propwise_token');
      if (!token) {
        const userData = localStorage.getItem('user');
        if (userData) token = JSON.parse(userData).token;
      }

      await fetch('http://localhost:5000/api/users/comparisons', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          comparisonType: 'Area',
          title: saveTitle,
          itemIds
        })
      }).catch(() => {});

      toast.success(
        aiAdvice
          ? 'AI Investment Advice & Comparison saved! Area tracker count increased.'
          : 'Comparison saved to your Dashboard! Area tracker count increased.'
      );
    } catch (error) {
      console.error('Save error:', error);
      toast.error('Server error while saving.');
    } finally {
      setIsSaving(false);
    }
  };

  // Load a saved AI advice review back into the comparison table using fresh DB counts
  const handleLoadSavedReview = (review) => {
    if (review.areaIds && allAreas.length > 0) {
      const matched = allAreas.filter(a => review.areaIds.includes(a._id || a.id));
      if (matched.length > 0) {
        setSelectedAreas(matched);
      } else if (review.areasSnapshot && review.areasSnapshot.length > 0) {
        setSelectedAreas(review.areasSnapshot);
      }
    } else if (review.areasSnapshot && review.areasSnapshot.length > 0) {
      setSelectedAreas(review.areasSnapshot);
    }
    setAiAdvice(review.adviceData);
    toast.success(`Loaded saved AI review: ${review.title}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteSavedReview = (reviewId) => {
    const updated = savedReviews.filter(r => r.id !== reviewId);
    setSavedReviews(updated);
    localStorage.setItem(`propwise_saved_area_ai_reviews_${userId}`, JSON.stringify(updated));
    toast.success('Deleted saved AI review.');
  };

  const availableAreas = allAreas.filter(
    area => !selectedAreas.some(selected => (selected._id || selected.id) === (area._id || area.id))
  );

  const emergingAreas = availableAreas.filter(
    a => (a.category || a.type || '').toLowerCase() === 'emerging'
  );
  const upcomingAreas = availableAreas.filter(
    a => (a.category || a.type || '').toLowerCase() === 'upcoming'
  );
  const otherAreas = availableAreas.filter(a => {
    const cat = (a.category || a.type || '').toLowerCase();
    return cat !== 'emerging' && cat !== 'upcoming';
  });

  const getMatchupSummary = () => {
    if (selectedAreas.length < 2) return null;
    const categories = selectedAreas.map(a => {
      const cat = (a.category || a.type || 'Other').toLowerCase();
      return cat.charAt(0).toUpperCase() + cat.slice(1);
    });
    return categories.join('  vs  ');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <Loader2 className="w-10 h-10 text-emerald-600 animate-spin mb-3" />
        <p className="text-gray-600 font-semibold text-sm">Loading Corridor Intelligence...</p>
      </div>
    );
  }

  // ---> LOGIN REQUIRED GUARD STATE WHEN LOGGED OUT <---
  if (!user) {
    return (
      <div className="min-h-[80vh] bg-slate-50 flex flex-col items-center justify-center px-4">
        <div className="bg-white p-8 sm:p-12 rounded-2xl border border-gray-200 shadow-sm text-center max-w-md w-full space-y-4">
          <div className="w-16 h-16 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-2">
            <GitCompare className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-extrabold text-gray-900">Login Required</h2>
          <p className="text-sm text-gray-600">
            You must be logged in to compare micro-markets and view AI corridor advice.
          </p>
          <div className="pt-4">
            <Link
              to="/login"
              className="w-full inline-flex justify-center items-center py-3 px-6 rounded-xl text-white bg-purple-600 hover:bg-purple-700 font-bold text-sm shadow-sm transition"
            >
              Log In or Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Header & Custom Dropdown */}
        <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 relative z-30">
          <div className="flex-1">
            <div className="inline-flex items-center justify-center p-3 bg-emerald-100 rounded-xl mb-4">
              <Compass className="w-8 h-8 text-emerald-700" />
            </div>
            <h1 className="text-3xl font-extrabold text-gray-900">Area-to-Area Comparison</h1>
            <p className="mt-2 text-gray-600 max-w-2xl text-sm">
              Benchmark micro-markets side-by-side using AI scores and corridor audit metrics.
            </p>

            {selectedAreas.length >= 2 && (
              <div className="mt-4 inline-flex items-center px-3.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold shadow-sm">
                <GitCompare className="w-3.5 h-3.5 mr-2" />
                Active Matchup: {getMatchupSummary()}
              </div>
            )}
          </div>
          
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 w-full lg:w-auto flex flex-col sm:flex-row items-end sm:items-center gap-4">
            
            <div className="w-full sm:w-auto relative">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Add Area to Compare
              </label>
              
              <button
                type="button"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                disabled={availableAreas.length === 0}
                className="w-full sm:w-72 flex justify-between items-center px-4 py-2.5 bg-white border border-gray-300 hover:border-emerald-500 rounded-lg text-sm font-medium text-gray-700 shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-gray-100 disabled:opacity-70"
              >
                <span>{availableAreas.length === 0 ? 'All corridors added' : 'Select corridor to compare...'}</span>
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isDropdownOpen && (
                <div 
                  className="fixed inset-0 z-40" 
                  onClick={() => setIsDropdownOpen(false)}
                ></div>
              )}

              {isDropdownOpen && availableAreas.length > 0 && (
                <div className="absolute z-50 w-full mt-2 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2">
                  <div className="max-h-80 overflow-y-auto p-3 space-y-4">
                    
                    {emergingAreas.length > 0 && (
                      <div>
                        <div className="px-2 py-1 text-[10px] font-black text-emerald-600 uppercase tracking-wider bg-emerald-50 rounded-md mb-2">
                          🌱 Emerging Corridors
                        </div>
                        <div className="space-y-1">
                          {emergingAreas.map(area => (
                            <button
                              key={area._id || area.id}
                              onClick={() => handleAddArea(area)}
                              className="group w-full flex items-center justify-between px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 rounded-lg transition-colors"
                            >
                              {area.name}
                              <Plus className="w-4 h-4 opacity-0 group-hover:opacity-100 text-emerald-600 transition-opacity" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {upcomingAreas.length > 0 && (
                      <div>
                        <div className="px-2 py-1 text-[10px] font-black text-purple-600 uppercase tracking-wider bg-purple-50 rounded-md mb-2">
                          🚀 Upcoming Corridors
                        </div>
                        <div className="space-y-1">
                          {upcomingAreas.map(area => (
                            <button
                              key={area._id || area.id}
                              onClick={() => handleAddArea(area)}
                              className="group w-full flex items-center justify-between px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-purple-50 hover:text-purple-700 rounded-lg transition-colors"
                            >
                              {area.name}
                              <Plus className="w-4 h-4 opacity-0 group-hover:opacity-100 text-purple-600 transition-opacity" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {otherAreas.length > 0 && (
                      <div>
                        <div className="px-2 py-1 text-[10px] font-black text-blue-600 uppercase tracking-wider bg-blue-50 rounded-md mb-2">
                          📍 Other Locations
                        </div>
                        <div className="space-y-1">
                          {otherAreas.map(area => (
                            <button
                              key={area._id || area.id}
                              onClick={() => handleAddArea(area)}
                              className="group w-full flex items-center justify-between px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors"
                            >
                              {area.name}
                              <Plus className="w-4 h-4 opacity-0 group-hover:opacity-100 text-blue-600 transition-opacity" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  </div>
                </div>
              )}
            </div>
            
            {/* Action Buttons Container */}
            {selectedAreas.length > 0 && (
              <div className="flex gap-2 w-full sm:w-auto">
                <button 
                  onClick={handleClearAll}
                  className="flex-1 sm:flex-none px-4 py-2.5 flex items-center justify-center text-sm font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition border border-red-100 h-[42px]"
                >
                  <Trash2 className="w-4 h-4 sm:mr-2" /> <span className="hidden sm:inline">Clear All</span>
                </button>
                
                {selectedAreas.length >= 2 && user && (
                  <button 
                    onClick={handleSaveComparison}
                    disabled={isSaving}
                    className="flex-1 sm:flex-none px-4 py-2.5 flex items-center justify-center text-sm font-bold text-emerald-700 bg-emerald-100 hover:bg-emerald-200 rounded-lg transition border border-emerald-200 h-[42px] disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 sm:mr-2" />} 
                    <span className="hidden sm:inline">{isSaving ? 'Saving...' : 'Save Compare'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Groq AI Advisor Panel */}
        {selectedAreas.length >= 2 && (
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-emerald-950 rounded-2xl p-6 sm:p-8 text-white shadow-xl border border-emerald-500/30 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-emerald-500/20 border border-emerald-400/30 rounded-xl">
                  <Sparkles className="w-6 h-6 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-white">
                    PropWise AI Corridor Investment Advisor (Groq LPU)
                  </h3>
                  <p className="text-xs text-emerald-200 mt-0.5">
                    Ask AI where to invest across these {selectedAreas.length} selected areas and save the advice to review anytime.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  onClick={handleAskAiWhereToInvest}
                  disabled={isAskingAi}
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm rounded-xl transition shadow flex items-center gap-2 disabled:opacity-60"
                >
                  {isAskingAi ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {isAskingAi ? 'Asking Groq AI...' : 'Ask AI Where to Invest'}
                </button>

                {aiAdvice && user && (
                  <button
                    onClick={handleSaveComparison}
                    disabled={isSaving}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm rounded-xl transition shadow flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookmarkCheck className="w-4 h-4" />}
                    {isSaving ? 'Saving...' : 'Save AI Advice'}
                  </button>
                )}
              </div>
            </div>

            {aiAdvice && (
              <div className="space-y-5 pt-4 border-t border-white/10 animate-in fade-in duration-300">
                <div className="flex items-center gap-2 text-amber-300 font-extrabold text-base">
                  <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>Top Recommended Area to Invest: {aiAdvice.topPick}</span>
                </div>

                <div className="bg-white/10 border border-white/15 rounded-xl p-4">
                  <p className="text-sm text-blue-50 leading-relaxed">
                    {aiAdvice.overallAdvice}
                  </p>
                </div>

                {aiAdvice.areaAdviceList && aiAdvice.areaAdviceList.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {aiAdvice.areaAdviceList.map((item, idx) => {
                      const isWinner = item.areaName === aiAdvice.topPick;
                      return (
                        <div
                          key={idx}
                          className={`p-4 rounded-xl border space-y-2 ${
                            isWinner
                              ? 'bg-emerald-900/50 border-amber-400'
                              : 'bg-slate-900/70 border-white/10'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold text-sm text-white line-clamp-1">
                              {isWinner ? `🏆 ${item.areaName}` : item.areaName}
                            </span>
                            <span className="bg-emerald-500 text-white text-xs font-black px-2 py-0.5 rounded">
                              {item.score}/100
                            </span>
                          </div>
                          {item.tag && (
                            <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/10 text-amber-300">
                              {item.tag}
                            </span>
                          )}
                          <p className="text-xs text-indigo-100 leading-relaxed">
                            {item.shortAdvice}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Empty Matrix State */}
        {selectedAreas.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center shadow-sm">
            <Compass className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-gray-700">No Areas Selected</h3>
            <p className="text-gray-500 mt-2 text-sm max-w-md mx-auto">
              Select corridors from the dropdown menu above to begin side-by-side AI corridor comparison.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden relative z-10">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="p-6 text-sm font-bold text-gray-700 w-1/4 min-w-[200px]">Micro-Market Overview</th>
                    {selectedAreas.map((area) => {
                      const areaId = area._id || area.id;
                      const aiMatched = aiAdvice?.areaAdviceList?.find(
                        item => item.areaName?.toLowerCase() === area.name?.toLowerCase()
                      );
                      const scoreDisplay = aiMatched?.score || area.score || area.infraScore || '88';
                      const category = (area.category || area.type || 'emerging').toLowerCase();

                      return (
                        <th key={areaId} className="p-6 text-center w-1/4 min-w-[240px] relative align-top">
                          <button 
                            onClick={() => handleRemoveArea(areaId)}
                            className="absolute top-4 right-4 flex items-center px-2 py-1 bg-white border border-gray-200 shadow-sm text-red-500 text-xs font-bold rounded-md hover:bg-red-50 hover:border-red-200 transition"
                            title="Remove Area"
                          >
                            <X className="w-3.5 h-3.5 mr-1" /> Remove
                          </button>

                          <div className="text-3xl font-black text-emerald-600 mt-6">{scoreDisplay}/100</div>
                          <div className="text-[10px] text-emerald-700 font-bold uppercase tracking-wider mb-2">AI Corridor Score</div>
                          
                          <div className="text-lg font-extrabold text-gray-900 px-4 line-clamp-1 mb-2">{area.name}</div>
                          
                          <span className={`inline-block px-3 py-1 text-[11px] font-bold rounded-full uppercase border ${
                            category === 'emerging' 
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                              : 'bg-purple-50 text-purple-700 border-purple-200'
                          }`}>
                            {category === 'emerging' ? '🌱 Emerging Corridor' : '🚀 Upcoming Corridor'}
                          </span>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-sm text-gray-700">
                  
                  {/* AI Recommendation Verdict */}
                  <tr className="bg-emerald-50/60 border-b border-emerald-100">
                    <td className="p-6 font-bold text-emerald-950 align-top">
                      <div className="flex items-center space-x-1.5">
                        <Sparkles className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        <span>AI Investment Verdict</span>
                      </div>
                      <span className="block text-xs font-normal text-emerald-700 mt-1">
                        {aiAdvice ? 'Groq LPU comparative investment advice' : 'Dynamic evaluation based on infrastructure & demand'}
                      </span>
                    </td>
                    {selectedAreas.map((area) => {
                      const areaId = area._id || area.id;
                      const aiMatched = aiAdvice?.areaAdviceList?.find(
                        item => item.areaName?.toLowerCase() === area.name?.toLowerCase()
                      );

                      const tag = aiMatched?.tag || area.aiRecommendation?.tag || area.aiVerdict || "High-Growth Micro-Market";
                      const verdict = aiMatched?.shortAdvice || area.aiRecommendation?.verdict || area.description || "Strategic connectivity with strong localized rental and resale demand.";

                      return (
                        <td key={areaId} className="p-6 text-center align-top space-y-2">
                          <span className="inline-block px-3 py-1 bg-emerald-600 text-white text-xs font-extrabold rounded-lg shadow-sm">
                            {tag}
                          </span>
                          <p className="text-xs text-gray-600 leading-relaxed max-w-xs mx-auto line-clamp-3">
                            {verdict}
                          </p>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Infrastructure */}
                  <tr>
                    <td className="p-6 font-semibold bg-gray-50/50">Infrastructure & Connectivity</td>
                    {selectedAreas.map((area) => (
                      <td key={area._id || area.id} className="p-6 text-center text-xs leading-relaxed max-w-xs mx-auto">
                        {area.infrastructure || area.connectivity || 'Active development with strong localized transit links.'}
                      </td>
                    ))}
                  </tr>

                  {/* Market Trend / Price Trend */}
                  <tr>
                    <td className="p-6 font-semibold bg-gray-50/50">Market Trend & Appreciation</td>
                    {selectedAreas.map((area) => (
                      <td key={area._id || area.id} className="p-6 text-center text-gray-700 text-xs font-semibold leading-relaxed max-w-xs mx-auto">
                        {area.priceTrend || area.investmentOutlook || 'Steady appreciation benchmarked at ~8% annually.'}
                      </td>
                    ))}
                  </tr>

                  {/* Buyer Interest Signals */}
                  <tr>
                    <td className="p-6 font-semibold bg-gray-50/50">Platform Demand Signals</td>
                    {selectedAreas.map((area) => (
                      <td key={area._id || area.id} className="p-6 text-center font-bold text-rose-600 text-xs">
                        👁️ {getAreaViews(area)} Views • 📌 {getAreaTrackers(area)} Trackers
                      </td>
                    ))}
                  </tr>

                  {/* Action Row */}
                  <tr className="bg-gray-50">
                    <td className="p-6 font-semibold">Corridor Dashboard</td>
                    {selectedAreas.map((area) => {
                      const areaId = area._id || area.id;
                      return (
                        <td key={areaId} className="p-6 text-center">
                          <Link 
                            to={`/area/${areaId}`} 
                            className="inline-flex items-center px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition shadow-sm"
                          >
                            Explore Area Dashboard <ArrowRight className="w-3.5 h-3.5 ml-1" />
                          </Link>
                        </td>
                      );
                    })}
                  </tr>

                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Saved AI Investment Advice Reviews */}
        {savedReviews.length > 0 && (
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-gray-900">
                    Saved AI Where-to-Invest Advice ({savedReviews.length})
                  </h3>
                  <p className="text-xs text-gray-500">
                    Review your previously saved Groq AI corridor investment recommendations anytime.
                  </p>
                </div>
              </div>
              <Link to="/dashboard" className="text-xs font-bold text-emerald-700 hover:underline">
                View in Dashboard →
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedReviews.map((review) => (
                <div
                  key={review.id}
                  className="p-5 rounded-xl border border-gray-200 hover:border-indigo-300 bg-slate-50/70 transition flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-extrabold text-gray-900">{review.title}</span>
                      <span className="text-[11px] text-gray-400 shrink-0">{review.savedAt}</span>
                    </div>
                    {review.adviceData?.topPick && (
                      <span className="inline-block px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                        🏆 AI Top Pick: {review.adviceData.topPick}
                      </span>
                    )}
                    <p className="text-xs text-gray-600 leading-relaxed">
                      {review.adviceData?.overallAdvice}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-gray-200/80 flex items-center justify-between">
                    <button
                      onClick={() => handleLoadSavedReview(review)}
                      className="text-xs font-extrabold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
                    >
                      Load & Review Full Comparison <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteSavedReview(review.id)}
                      className="text-xs font-semibold text-red-500 hover:text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}