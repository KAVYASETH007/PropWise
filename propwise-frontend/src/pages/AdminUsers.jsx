import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Search, Shield, UserCheck, Trash2, Edit3, Plus, Phone } from 'lucide-react';

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  
  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [formData, setFormData] = useState({ 
    name: '', 
    email: '', 
    mobileNumber: '', 
    password: '', 
    role: 'user' 
  });

  const getToken = () => {
    let token = localStorage.getItem('token') || localStorage.getItem('propwise_token');
    if (!token) {
      const userData = localStorage.getItem('user');
      if (userData) token = JSON.parse(userData).token;
    }
    return token;
  };

  const fetchUsers = async () => {
    try {
      const token = getToken();
      if (!token) throw new Error('No authorization token found.');

      const response = await fetch('http://localhost:5000/api/users', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const result = await response.json();
      if (response.ok) setUsers(result.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  // Quick 1-Click Role Toggle in Table
  const handleQuickRoleToggle = async (userObj) => {
    const newRole = userObj.role === 'admin' ? 'user' : 'admin';
    if (!window.confirm(`Change ${userObj.name}'s role to ${newRole.toUpperCase()}?`)) return;

    try {
      const response = await fetch(`http://localhost:5000/api/users/${userObj._id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getToken()}`
        },
        body: JSON.stringify({ 
          name: userObj.name, 
          email: userObj.email, 
          mobileNumber: userObj.mobileNumber,
          role: newRole 
        })
      });

      if (response.ok) {
        setUsers(users.map(u => u._id === userObj._id ? { ...u, role: newRole } : u));
        toast.success(`${userObj.name} is now a ${newRole}`);
      } else {
        throw new Error('Failed to change role');
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this user? This cannot be undone.')) return;

    try {
      const response = await fetch(`http://localhost:5000/api/users/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${getToken()}` }
      });

      if (response.ok) {
        setUsers(users.filter(user => user._id !== id));
        toast.success('User deleted successfully');
      } else {
        const data = await response.json();
        throw new Error(data.message);
      }
    } catch (error) {
      toast.error(error.message || 'Failed to delete user');
    }
  };

  const openAddModal = () => {
    setIsEditMode(false);
    setFormData({ name: '', email: '', mobileNumber: '', password: '', role: 'user' });
    setShowModal(true);
  };

  const openEditModal = (user) => {
    setIsEditMode(true);
    setSelectedUserId(user._id);
    setFormData({ 
      name: user.name || '', 
      email: user.email || '', 
      mobileNumber: user.mobileNumber || '', 
      password: '', 
      role: user.role || 'user' 
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const url = isEditMode 
        ? `http://localhost:5000/api/users/${selectedUserId}` 
        : `http://localhost:5000/api/users`;
        
      const method = isEditMode ? 'PUT' : 'POST';

      const payload = { ...formData };
      if (isEditMode) delete payload.password;

      const response = await fetch(url, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getToken()}`
        },
        body: JSON.stringify(payload)
      });

      // Read as text first so an HTML 404/500 never causes "Unexpected token '<'"
      const rawText = await response.text();
      let data;
      try {
        data = JSON.parse(rawText);
      } catch (parseErr) {
        console.error('Non-JSON response from server:', rawText);
        throw new Error(`Route ${method} ${url} returned ${response.status} (Not Found). Restart backend server!`);
      }

      if (!response.ok) throw new Error(data.message || 'Something went wrong');

      toast.success(isEditMode ? 'User updated successfully!' : 'User created successfully!');
      setShowModal(false);
      fetchUsers();
      
    } catch (error) {
      toast.error(error.message);
    }
  };

  const filteredUsers = users.filter(u => {
    const matchesSearch = 
      u.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.mobileNumber && u.mobileNumber.includes(searchTerm));
    const matchesRole = roleFilter === 'All' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  if (loading) return <div className="p-8 text-center text-gray-500">Loading user controls...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">User & Role Controls</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage permissions, accounts, and access levels ({filteredUsers.length} of {users.length} users)
          </p>
        </div>
        <button 
          onClick={openAddModal}
          className="bg-blue-600 text-white px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-blue-700 transition flex items-center gap-2 shadow-sm"
        >
          <Plus className="w-4 h-4" /> Add New User
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col sm:flex-row justify-between gap-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by name, email, or mobile number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex bg-gray-100 p-1 rounded-lg">
          {['All', 'admin', 'user'].map((role) => (
            <button
              key={role}
              onClick={() => setRoleFilter(role)}
              className={`px-4 py-1.5 rounded-md text-xs font-bold capitalize transition ${
                roleFilter === role ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {role === 'All' ? 'All Roles' : `${role}s`}
            </button>
          ))}
        </div>
      </div>
      
      {/* Data Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500 font-semibold">
                <th className="px-6 py-4">User</th>
                <th className="px-6 py-4">Contact</th>
                <th className="px-6 py-4">Role (Click to Toggle)</th>
                <th className="px-6 py-4">Activity</th>
                <th className="px-6 py-4">Joined Date</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredUsers.map((user) => (
                <tr key={user._id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-sm">
                        {user.name?.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <span className="font-bold text-gray-900 block">
                          {user.name} 
                          {user._id === JSON.parse(localStorage.getItem('user') || '{}')._id && (
                            <span className="ml-1.5 text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-md font-semibold">You</span>
                          )}
                        </span>
                        <span className="text-xs text-gray-400">ID: {user._id.slice(-6)}</span>
                      </div>
                    </div>
                  </td>

                  <td className="px-6 py-4 text-sm text-gray-600">
                    <p className="font-medium text-gray-800">{user.email}</p>
                    {user.mobileNumber && (
                      <p className="text-xs text-gray-400 flex items-center mt-0.5">
                        <Phone className="w-3 h-3 mr-1" /> {user.mobileNumber}
                      </p>
                    )}
                  </td>

                  <td className="px-6 py-4">
                    <button
                      onClick={() => handleQuickRoleToggle(user)}
                      title="Click to switch role between Admin and User"
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold capitalize transition hover:opacity-80 ${
                        user.role === 'admin' 
                          ? 'bg-purple-100 text-purple-800 border border-purple-200' 
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      }`}
                    >
                      {user.role === 'admin' ? <Shield className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                      {user.role}
                    </button>
                  </td>

                  <td className="px-6 py-4 text-xs text-gray-500">
                    <div>Shortlisted: <strong>{user.shortlist?.length || 0}</strong></div>
                    <div>Comparisons: <strong>{user.savedComparisons?.length || 0}</strong></div>
                  </td>

                  <td className="px-6 py-4 text-sm text-gray-500">
                    {new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </td>

                  <td className="px-6 py-4 text-right text-sm font-medium space-x-2">
                    <button 
                      onClick={() => openEditModal(user)} 
                      className="text-blue-600 hover:bg-blue-50 p-2 rounded-lg transition"
                      title="Edit User"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => handleDelete(user._id)} 
                      className="text-red-600 hover:bg-red-50 p-2 rounded-lg transition"
                      title="Delete User"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-gray-400">
                    No users match your search criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- ADD/EDIT MODAL --- */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-lg border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              {isEditMode ? 'Edit User Details' : 'Create New User'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input 
                  type="text" required
                  value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-sm"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                <input 
                  type="email" required
                  value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number</label>
                <input 
                  type="tel" required
                  placeholder="e.g. 9876543210"
                  value={formData.mobileNumber} onChange={(e) => setFormData({...formData, mobileNumber: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-sm"
                />
              </div>

              {!isEditMode && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Temporary Password</label>
                  <input 
                    type="password" required
                    value={formData.password} onChange={(e) => setFormData({...formData, password: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">System Role</label>
                <select 
                  value={formData.role} onChange={(e) => setFormData({...formData, role: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 text-sm bg-white"
                >
                  <option value="user">Standard User</option>
                  <option value="admin">System Admin</option>
                </select>
              </div>

              <div className="flex gap-3 pt-4 border-t mt-6">
                <button 
                  type="button" onClick={() => setShowModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
                >
                  {isEditMode ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminUsers;