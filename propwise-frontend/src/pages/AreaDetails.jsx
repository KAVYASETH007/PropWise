import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MapPin, Activity, Building2, TrendingUp, AlertTriangle, Loader2, Sparkles, ShieldCheck } from 'lucide-react';

export default function AreaDetails() {
  const { id } = useParams();
  
  const [area, setArea] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingAI, setLoadingAI] = useState(false);

  useEffect(() => {
    const fetchAreaDetails = async () => {
      try {
        const response = await fetch(`http://localhost:5000/api/areas/${id}`);
        if (!response.ok) throw new Error('Area not found');
        
        const data = await response.json();
        setArea(data);
        setIsLoading(false);

        // Trigger the view tracker
        fetch(`http://localhost:5000/api/areas/${id}/view`, { method: 'POST' })
          .catch(err => console.error('Failed to track view:', err));

      } catch (error) {
        console.error("Error fetching area:", error);
        setIsLoading(false);
      }
    };

    fetchAreaDetails();
  }, [id]);

  // Handler for on-demand AI Verdict generation
  const handleAskAI = async () => {
    try {
      setLoadingAI(true);
      const res = await fetch(`http://localhost:5000/api/areas/${id}/ask-ai`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data.success) {
        setArea(prev => ({
          ...prev,
          score: data.score,
          aiRecommendation: { ...prev.aiRecommendation, verdict: data.verdict }
        }));
      }
    } catch (error) {
      console.error("Failed to fetch live AI verdict", error);
    } finally {
      setLoadingAI(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <Loader2 className="w-12 h-12 text-emerald-600 animate-spin mb-4" />
        <h2 className="text-xl font-bold text-gray-700">Loading Area Intelligence...</h2>
      </div>
    );
  }

  if (!area) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-700 mb-4">Area Not Found</h2>
          <Link to="/properties" className="text-emerald-600 hover:underline font-semibold">Return to Properties</Link>
        </div>
      </div>
    );
  }

  // Safely extract schema values
  const views = area.userInterest?.views ?? 0;
  const score = area.score ?? 85;
  const verdict = area.aiRecommendation?.verdict || 'High growth potential driven by upcoming infrastructure.';
  const risk = area.aiRecommendation?.riskLevel || 'Moderate';

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Dashboard Header */}
        <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <span className={`px-3 py-1 text-xs font-bold rounded-lg uppercase tracking-wider ${
                (area.category || '').toLowerCase() === 'emerging' ? 'bg-emerald-100 text-emerald-800' : 'bg-purple-100 text-purple-800'
              }`}>
                {area.category || 'Monitored'} Area
              </span>
              <span className="flex items-center text-sm font-medium text-gray-500">
                <Activity className="w-4 h-4 mr-1 text-rose-500" />
                {views} PropWise Views
              </span>
            </div>
            <h1 className="text-3xl font-extrabold text-gray-900 flex items-center">
              <MapPin className="w-8 h-8 mr-2 text-emerald-600" />
              {area.name}
            </h1>
            <p className="text-gray-500 mt-1 ml-10 font-medium">{area.city}, Delhi-NCR</p>
          </div>
          
          <div className="flex flex-col items-center bg-slate-900 text-white px-6 py-4 rounded-2xl shadow-sm">
            <span className="text-3xl font-black text-amber-400 flex items-center">
              <Sparkles className="w-5 h-5 mr-1" /> {score}
            </span>
            <span className="text-[10px] text-slate-300 font-bold uppercase tracking-widest mt-1">AI Score</span>
          </div>
        </div>

        {/* AI Verdict Interactive Box */}
        <div className="bg-emerald-50 border border-emerald-200 p-6 rounded-2xl space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h3 className="text-sm font-bold text-emerald-900 uppercase tracking-wider flex items-center">
              <ShieldCheck className="w-5 h-5 mr-2 text-emerald-600" /> PropWise AI Live Verdict
            </h3>
            <button 
              onClick={handleAskAI}
              disabled={loadingAI}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition shadow-sm flex items-center disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 mr-1.5 text-amber-300" />
              {loadingAI ? 'Consulting Gemini AI...' : 'Ask AI for Fresh Verdict'}
            </button>
          </div>
          <p className="text-gray-800 font-medium italic text-base leading-relaxed">
            "{verdict}"
          </p>
        </div>

        {/* Intelligence Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Left Column: Core Intelligence */}
          <div className="space-y-8">
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center border-b pb-3">
                <Building2 className="w-5 h-5 mr-2 text-gray-500" />
                Development & Connectivity
              </h2>
              <div className="space-y-4 text-gray-700 leading-relaxed">
                <div>
                  <strong className="block text-gray-900 mb-1">Current Development Status</strong>
                  <p>{area.description || 'Detailed development summary is currently being updated by AI.'}</p>
                </div>
                <div>
                  <strong className="block text-gray-900 mb-1">Infrastructure & Connectivity</strong>
                  <p>{area.infrastructure || 'Monitoring new connectivity projects.'}</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center border-b pb-3">
                <TrendingUp className="w-5 h-5 mr-2 text-emerald-500" />
                Market Potential & Risk
              </h2>
              <div className="space-y-4 text-gray-700 leading-relaxed">
                <div>
                  <strong className="block text-gray-900 mb-1">Price Trends & Appreciation</strong>
                  <p className="text-emerald-700 font-semibold">{area.priceTrend || 'Strong upward appreciation expected.'}</p>
                </div>
                <div>
                  <strong className="block text-gray-900 mb-1">Rental Potential</strong>
                  <p>{area.rentalPotential || 'High rental demand from corporate workforce.'}</p>
                </div>
                <div>
                  <strong className="block text-gray-900 mb-1">Risk Profile</strong>
                  <p className="font-semibold text-gray-800">{risk}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Connection to Properties */}
          <div className="space-y-8">
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-8 text-white shadow-md">
              <h2 className="text-2xl font-bold mb-3">Explore Properties Here</h2>
              <p className="text-slate-300 mb-6 leading-relaxed">
                Now that you understand the area intelligence for {area.name}, explore available properties, compare options, and view specific property intelligence.
              </p>
              <Link 
                to={`/properties?areaId=${area._id}`} 
                className="block w-full text-center bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-6 rounded-xl transition shadow-sm"
              >
                View Properties in {area.name}
              </Link>
            </div>

            <div className="bg-amber-50 rounded-2xl border border-amber-200 p-6 shadow-sm">
              <h3 className="text-lg font-bold text-amber-900 mb-2 flex items-center">
                <AlertTriangle className="w-5 h-5 mr-2 text-amber-600" />
                PropWise Data Disclaimer
              </h3>
              <p className="text-sm text-amber-800 leading-relaxed">
                Future infrastructure timelines and investment outlooks are generated via AI and based on current regional data. They are subject to change and should not be treated as guaranteed financial returns.
              </p>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}