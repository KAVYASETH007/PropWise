import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Compass, 
  Sparkles, 
  Building2, 
  Heart, 
  GitCompare, 
  LogIn, 
  LayoutDashboard, 
  Bot, 
  LogOut, 
  User, 
  ChevronDown,
  Inbox,
  ShieldAlert // <-- Added Admin Icon
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  
  const [isProfileOpen, setIsProfileOpen] = useState(false); 

  const handleLogout = () => {
    logout();
    setIsProfileOpen(false);
    navigate('/login'); 
  };

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          
          <Link to="/" className="flex items-center space-x-2">
            <span className="bg-blue-600 text-white p-2 rounded-lg font-bold text-xl">PW</span>
            <div>
              <span className="text-xl font-bold text-gray-900 tracking-tight block leading-tight">PropWise</span>
              <span className="text-[9px] text-blue-600 font-bold tracking-wider uppercase block">AI Decision Support Platform</span>
            </div>
          </Link>

          <div className="hidden lg:flex items-center space-x-5">
            <Link to="/emerging-areas" className="flex items-center text-sm font-medium text-gray-700 hover:text-blue-600 transition">
              <Compass className="w-4 h-4 mr-1 text-emerald-600" /> Emerging
            </Link>
            <Link to="/upcoming-areas" className="flex items-center text-sm font-medium text-gray-700 hover:text-blue-600 transition">
              <Sparkles className="w-4 h-4 mr-1 text-amber-500" /> Upcoming
            </Link>
            <Link to="/properties" className="flex items-center text-sm font-medium text-gray-700 hover:text-blue-600 transition">
              <Building2 className="w-4 h-4 mr-1 text-gray-500" /> Properties
            </Link>
            <Link to="/compare-areas" className="flex items-center text-sm font-medium text-emerald-700 hover:text-emerald-800 transition">
              <GitCompare className="w-4 h-4 mr-1 text-emerald-600" /> Compare Areas
            </Link>
            <Link to="/compare-properties" className="flex items-center text-sm font-medium text-purple-700 hover:text-purple-800 transition">
              <GitCompare className="w-4 h-4 mr-1 text-purple-600" /> Compare Properties
            </Link>
            <Link to="/ai-consultant" className="flex items-center text-sm font-medium text-blue-600 hover:text-blue-700 transition">
              <Bot className="w-4 h-4 mr-1 text-blue-600" /> AI
            </Link>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3">
            
            {/* ---> NEW: Quick Admin Panel Button (Only visible if user is Admin) <--- */}
            {user && user.role === 'admin' && (
              <Link 
                to="/admin" 
                className="flex items-center px-3 py-2 text-sm font-bold text-purple-700 bg-purple-100 hover:bg-purple-200 border border-purple-200 rounded-lg transition shadow-sm"
              >
                <ShieldAlert className="w-4 h-4 mr-1.5 text-purple-700" /> Admin Panel
              </Link>
            )}

            {/* Inbox Button (Only visible if logged in) */}
            {user && (
              <Link to="/inbox" className="flex items-center px-3 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition">
                <Inbox className="w-4 h-4 mr-1 text-emerald-600" /> Inbox
              </Link>
            )}

            {/* Keep Shortlist outside for quick access */}
            <Link to="/shortlist" className="flex items-center px-3 py-2 text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition">
              <Heart className="w-4 h-4 mr-1 text-blue-600" /> Shortlist
            </Link>

            {user ? (
              <div className="relative ml-2 border-l border-gray-200 pl-3">
                
                <button 
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="flex items-center space-x-1 px-3 py-2 text-sm font-bold text-gray-700 hover:bg-gray-100 rounded-lg transition focus:outline-none"
                >
                  <User className="w-4 h-4 text-gray-500" />
                  <span className="capitalize">Hi, {user.name.split(' ')[0]}</span>
                  <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${isProfileOpen ? 'rotate-180' : ''}`} />
                </button>

                {isProfileOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-xl shadow-lg py-2 z-50 flex flex-col">
                    
                    {/* Admin Portal Link Inside Dropdown (if Admin) */}
                    {user.role === 'admin' && (
                      <Link 
                        to="/admin" 
                        onClick={() => setIsProfileOpen(false)}
                        className="flex items-center px-4 py-2.5 text-sm font-bold text-purple-700 hover:bg-purple-50 transition"
                      >
                        <ShieldAlert className="w-4 h-4 mr-2 text-purple-600" /> 
                        Admin Workspace
                      </Link>
                    )}

                    {/* Dashboard Link Inside Menu */}
                    <Link 
                      to="/dashboard" 
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
                    >
                      <LayoutDashboard className="w-4 h-4 mr-2 text-gray-500" /> 
                      My Dashboard
                    </Link>

                    <div className="h-px bg-gray-100 my-1"></div>

                    {/* Logout Button Inside Menu */}
                    <button 
                      onClick={handleLogout}
                      className="flex items-center w-full text-left px-4 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 transition"
                    >
                      <LogOut className="w-4 h-4 mr-2" /> 
                      Logout
                    </button>

                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="flex items-center px-3 py-2 text-sm font-medium text-white bg-gray-900 hover:bg-blue-600 rounded-lg transition ml-2 border-l border-gray-200 pl-3">
                <LogIn className="w-4 h-4 mr-1" /> Login
              </Link>
            )}
          </div>

        </div>
      </div>
    </nav>
  );
}