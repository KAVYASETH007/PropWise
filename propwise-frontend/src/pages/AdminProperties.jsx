import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Building2, Trash2, MapPin, User, ExternalLink, Search } from 'lucide-react';

export default function AdminProperties() {
  const [properties, setProperties] = useState([]);
  const [userMap, setUserMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const getToken = () => {
    let token = localStorage.getItem('token') || localStorage.getItem('propwise_token');
    if (!token) {
      const userData = localStorage.getItem('user');
      if (userData) token = JSON.parse(userData).token;
    }
    return token;
  };

  const fetchPropertiesAndPublishers = async () => {
    try {
      const token = getToken();
      const [propsRes, usersRes] = await Promise.all([
        fetch('http://localhost:5000/api/properties'),
        fetch('http://localhost:5000/api/users', {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      if (propsRes.ok) {
        const propsData = await propsRes.json();
        setProperties(Array.isArray(propsData) ? propsData : (propsData.data || []));
      }

      // Build a quick lookup map of userId -> User Object so we always have the publisher's name
      if (usersRes.ok) {
        const usersData = await usersRes.json();
        const list = usersData.data || [];
        const map = {};
        list.forEach((u) => {
          map[u._id] = u;
        });
        setUserMap(map);
      }
    } catch (err) {
      toast.error('Failed to load platform properties.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPropertiesAndPublishers();
  }, []);

  // Helper to resolve the publisher's name and email from the property object
  const getPublisherInfo = (prop) => {
    // 1. Check if ownerId / owner / user is already populated by backend as an object
    const rawOwner = prop.ownerId || prop.owner || prop.user || prop.createdBy;
    if (rawOwner && typeof rawOwner === 'object' && rawOwner.name) {
      return {
        name: rawOwner.name,
        email: rawOwner.email || '',
        role: rawOwner.role || 'user'
      };
    }

    // 2. Otherwise, look up the string ID in our fetched userMap
    if (rawOwner && typeof rawOwner === 'string' && userMap[rawOwner]) {
      return {
        name: userMap[rawOwner].name,
        email: userMap[rawOwner].email || '',
        role: userMap[rawOwner].role || 'user'
      };
    }

    // 3. Check if publisherName / ownerName was saved directly on the property
    if (prop.ownerName || prop.publisherName || prop.contactName) {
      return {
        name: prop.ownerName || prop.publisherName || prop.contactName,
        email: prop.ownerEmail || '',
        role: 'user'
      };
    }

    return { name: 'System / Unassigned', email: '', role: 'system' };
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this property listing?')) return;

    try {
      const res = await fetch(`http://localhost:5000/api/properties/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${getToken()}` }
      });

      if (res.ok) {
        setProperties(properties.filter(p => p._id !== id));
        toast.success('Property deleted successfully');
      } else {
        throw new Error('Failed to delete property');
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      const res = await fetch(`http://localhost:5000/api/properties/${id}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getToken()}` 
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (res.ok) {
        setProperties(properties.map(p => p._id === id ? { ...p, status: newStatus } : p));
        toast.success(`Status updated to ${newStatus}`);
      } else {
        throw new Error('Failed to update status');
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  const filteredProperties = properties.filter((prop) => {
    const publisher = getPublisherInfo(prop);
    const query = searchTerm.toLowerCase();
    return (
      prop.title?.toLowerCase().includes(query) ||
      prop.customArea?.toLowerCase().includes(query) ||
      publisher.name.toLowerCase().includes(query) ||
      publisher.email.toLowerCase().includes(query)
    );
  });

  if (loading) return <div className="p-8 text-center text-gray-500">Loading properties...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Property Moderation</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage and moderate all {filteredProperties.length} real estate listings on PropWise.
          </p>
        </div>

        {/* Search by Property, Area, or Publisher Name */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by title, area, or publisher..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-500 shadow-sm"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500 font-semibold">
                <th className="px-6 py-4">Property</th>
                <th className="px-6 py-4">Published By</th>
                <th className="px-6 py-4">Type / Purpose</th>
                <th className="px-6 py-4">Price</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredProperties.map((prop) => {
                const publisher = getPublisherInfo(prop);

                return (
                  <tr key={prop._id} className="hover:bg-gray-50 transition-colors">
                    {/* Property Title & Area */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center font-bold shrink-0">
                          <Building2 className="w-5 h-5" />
                        </div>
                        <div>
                          <Link 
                            to={`/property/${prop._id}`}
                            className="font-bold text-gray-900 hover:text-blue-600 flex items-center gap-1 line-clamp-1"
                          >
                            {prop.title}
                            <ExternalLink className="w-3 h-3 text-gray-400 shrink-0" />
                          </Link>
                          <span className="text-xs text-gray-500 flex items-center mt-0.5">
                            <MapPin className="w-3 h-3 mr-1 text-gray-400" /> {prop.customArea || 'Delhi-NCR'}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* ---> NEW: Published By Column <--- */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs shrink-0 border border-blue-100">
                          {publisher.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <span className="text-sm font-semibold text-gray-900 block leading-tight">
                            {publisher.name}
                          </span>
                          {publisher.email ? (
                            <span className="text-xs text-gray-500 block">{publisher.email}</span>
                          ) : (
                            <span className="text-[11px] text-gray-400 italic">Original Listing</span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Type & Listing Purpose */}
                    <td className="px-6 py-4 text-sm text-gray-600">
                      <span className="font-medium text-gray-900">{prop.type}</span>
                      <span className="block text-xs text-gray-400">For {prop.listingPurpose || 'Sell'}</span>
                    </td>

                    {/* Price / Rent */}
                    <td className="px-6 py-4 text-sm font-bold text-blue-600 whitespace-nowrap">
                      {prop.listingPurpose === 'Rent' ? `₹${prop.rentAmount}/mo` : `₹${prop.price}`}
                    </td>

                    {/* Status Dropdown */}
                    <td className="px-6 py-4">
                      <select 
                        value={prop.status || 'Active'}
                        onChange={(e) => handleStatusChange(prop._id, e.target.value)}
                        className="text-xs font-semibold px-2.5 py-1 rounded-full border border-gray-300 bg-white focus:ring-blue-500 focus:border-blue-500 cursor-pointer"
                      >
                        <option value="Active">Active</option>
                        <option value="Private">Private</option>
                        <option value="Sold">Sold</option>
                        <option value="Rented">Rented</option>
                      </select>
                    </td>

                    {/* Delete Action */}
                    <td className="px-6 py-4 text-right">
                      <button 
                        onClick={() => handleDelete(prop._id)}
                        className="text-red-600 hover:text-red-900 p-2 rounded-lg hover:bg-red-50 transition"
                        title="Delete Property"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredProperties.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-gray-400">
                    No properties found matching your search.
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