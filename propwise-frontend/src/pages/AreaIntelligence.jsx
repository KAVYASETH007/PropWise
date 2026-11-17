import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Compass, TrendingUp, MapPin, ArrowRight, Loader2, Rocket, Sparkles } from 'lucide-react';

export default function AreaIntelligence() {
  const [areas, setAreas] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchAreas = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/areas');
        const data = await response.json();
        setAreas(data);
        setIsLoading(false);
      } catch (error) {
        console.error("Error fetching areas:", error);
        setIsLoading(false);
      }
    };

    fetchAreas();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <Loader2 className="w-12 h-12 text-emerald-600 animate-spin mb-4" />
        <h2 className="text-xl font-bold text-gray-700">Loading AI Intelligence...</h2>
      </div>
    );
  }

  // Filter areas based on category type
  const emergingAreas = areas.filter(a => (a.category || '').toLowerCase() === 'emerging');
  const upcomingAreas = areas.filter(a => (a.category || '').toLowerCase() === 'upcoming');

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-12">
        
        {/* Page Header */}
        <div className="bg-gradient-to-r from-slate-900 to-emerald-950 rounded-3xl p-10 text-white shadow-xl text-center relative overflow-hidden">
          <Compass className="w-16 h-16 text-emerald-400 mx-auto mb-6" />
          <h1 className="text-4xl md:text-5xl font-black mb-4">PropWise AI Intelligence</h1>
          <p className="text-slate-300 text-lg max-w-2xl mx-auto leading-relaxed">
            Discover the highest-growth corridors across Delhi-NCR. Our AI tracks infrastructure developments, market trends, and real estate appreciation to help you invest smarter.
          </p>
        </div>

        {/* Emerging Hotspots Section */}
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-gray-200 pb-4">
            <h2 className="text-3xl font-extrabold text-gray-900 flex items-center">
              <TrendingUp className="w-8 h-8 mr-3 text-emerald-600" />
              Emerging Hotspots
            </h2>
            <span className="text-sm font-bold text-gray-500 bg-white px-3 py-1 rounded-full border border-gray-200 shadow-sm">
              {emergingAreas.length} Corridors
            </span>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {emergingAreas.map(area => (
              <IntelligenceCard key={area._id} area={area} colorTheme="emerald" />
            ))}
            {emergingAreas.length === 0 && <p className="text-gray-500 italic">No emerging areas tracked.</p>}
          </div>
        </div>

        {/* Upcoming Corridors Section */}
        <div className="space-y-6 pt-6">
          <div className="flex items-center justify-between border-b border-gray-200 pb-4">
            <h2 className="text-3xl font-extrabold text-gray-900 flex items-center">
              <Rocket className="w-8 h-8 mr-3 text-purple-600" />
              Upcoming Corridors
            </h2>
            <span className="text-sm font-bold text-gray-500 bg-white px-3 py-1 rounded-full border border-gray-200 shadow-sm">
              {upcomingAreas.length} Corridors
            </span>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {upcomingAreas.map(area => (
              <IntelligenceCard key={area._id} area={area} colorTheme="purple" />
            ))}
            {upcomingAreas.length === 0 && <p className="text-gray-500 italic">No upcoming areas tracked.</p>}
          </div>
        </div>

      </div>
    </div>
  );
}

// Custom Internal Intelligence Card Component
function IntelligenceCard({ area, colorTheme }) {
  const isEmerald = colorTheme === 'emerald';
  const badgeClass = isEmerald ? 'text-emerald-800 bg-emerald-100' : 'text-purple-800 bg-purple-100';

  const handleCardClick = async () => {
    try {
      await fetch(`http://localhost:5000/api/areas/${area._id}/view`, {
        method: 'POST',
      });
    } catch (error) {
      console.error("Failed to increment view:", error);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col group">
      <div className="p-6 flex-grow">
        <div className="flex justify-between items-start mb-4">
          <span className={`px-3 py-1 text-xs font-black rounded-lg uppercase tracking-wider ${badgeClass}`}>
            {area.category || 'Monitored'}
          </span>
          <div className="bg-slate-900 text-white px-3 py-1.5 rounded-xl text-center shadow-sm shrink-0">
            <div className="text-lg font-black flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 mr-1 text-amber-400" /> {area.score || 85}
            </div>
            <div className="text-[8px] text-slate-300 font-bold uppercase tracking-widest">AI Score</div>
          </div>
        </div>
        
        <h3 className="text-xl font-bold text-gray-900 mb-1 flex items-center">
          <MapPin className="w-4 h-4 mr-1.5 text-emerald-600 shrink-0" />
          <span className="line-clamp-1">{area.name}</span>
        </h3>
        <p className="text-gray-400 text-xs font-semibold mb-3 ml-5">{area.city}, Delhi-NCR</p>
        
        <p className="text-gray-600 text-sm line-clamp-3 mb-4 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-100">
          "{area.aiRecommendation?.verdict || area.description || 'Monitoring area for new infrastructure developments.'}"
        </p>
      </div>
      
      <Link 
        to={`/area/${area._id}`} 
        onClick={handleCardClick}
        className="w-full py-4 bg-gray-50 hover:bg-emerald-600 hover:text-white border-t border-gray-100 flex items-center justify-center text-xs font-bold uppercase tracking-wider text-gray-700 transition-colors"
      >
        View Full Intelligence <ArrowRight className="w-4 h-4 ml-2" />
      </Link>
    </div>
  );
}