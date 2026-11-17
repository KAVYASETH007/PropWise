import React, { useState, useEffect } from 'react';
import { Compass, Loader2 } from 'lucide-react';
import AreaCard from '../components/AreaCard';

export default function EmergingAreas() {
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
        <h2 className="text-xl font-bold text-gray-700">Loading Emerging Areas...</h2>
      </div>
    );
  }

  // Filter for emerging AND sort by most viewed using the seeded userInterest data
  const emergingAreas = areas
    .filter(area => (area.category || '').toLowerCase() === 'emerging')
    .sort((a, b) => (b.userInterest?.views || 0) - (a.userInterest?.views || 0));

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        
        <div className="mb-10 text-center sm:text-left">
          <div className="inline-flex items-center justify-center p-3 bg-emerald-100 rounded-xl mb-4">
            <Compass className="w-8 h-8 text-emerald-700" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl">Emerging Areas</h1>
          <p className="mt-4 text-lg text-gray-600 max-w-3xl">
            Micro-markets in Delhi-NCR currently demonstrating high growth momentum with active construction, improving connectivity, and proven tenant demand.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {emergingAreas.map(area => (
            <AreaCard key={area._id} area={area} />
          ))}
          
          {emergingAreas.length === 0 && (
            <p className="text-gray-500 italic col-span-full">No emerging areas currently tracked.</p>
          )}
        </div>

      </div>
    </div>
  );
}