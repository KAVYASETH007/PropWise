import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Compass, Sparkles, Eye, Trash2, Loader2 } from 'lucide-react';

export default function AdminAreas() {
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);

  // Quick AI Corridor Auditor State
  const [customAreaInput, setCustomAreaInput] = useState('');
  const [aiAuditResult, setAiAuditResult] = useState(null);
  const [isAuditing, setIsAuditing] = useState(false);

  const getToken = () => {
    let token = localStorage.getItem('token') || localStorage.getItem('propwise_token');
    if (!token) {
      const userData = localStorage.getItem('user');
      if (userData) token = JSON.parse(userData).token;
    }
    return token;
  };

  const fetchAreas = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/areas');
      if (res.ok) {
        const data = await res.json();
        setAreas(Array.isArray(data) ? data : (data.data || []));
      }
    } catch (err) {
      toast.error('Failed to load areas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAreas();
  }, []);

  const handleRunAiAudit = async (e) => {
    e.preventDefault();
    if (!customAreaInput.trim()) return;

    setIsAuditing(true);
    setAiAuditResult(null);
    try {
      const res = await fetch('http://localhost:5000/api/properties/ai-area-intel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getToken()}`
        },
        body: JSON.stringify({ customArea: customAreaInput })
      });

      if (!res.ok) throw new Error('Failed to generate AI corridor audit');
      const data = await res.json();
      setAiAuditResult({ areaName: customAreaInput, ...data });
      toast.success(`AI Audit completed for ${customAreaInput}!`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsAuditing(false);
    }
  };

  const handleDeleteArea = async (id) => {
    if (!window.confirm('Are you sure you want to delete this corridor from the database?')) return;
    try {
      const res = await fetch(`http://localhost:5000/api/areas/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${getToken()}` }
      });
      if (res.ok) {
        setAreas(areas.filter(a => a._id !== id));
        toast.success('Area removed');
      } else {
        toast.error('Backend delete route not enabled for areas');
      }
    } catch (err) {
      toast.error('Error deleting area');
    }
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Loading Area Intelligence corridors...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Area Intelligence & Corridors</h1>
        <p className="text-sm text-gray-500 mt-1">
          Monitor tracked NCR micro-markets and run live AI corridor evaluations ({areas.length} active corridors).
        </p>
      </div>

      {/* Live AI Micro-Market Auditor Box */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-xl p-6 text-white shadow-md">
        <h2 className="text-lg font-bold flex items-center gap-2 mb-2">
          <Sparkles className="w-5 h-5 text-amber-400" /> Instant AI Corridor Auditor
        </h2>
        <p className="text-xs text-slate-300 mb-4">
          Test PropWise AI (Gemini + Groq LPU Fallback) on any Delhi-NCR micro-market to generate live investment scores and infrastructure notes.
        </p>
        <form onSubmit={handleRunAiAudit} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="e.g., Dwarka Expressway, Sector 150 Noida, Golf Course Extension..."
            value={customAreaInput}
            onChange={(e) => setCustomAreaInput(e.target.value)}
            className="flex-1 px-4 py-2.5 rounded-lg bg-white/10 border border-white/20 text-white placeholder-slate-400 text-sm focus:outline-none focus:border-blue-400"
          />
          <button
            type="submit"
            disabled={isAuditing}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 font-bold rounded-lg text-sm transition flex items-center justify-center disabled:opacity-50"
          >
            {isAuditing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Sparkles className="w-4 h-4 mr-2" />}
            {isAuditing ? 'Analyzing...' : 'Generate AI Audit'}
          </button>
        </form>

        {aiAuditResult && (
          <div className="mt-6 bg-black/30 border border-white/10 rounded-xl p-5 space-y-3">
            <div className="flex justify-between items-center">
              <div>
                <span className="text-xs uppercase tracking-wider text-emerald-400 font-bold">{aiAuditResult.verdict}</span>
                <h3 className="text-xl font-extrabold text-white">{aiAuditResult.areaName}</h3>
              </div>
              <span className="bg-emerald-500 text-white font-black px-3 py-1 rounded-lg text-sm">
                {aiAuditResult.score}/100 Score
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2">
              <div className="bg-white/5 p-3 rounded-lg">
                <strong className="text-amber-300 block mb-1">Infrastructure & Connectivity:</strong>
                <p className="text-slate-200">{aiAuditResult.infrastructure}</p>
              </div>
              <div className="bg-white/5 p-3 rounded-lg">
                <strong className="text-amber-300 block mb-1">Price & Yield Trend:</strong>
                <p className="text-slate-200">{aiAuditResult.priceTrend}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tracked Database Corridors Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500 font-semibold">
                <th className="px-6 py-4">Corridor / Area Name</th>
                <th className="px-6 py-4">Category / Tag</th>
                <th className="px-6 py-4">Avg Price / Sq.Ft</th>
                <th className="px-6 py-4">Search Trackers</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {areas.map((area) => (
                <tr key={area._id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                        <Compass className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="font-bold text-gray-900 block">{area.name}</span>
                        <span className="text-xs text-gray-500">{area.city || area.zone || 'Delhi-NCR'}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 capitalize">
                      {area.category || area.status || 'Emerging Corridor'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm font-bold text-gray-800">
                    {area.avgPriceSqFt || area.pricePerSqFt ? `₹${area.avgPriceSqFt || area.pricePerSqFt}` : 'Market Tracked'}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600 font-semibold">
                    {area.analytics?.searchVolume || 0} views
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    <Link
                      to={`/area/${area._id}`}
                      className="inline-flex items-center text-xs font-semibold text-blue-600 hover:text-blue-800 px-3 py-1.5 bg-blue-50 rounded-lg"
                    >
                      <Eye className="w-3.5 h-3.5 mr-1" /> View
                    </Link>
                    <button
                      onClick={() => handleDeleteArea(area._id)}
                      className="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 transition align-middle"
                      title="Delete Corridor"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {areas.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-gray-400">
                    No areas found in database.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}