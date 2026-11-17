import React, { useContext } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';

const AdminLayout = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useContext(AuthContext);

  // Sidebar navigation links tailored for PropWise
  const navItems = [
    { name: 'Dashboard', path: '/admin', icon: '📊' },
    { name: 'Users & roles', path: '/admin/users', icon: '👥' },
    { name: 'Properties', path: '/admin/properties', icon: '🏢' },
    { name: 'Inquiries & Leads', path: '/admin/inquiries', icon: '💬' },
    { name: 'Area Intelligence', path: '/admin/areas', icon: '🗺️' },
    { name: 'User Reports', path: '/admin/reports', icon: '⚠️' },
    { name: 'AI Control', path: '/admin/ai-settings', icon: '🤖' },
    { name: 'Platform Controls', path: '/admin/settings', icon: '⚙️' },
  ];

  // Logout Logic
  const handleLogout = () => {
    if (logout) logout();
    localStorage.removeItem('token');
    localStorage.removeItem('propwise_token');
    localStorage.removeItem('user');
    
    navigate('/login');
    window.location.reload();
  };

  const adminName = user?.name || 'Admin';
  const adminInitial = adminName.charAt(0).toUpperCase();

  return (
    <div className="flex h-screen bg-gray-50 font-sans">
      
      {/* LEFT SIDEBAR */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col fixed h-full z-10">
        
        {/* Brand Header */}
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <Link to="/admin" className="flex items-center gap-3">
            <div className="bg-blue-600 text-white font-bold p-2 rounded">PW</div>
            <div>
              <h2 className="font-bold text-gray-800 leading-tight">PropWise</h2>
              <p className="text-xs text-gray-500">Admin Panel</p>
            </div>
          </Link>
        </div>

        {/* Navigation Links */}
        <div className="p-4 overflow-y-auto flex-grow">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">Workspace</p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.name}
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                    isActive 
                      ? 'bg-gray-900 text-white font-medium' 
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  <span>{item.icon}</span>
                  <span className="text-sm">{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Actions: Back to Main Site + Logout */}
        <div className="p-4 border-t border-gray-200 mt-auto space-y-1">
          <Link 
            to="/"
            className="w-full flex items-center gap-3 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-md transition-colors font-medium"
          >
            <span>🌐</span>
            <span className="text-sm">Back to Main Site</span>
          </Link>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 text-red-600 hover:bg-red-50 rounded-md transition-colors font-medium"
          >
            <span>🚪</span>
            <span className="text-sm">Logout</span>
          </button>
        </div>

      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 ml-64 flex flex-col h-full">
        
        {/* TOP BAR */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-8 sticky top-0 z-10">
          <div className="flex items-center text-gray-500 gap-2 uppercase tracking-wide text-xs font-bold">
            <span>Admin</span>
            <span>•</span>
            <span>{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative">
              <span className="absolute left-3 top-2 text-gray-400">🔍</span>
              <input 
                type="text" 
                placeholder="Search complete admin system..." 
                className="pl-9 pr-4 py-2 bg-gray-100 border-transparent rounded-full text-sm focus:border-blue-500 focus:bg-white focus:ring-0 w-72"
              />
            </div>
            <button className="text-gray-500 hover:text-gray-700">🔔</button>
            <div className="flex items-center gap-2 border-l pl-6">
              <div className="text-right">
                <p className="text-sm font-bold text-gray-800 leading-none capitalize">{adminName}</p>
                <p className="text-xs text-gray-500">System Admin</p>
              </div>
              <div className="w-10 h-10 bg-gray-900 text-white rounded-full flex items-center justify-center font-bold">
                {adminInitial}
              </div>
            </div>
          </div>
        </header>

        {/* PAGE CONTENT GOES HERE */}
        <main className="p-8 overflow-y-auto bg-gray-50 flex-grow">
          {children}
        </main>

      </div>
    </div>
  );
};

export default AdminLayout;