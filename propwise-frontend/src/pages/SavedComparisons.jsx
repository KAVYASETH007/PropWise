import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { Loader2, GitCompare, Map, ArrowLeft, Calendar, Building2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function SavedComparisons() {
  const { user } = useContext(AuthContext);
  const [comparisons, setComparisons] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchComparisons = async () => {
      if (!user) {
        setIsLoading(false);
        return;
      }

      try {
        let token = localStorage.getItem('token') || localStorage.getItem('propwise_token');
        if (!token) {
          const userData = localStorage.getItem('user');
          if (userData) token = JSON.parse(userData).token;
        }

        const res = await fetch('http://localhost:5000/api/users/comparisons', {
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.ok) {
          const data = await res.json();
          // Sort by newest first
          const sorted = (data.comparisons || []).sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
          setComparisons(sorted);
        } else {
          toast.error("Failed to fetch saved comparisons.");
        }
      } catch (error) {
        console.error("Error fetching comparisons:", error);
        toast.error("Server error. Could not load comparisons.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchComparisons();
  }, [user]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-3" />
        <p className="text-gray-600 font-semibold text-sm">Loading your saved match-ups...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 py-12 px-4 flex flex-col items-center justify-center">
        <GitCompare className="w-16 h-16 text-gray-300 mb-4" />
        <h2 className="text-2xl font-bold text-gray-800">Login Required</h2>
        <p className="text-gray-500 mt-2 text-center max-w-md">Log in to view your saved comparisons.</p>
        <Link to="/login" className="mt-6 px-6 py-2.5 bg-blue-600 text-white font-bold rounded-xl transition">Log In</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">

        {/* Header */}
        <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <Link to="/dashboard" className="text-blue-600 text-sm font-medium hover:underline flex items-center mb-3">
              <ArrowLeft className="w-4 h-4 mr-1" /> Back to Dashboard
            </Link>
            <h1 className="text-3xl font-extrabold text-gray-900 flex items-center">
              <GitCompare className="w-8 h-8 mr-3 text-purple-600" /> My Saved Comparisons
            </h1>
            <p className="mt-2 text-gray-500 text-sm">Access your previously saved Area and Property match-ups.</p>
          </div>
        </div>

        {/* Grid of Saved Comparisons */}
        {comparisons.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center shadow-sm">
            <GitCompare className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-gray-700">No comparisons saved yet</h3>
            <p className="text-gray-500 mt-2 text-sm">Head over to the comparison tools to save your first match-up.</p>
            <div className="mt-6 flex justify-center gap-4">
              <Link to="/compare-properties" className="px-5 py-2 bg-purple-50 text-purple-700 font-semibold rounded-lg hover:bg-purple-100 transition">Compare Properties</Link>
              <Link to="/compare-areas" className="px-5 py-2 bg-emerald-50 text-emerald-700 font-semibold rounded-lg hover:bg-emerald-100 transition">Compare Areas</Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {comparisons.map((comp) => {
              const isArea = comp.comparisonType === 'Area';

              return (
                <div key={comp._id} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 flex flex-col hover:shadow-md transition">
                  <div className="flex justify-between items-start mb-4">
                    <span className={`inline-flex items-center px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-md ${
                      isArea ? 'bg-emerald-50 text-emerald-700' : 'bg-purple-50 text-purple-700'
                    }`}>
                      {isArea ? <Map className="w-3 h-3 mr-1" /> : <Building2 className="w-3 h-3 mr-1" />}
                      {comp.comparisonType} Match-up
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-gray-900 line-clamp-2 mb-2">{comp.title}</h3>

                  <div className="text-sm text-gray-500 flex items-center mb-6">
                    <Calendar className="w-4 h-4 mr-1.5 opacity-70" />
                    Saved on {new Date(comp.savedAt).toLocaleDateString()}
                  </div>

                  <div className="mt-auto pt-4 border-t border-gray-100 flex justify-between items-center">
                    <span className="text-xs font-semibold text-gray-500">
                      {comp.itemIds?.length || 0} items compared
                    </span>
                    <Link
                      to={isArea ? "/compare-areas" : "/compare-properties"}
                      className="px-4 py-2 bg-blue-50 text-blue-700 text-xs font-bold rounded-lg hover:bg-blue-100 transition"
                    >
                      Open Tool →
                    </Link>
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