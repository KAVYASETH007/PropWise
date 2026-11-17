import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalProperties: 0,
    totalPlatformViews: 0,
    propertyViews: 0,
    areaViews: 0,
    totalShortlists: 0
  });
  const [recentUsers, setRecentUsers] = useState([]);
  const [recentProperties, setRecentProperties] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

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

  const fetchAllDashboardData = async (showToast = false) => {
    setIsRefreshing(true);
    try {
      const token = getToken();
      if (!token) return;

      const headers = { 'Authorization': `Bearer ${token}` };

      // Fetch Users, Properties, and Areas in parallel to compute exact real-time numbers
      const [usersRes, propsRes, areasRes] = await Promise.all([
        fetch('http://localhost:5000/api/users', { headers }),
        fetch('http://localhost:5000/api/properties'),
        fetch('http://localhost:5000/api/areas')
      ]);

      const usersData = usersRes.ok ? await usersRes.json() : { data: [] };
      const propsData = propsRes.ok ? await propsRes.json() : [];
      const areasData = areasRes.ok ? await areasRes.json() : [];

      const allUsers = Array.isArray(usersData.data) ? usersData.data : [];
      const allProps = Array.isArray(propsData) ? propsData : [];
      const allAreas = Array.isArray(areasData) ? areasData : [];

      // 1. Calculate Total Property Views + Total Area Views
      const propertyViews = allProps.reduce(
        (sum, p) => sum + (Number(p?.userInterest?.views ?? p?.views) || 0),
        0
      );
      const areaViews = allAreas.reduce(
        (sum, a) => sum + (Number(a?.userInterest?.views ?? a?.analytics?.searchVolume ?? a?.views) || 0),
        0
      );
      const totalPlatformViews = propertyViews + areaViews;

      // 2. Calculate Working Total Shortlists across Users
      const userShortlistsSum = allUsers.reduce((sum, u) => {
        const count =
          u.shortlistCount ??
          (Array.isArray(u.shortlist) && u.shortlist.length > 0
            ? u.shortlist.length
            : Array.isArray(u.shortlists)
            ? u.shortlists.length
            : 0);
        return sum + Number(count);
      }, 0);

      setStats({
        totalUsers: allUsers.length,
        totalProperties: allProps.length,
        totalPlatformViews,
        propertyViews,
        areaViews,
        totalShortlists: userShortlistsSum
      });

      const sortedUsers = [...allUsers].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );
      setRecentUsers(sortedUsers.slice(0, 5));

      const sortedProps = [...allProps].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );
      setRecentProperties(sortedProps.slice(0, 5));

      if (showToast) toast.success('Dashboard metrics refreshed!');
    } catch (err) {
      console.error('Error loading admin dashboard:', err);
      if (showToast) toast.error('Failed to refresh data.');
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAllDashboardData(false);
  }, []);

  const StatCard = ({ title, value, subtext, icon, iconColor, iconBg }) => (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 relative">
      <h3 className="text-gray-500 text-sm font-medium mb-1">{title}</h3>
      <p className="text-3xl font-semibold text-gray-900 mb-1">{value}</p>
      <p className="text-xs text-gray-500">{subtext}</p>
      
      <div className={`absolute top-6 right-6 w-9 h-9 rounded-lg flex items-center justify-center ${iconBg}`}>
        <span className={`text-lg ${iconColor}`}>{icon || '📈'}</span>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto">
      
      {/* HEADER ROW */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-blue-600 mb-1">Operational overview</h1>
          <p className="text-gray-900 font-semibold mb-1">Platform health and moderation queue</p>
          <p className="text-sm text-gray-500">Monitor users, content, inquiries, and network activity from one admin workspace.</p>
        </div>
        
        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3">
          <button 
            onClick={() => navigate('/admin/users')}
            className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
          >
            Manage users
          </button>
          <button 
            onClick={() => navigate('/admin/properties')}
            className="px-4 py-2 bg-gray-900 rounded-lg text-sm font-medium text-white hover:bg-gray-800 transition"
          >
            Moderate properties
          </button>
          <button 
            onClick={() => navigate('/admin/inquiries')}
            className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
          >
            Inquiries & Leads
          </button>
          <button 
            onClick={() => fetchAllDashboardData(true)}
            disabled={isRefreshing}
            className="px-4 py-2 border border-blue-200 bg-blue-50 rounded-lg text-sm font-semibold text-blue-700 hover:bg-blue-100 transition disabled:opacity-50"
          >
            {isRefreshing ? 'Refreshing...' : '↻ Refresh'}
          </button>
        </div>
      </div>

      {/* STAT CARDS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard 
          title="Total users" 
          value={stats.totalUsers} 
          subtext={`${stats.totalUsers} registered accounts`} 
          icon="👥"
          iconColor="text-blue-600" iconBg="bg-blue-50" 
        />
        <StatCard 
          title="Active Properties" 
          value={stats.totalProperties} 
          subtext="Live on PropWise" 
          icon="🏢"
          iconColor="text-green-600" iconBg="bg-green-50" 
        />
        <StatCard 
          title="Platform Views" 
          value={stats.totalPlatformViews} 
          subtext={`${stats.propertyViews} Property + ${stats.areaViews} Area views`} 
          icon="👁️"
          iconColor="text-purple-600" iconBg="bg-purple-50" 
        />
        <StatCard 
          title="Total Shortlists" 
          value={stats.totalShortlists} 
          subtext="Saved by buyers across accounts" 
          icon="❤️"
          iconColor="text-rose-600" iconBg="bg-rose-50" 
        />
      </div>

      {/* LIVE DATA TABLES SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Recent Users Table */}
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-gray-900">Recent users</h3>
            <Link to="/admin/users" className="text-blue-600 text-sm font-medium hover:underline">
              View all →
            </Link>
          </div>
          <div className="text-xs font-semibold text-gray-500 border-b pb-2 flex justify-between uppercase tracking-wider">
            <span>User</span>
            <span>Role</span>
            <span>Joined</span>
          </div>
          <div className="divide-y divide-gray-100 mt-2">
            {recentUsers.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">No users found.</p>
            ) : (
              recentUsers.map((u) => (
                <div key={u._id} className="py-3 flex justify-between items-center text-sm">
                  <div>
                    <p className="font-semibold text-gray-900">{u.name}</p>
                    <p className="text-xs text-gray-500">{u.email}</p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                    u.role === 'admin' ? 'bg-purple-100 text-purple-800' : 'bg-green-100 text-green-800'
                  }`}>
                    {u.role}
                  </span>
                  <span className="text-xs text-gray-500">
                    {new Date(u.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Properties Table */}
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-gray-900">Recent property listings</h3>
            <Link to="/admin/properties" className="text-blue-600 text-sm font-medium hover:underline">
              View all →
            </Link>
          </div>
          <div className="text-xs font-semibold text-gray-500 border-b pb-2 flex justify-between uppercase tracking-wider">
            <span>Property</span>
            <span>Price</span>
            <span>Status</span>
          </div>
          <div className="divide-y divide-gray-100 mt-2">
            {recentProperties.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">No properties listed yet.</p>
            ) : (
              recentProperties.map((p) => (
                <div key={p._id} className="py-3 flex justify-between items-center text-sm">
                  <div className="max-w-[200px]">
                    <p className="font-semibold text-gray-900 truncate">{p.title}</p>
                    <p className="text-xs text-gray-500">{p.customArea || 'Delhi-NCR'} · {p.type}</p>
                  </div>
                  <span className="font-bold text-blue-600 text-xs">
                    {p.listingPurpose === 'Rent' ? `₹${p.rentAmount}/mo` : `₹${p.price}`}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    p.status === 'Sold' ? 'bg-red-100 text-red-700' :
                    p.status === 'Rented' ? 'bg-purple-100 text-purple-700' :
                    'bg-emerald-100 text-emerald-700'
                  }`}>
                    {p.status || 'Active'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
};

export default AdminDashboard;