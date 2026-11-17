import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Activity, MapPin, Users, Sparkles, AlertTriangle, Loader2, RefreshCw } from 'lucide-react';

export default function AreaCard({ area }) {
  const areaId = area._id || area.id;

  // Helpers to read Views and Trackers across schema variations
  const extractViews = (a) =>
    a?.userInterest?.views ?? a?.analytics?.searchVolume ?? a?.views ?? 0;

  const extractTrackers = (a) =>
    a?.userInterest?.shortlists ?? a?.analytics?.shortlistedCount ?? a?.trackers ?? 0;

  // Local state initialized with the area's database values so updates reflect immediately
  const [score, setScore] = useState(area.score ?? 85);
  const [verdict, setVerdict] = useState(
    area.aiRecommendation?.verdict || 'High growth potential driven by upcoming infrastructure.'
  );
  const [tag, setTag] = useState(area.aiRecommendation?.tag || '');
  const [risk, setRisk] = useState(area.aiRecommendation?.riskLevel || 'Moderate');
  const [views, setViews] = useState(() => extractViews(area));
  const [trackers, setTrackers] = useState(() => extractTrackers(area));
  const [isAskingAi, setIsAskingAi] = useState(false);

  // Sync local state whenever parent re-fetches updated area data from MongoDB
  useEffect(() => {
    setScore(area.score ?? 85);
    setVerdict(
      area.aiRecommendation?.verdict || 'High growth potential driven by upcoming infrastructure.'
    );
    setTag(area.aiRecommendation?.tag || '');
    setRisk(area.aiRecommendation?.riskLevel || 'Moderate');
    setViews(extractViews(area));
    setTrackers(extractTrackers(area));
  }, [area]);

  // Handler to notify the backend to increment views without blocking navigation
  const handleCardClick = () => {
    setViews((prev) => prev + 1);
    fetch(`http://localhost:5000/api/areas/${areaId}/view`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      keepalive: true,
    }).catch((error) => {
      console.error('Failed to increment area view count:', error);
    });
  };

  // Handler to ask Groq LPU for a fresh AI Verdict and save it in MongoDB
  const handleAskGroqVerdict = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsAskingAi(true);

    try {
      const res = await fetch(`http://localhost:5000/api/areas/${areaId}/ask-ai`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await res.json();
      if (res.ok) {
        if (data.score) setScore(data.score);
        if (data.aiRecommendation?.verdict) setVerdict(data.aiRecommendation.verdict);
        if (data.aiRecommendation?.tag) setTag(data.aiRecommendation.tag);
        if (data.aiRecommendation?.riskLevel) setRisk(data.aiRecommendation.riskLevel);
        if (data.area) {
          setViews(extractViews(data.area));
          setTrackers(extractTrackers(data.area));
        } else {
          setViews((prev) => prev + 1);
        }
        toast.success(`Groq AI Verdict updated for ${area.name}!`);
      } else {
        throw new Error(data.message || 'Failed to generate verdict');
      }
    } catch (error) {
      console.error('Error asking Groq AI:', error);
      toast.error('Could not generate AI verdict right now.');
    } finally {
      setIsAskingAi(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-lg transition overflow-hidden flex flex-col h-full group">
      <div className="p-6 flex-grow relative">
        {/* Top Header Section */}
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="text-xl font-bold text-gray-900 flex items-center line-clamp-1">
              <MapPin className="w-5 h-5 mr-1 text-emerald-600 shrink-0" />
              {area.name}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className={`inline-block px-2.5 py-1 text-[10px] font-black rounded-md uppercase tracking-wider ${
                (area.category || '').toLowerCase() === 'emerging' 
                  ? 'bg-emerald-100 text-emerald-800' 
                  : 'bg-purple-100 text-purple-800'
              }`}>
                {area.category || 'Monitored'} Area
              </span>

              {tag && (
                <span className="inline-block px-2 py-0.5 text-[10px] font-bold rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                  {tag}
                </span>
              )}
            </div>
          </div>

          <div className="bg-slate-900 text-white px-3 py-2 rounded-xl text-center shadow-sm shrink-0">
            <div className="text-xl font-black flex items-center justify-center">
              <Sparkles className="w-4 h-4 mr-1 text-amber-400" /> {score}
            </div>
            <div className="text-[9px] text-slate-300 font-bold uppercase tracking-widest mt-0.5">AI Score</div>
          </div>
        </div>

        {/* AI Intel Body Section */}
        <div className="space-y-4 mt-6">
          <div className="bg-emerald-50/50 p-3.5 rounded-xl border border-emerald-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider flex items-center">
                <Sparkles className="w-3 h-3 mr-1 text-emerald-600" />
                PropWise AI Verdict (Groq)
              </div>

              <button
                type="button"
                onClick={handleAskGroqVerdict}
                disabled={isAskingAi}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-extrabold bg-slate-900 hover:bg-indigo-900 text-white shadow-sm transition disabled:opacity-60 cursor-pointer"
              >
                {isAskingAi ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
                    <span>Asking AI...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3 h-3 text-amber-400" />
                    <span>Ask AI Verdict</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-xs text-gray-700 font-semibold italic leading-relaxed">
              "{verdict}"
            </p>
          </div>

          <div className="text-sm text-gray-600 grid grid-cols-2 gap-2">
            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
              <span className="block text-[10px] font-bold text-gray-400 uppercase">City</span>
              <span className="font-semibold text-gray-800">{area.city || 'Delhi-NCR'}</span>
            </div>
            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
              <span className="block text-[10px] font-bold text-gray-400 uppercase">Risk Profile</span>
              <span className="font-semibold text-gray-800 flex items-center">
                <AlertTriangle className={`w-3 h-3 mr-1 ${
                  risk.toLowerCase().includes('high')
                    ? 'text-red-500'
                    : risk.toLowerCase().includes('low')
                    ? 'text-emerald-500'
                    : 'text-amber-500'
                }`} />
                {risk}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer / Action Section */}
      <div className="bg-gray-50 border-t border-gray-100 p-4 mt-auto">
        <div className="flex justify-between items-center mb-4 text-xs font-bold text-gray-500">
          <div className="flex items-center">
            <Activity className="w-4 h-4 mr-1.5 text-rose-500" />
            {views} Views
          </div>
          <div className="flex items-center">
            <Users className="w-4 h-4 mr-1.5 text-blue-500" />
            {trackers} Trackers
          </div>
        </div>
        
        <Link 
          to={`/area/${areaId}`} 
          onClick={handleCardClick}
          className="block w-full text-center bg-white border-2 border-emerald-600 text-emerald-700 hover:bg-emerald-600 hover:text-white font-bold py-2.5 rounded-xl transition-colors"
        >
          Explore Area Intelligence
        </Link>
      </div>
    </div>
  );
}