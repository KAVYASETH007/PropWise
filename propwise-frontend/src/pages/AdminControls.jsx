import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Bot, ShieldAlert, CheckCircle2, RefreshCw, Users, Heart, GitCompare, Building2, MessageSquare } from 'lucide-react';

// 1. User Reports Page (/admin/reports) — Shows Personal User Stats + Moderation Queue
export function AdminReports() {
  const [users, setUsers] = useState([]);
  const [properties, setProperties] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [reports, setReports] = useState([
    { id: 'REP-101', type: 'Duplicate Listing', target: '3BHK Luxury Apartment in Dwarka', reporter: 'Buyer Verification Bot', status: 'Flagged', date: 'Recent' },
    { id: 'REP-102', type: 'Price Mismatch', target: 'Commercial Plot in Sector 99', reporter: 'User Feedback', status: 'Resolved', date: 'Archived' }
  ]);

  const getToken = () => {
    let token = localStorage.getItem('token') || localStorage.getItem('propwise_token');
    if (!token) {
      const userData = localStorage.getItem('user');
      if (userData) {
        try {
          token = JSON.parse(userData).token;
        } catch {
          token = null;
        }
      }
    }
    return token;
  };

  const fetchUserReportData = async (showToast = false) => {
    setIsLoading(true);
    try {
      const token = getToken();
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

      const [usersRes, propsRes] = await Promise.all([
        fetch('http://localhost:5000/api/users', { headers }),
        fetch('http://localhost:5000/api/properties')
      ]);

      if (usersRes.ok) {
        const uData = await usersRes.json();
        setUsers(Array.isArray(uData.data) ? uData.data : []);
      }
      if (propsRes.ok) {
        const pData = await propsRes.json();
        setProperties(Array.isArray(pData) ? pData : []);
      }

      if (showToast) toast.success('User reports refreshed!');
    } catch (error) {
      console.error('Error loading user report metrics:', error);
      if (showToast) toast.error('Could not refresh user reports.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUserReportData(false);
  }, []);

  const handleResolve = (id) => {
    setReports(reports.map(r => r.id === id ? { ...r, status: 'Resolved' } : r));
    toast.success(`Report ${id} marked as Resolved`);
  };

  // Helper to get each user's exact numbers
  const getUserMetrics = (u) => {
    const uid = String(u._id || u.id);

    const shortlistsCount =
      u.shortlistCount ??
      (Array.isArray(u.shortlist) && u.shortlist.length > 0
        ? u.shortlist.length
        : Array.isArray(u.shortlists)
        ? u.shortlists.length
        : 0);

    const savedComparisonsCount =
      u.savedComparisonsCount ??
      (Array.isArray(u.savedComparisons) ? u.savedComparisons.length : 0);

    const listedPropertiesCount =
      u.listedPropertiesCount ??
      properties.filter((p) => {
        const owner = p.ownerId?._id || p.ownerId || p.owner || p.user;
        return owner && String(owner) === uid;
      }).length;

    const inquiriesCount = u.inquiriesCount ?? 0;
    const visitsCount = u.visitsCount ?? 0;

    return {
      shortlistsCount,
      savedComparisonsCount,
      listedPropertiesCount,
      inquiriesCount,
      visitsCount
    };
  };

  // Summary totals across all users
  const totalSavedComparisons = users.reduce((sum, u) => sum + getUserMetrics(u).savedComparisonsCount, 0);
  const totalShortlists = users.reduce((sum, u) => sum + getUserMetrics(u).shortlistsCount, 0);
  const totalUserListedProps = users.reduce((sum, u) => sum + getUserMetrics(u).listedPropertiesCount, 0);

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">User Activity Reports & Moderation</h1>
          <p className="text-sm text-gray-500 mt-1">
            Personal breakdown of each user's saved comparisons, shortlisted properties, listed properties, and inquiries.
          </p>
        </div>
        <button
          onClick={() => fetchUserReportData(true)}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-sm font-semibold hover:bg-blue-100 transition disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          {isLoading ? 'Refreshing...' : 'Refresh Report'}
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase">Registered Users</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{users.length}</p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl"><Users className="w-5 h-5" /></div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase">Total Shortlists</p>
            <p className="text-2xl font-bold text-rose-600 mt-1">{totalShortlists}</p>
          </div>
          <div className="p-3 bg-rose-50 text-rose-600 rounded-xl"><Heart className="w-5 h-5" /></div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase">Total Saved Comparisons</p>
            <p className="text-2xl font-bold text-indigo-600 mt-1">{totalSavedComparisons}</p>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl"><GitCompare className="w-5 h-5" /></div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase">User Listed Properties</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">{totalUserListedProps || properties.length}</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl"><Building2 className="w-5 h-5" /></div>
        </div>
      </div>

      {/* Personal User Activity Report Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50/60 flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-900">Personal User Activity Breakdown</h2>
          <span className="text-xs font-semibold text-gray-500">{users.length} Accounts</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500 font-semibold">
                <th className="px-6 py-3.5">User</th>
                <th className="px-4 py-3.5 text-center">Role</th>
                <th className="px-4 py-3.5 text-center">Shortlists</th>
                <th className="px-4 py-3.5 text-center">Saved Comparisons</th>
                <th className="px-4 py-3.5 text-center">Listed Properties</th>
                <th className="px-4 py-3.5 text-center">Active Inquiries / Visits</th>
                <th className="px-6 py-3.5 text-right">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {users.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-8 text-center text-gray-400">
                    {isLoading ? 'Loading user report data...' : 'No users found.'}
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const {
                    shortlistsCount,
                    savedComparisonsCount,
                    listedPropertiesCount,
                    inquiriesCount,
                    visitsCount
                  } = getUserMetrics(u);

                  return (
                    <tr key={u._id || u.id} className="hover:bg-gray-50 transition">
                      <td className="px-6 py-4">
                        <div className="font-bold text-gray-900">{u.name}</div>
                        <div className="text-xs text-gray-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${
                          u.role === 'admin' ? 'bg-purple-100 text-purple-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {u.role || 'user'}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold text-xs">
                          ❤️ {shortlistsCount}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-xs">
                          ⚖️ {savedComparisonsCount}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-xs">
                          🏢 {listedPropertiesCount}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-bold text-xs">
                          <MessageSquare className="w-3.5 h-3.5" /> {inquiriesCount} ({visitsCount} visits)
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right text-xs text-gray-500">
                        {u.createdAt
                          ? new Date(u.createdAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric'
                            })
                          : 'N/A'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Flagged Listings Moderation Queue */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50/60">
          <h2 className="text-base font-bold text-gray-900">Flagged Listings & Safety Queue</h2>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500 font-semibold">
              <th className="px-6 py-4">Report ID</th>
              <th className="px-6 py-4">Issue Type</th>
              <th className="px-6 py-4">Target Listing</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 text-sm">
            {reports.map((rep) => (
              <tr key={rep.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 font-bold text-gray-700">{rep.id}</td>
                <td className="px-6 py-4 text-red-600 font-medium flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" /> {rep.type}
                </td>
                <td className="px-6 py-4 font-medium text-gray-900">{rep.target}</td>
                <td className="px-6 py-4">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                    rep.status === 'Resolved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {rep.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  {rep.status !== 'Resolved' && (
                    <button
                      onClick={() => handleResolve(rep.id)}
                      className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 transition"
                    >
                      Mark Resolved
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 2. AI Control Page (/admin/ai-settings)
export function AdminAiControl() {
  const [primaryModel, setPrimaryModel] = useState('gemini-1.5-flash');
  const [fallbackModel, setFallbackModel] = useState('llama-3.1-8b-instant');
  const [autoFallback, setAutoFallback] = useState(true);

  const handleSave = () => {
    toast.success('AI Routing & Fallback settings updated!');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">AI Engine & LPU Fallback Controls</h1>
        <p className="text-sm text-gray-500 mt-1">Manage PropWise AI appraisal models, Corridor Intelligence prompts, and Groq LPU failover.</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl"><Bot className="w-6 h-6" /></div>
            <div>
              <h3 className="font-bold text-gray-900">Dual-Engine High Availability</h3>
              <p className="text-xs text-gray-500">Automatically route 503 high-demand errors from Google Gemini to Groq LPU.</p>
            </div>
          </div>
          <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-full flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Active & Healthy
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">Primary AI Model (Google GenAI)</label>
            <select value={primaryModel} onChange={(e) => setPrimaryModel(e.target.value)} className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-white">
              <option value="gemini-1.5-flash">gemini-1.5-flash (Recommended)</option>
              <option value="gemini-1.5-pro">gemini-1.5-pro</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">Failover LPU Model (Groq SDK)</label>
            <select value={fallbackModel} onChange={(e) => setFallbackModel(e.target.value)} className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-white">
              <option value="llama-3.1-8b-instant">llama-3.1-8b-instant (Ultra Fast)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t">
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
            <input type="checkbox" checked={autoFallback} onChange={(e) => setAutoFallback(e.target.checked)} className="rounded text-blue-600" />
            Enable automatic JSON schema sanitization on AI responses
          </label>
          <button onClick={handleSave} className="px-5 py-2 bg-gray-900 text-white text-sm font-bold rounded-lg hover:bg-gray-800 transition">
            Save AI Configuration
          </button>
        </div>
      </div>
    </div>
  );
}

// 3. Platform Controls Page (/admin/settings)
export function AdminPlatformSettings() {
  const [allowRegistrations, setAllowRegistrations] = useState(true);
  const [requireOwnerId, setRequireOwnerId] = useState(true);
  const [maxImages, setMaxImages] = useState(5);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Platform & Security Controls</h1>
        <p className="text-sm text-gray-500 mt-1">Configure global PropWise rules, Cloudinary upload limits, and access policies.</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between py-2 border-b">
          <div>
            <h4 className="font-bold text-gray-900 text-sm">Allow New User Registrations</h4>
            <p className="text-xs text-gray-500">Enable public sign-ups on /register</p>
          </div>
          <input type="checkbox" checked={allowRegistrations} onChange={(e) => setAllowRegistrations(e.target.checked)} className="w-5 h-5 accent-blue-600" />
        </div>

        <div className="flex items-center justify-between py-2 border-b">
          <div>
            <h4 className="font-bold text-gray-900 text-sm">Enforce Owner Verification on Inquiries</h4>
            <p className="text-xs text-gray-500">Require valid ownerId before allowing buyers to schedule visits</p>
          </div>
          <input type="checkbox" checked={requireOwnerId} onChange={(e) => setRequireOwnerId(e.target.checked)} className="w-5 h-5 accent-blue-600" />
        </div>

        <div className="flex items-center justify-between py-2 border-b">
          <div>
            <h4 className="font-bold text-gray-900 text-sm">Max Cloudinary Images per Property</h4>
            <p className="text-xs text-gray-500">Multer array upload limit for property listings</p>
          </div>
          <input type="number" min="1" max="10" value={maxImages} onChange={(e) => setMaxImages(e.target.value)} className="w-20 px-3 py-1.5 border rounded-lg text-sm font-bold text-center" />
        </div>

        <div className="flex justify-end pt-2">
          <button onClick={() => toast.success('Platform settings saved!')} className="px-5 py-2 bg-blue-600 text-white text-sm font-bold rounded-lg hover:bg-blue-700 transition">
            Update Platform Rules
          </button>
        </div>
      </div>
    </div>
  );
}