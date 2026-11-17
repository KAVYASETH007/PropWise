import React from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast'; 
import { GoogleOAuthProvider } from '@react-oauth/google';

// --- Layout & Route Guard Components ---
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AdminLayout from './components/admin/AdminLayout'; 
import AdminRoute from './components/admin/AdminRoute'; 
import ProtectedRoute from './components/ProtectedRoute'; 

// --- Public Pages ---
import HomePage from './pages/HomePage';
import EmergingAreas from './pages/EmergingAreas';
import UpcomingAreas from './pages/UpcomingAreas';
import AreaDetails from './pages/AreaDetails';
import Properties from './pages/Properties';
import PropertyDetails from './pages/PropertyDetails';
import ComparePage from './pages/ComparePage';
import CompareAreas from './pages/CompareAreas';
import Login from './pages/Login';
import Register from './pages/Register';
import Signup from './pages/Signup';
import ShortlistPage from './pages/ShortlistPage';
import AiConsultant from './pages/AiConsultant';
import AreaIntelligence from './pages/AreaIntelligence';
import Inbox from './pages/Inbox';

// --- Protected User Pages ---
import Dashboard from './pages/Dashboard';
import AddProperty from './pages/AddProperty';
import EditProperty from './pages/EditProperty';
import SavedComparisons from './pages/SavedComparisons';

// --- Protected Admin Pages ---
import AdminDashboard from './pages/AdminDashboard'; 
import AdminUsers from './pages/AdminUsers'; 
import AdminProperties from './pages/AdminProperties'; 
import AdminInquiries from './pages/AdminInquiries';
import AdminAreas from './pages/AdminAreas';
import { 
  AdminReports, 
  AdminAiControl, 
  AdminPlatformSettings 
} from './pages/AdminControls';

const AppContent = () => {
  const location = useLocation();
  
  // Check if the current URL starts with '/admin'
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <div className="flex flex-col min-h-screen">
      
      {/* Only show the global Navbar if we are NOT on an admin page */}
      {!isAdminRoute && <Navbar />}
      
      {/* Global Toast Notification Provider */}
      <Toaster position="bottom-right" toastOptions={{ duration: 4000 }} />
      
      <main className="flex-grow">
        <Routes>
          
          {/* 🟢 PUBLIC ROUTES (Anyone can view these) */}
          <Route path="/" element={<HomePage />} />
          <Route path="/emerging-areas" element={<EmergingAreas />} />
          <Route path="/upcoming-areas" element={<UpcomingAreas />} />
          <Route path="/area/:id" element={<AreaDetails />} />
          <Route path="/properties" element={<Properties />} />
          <Route path="/property/:id" element={<PropertyDetails />} />
          <Route path="/compare-areas" element={<CompareAreas />} />
          <Route path="/compare-properties" element={<ComparePage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/ai-consultant" element={<AiConsultant />} />
          <Route path="/area-intelligence" element={<AreaIntelligence />} />
          <Route path="/inbox" element={<Inbox />} />
          <Route path="/shortlist" element={<ShortlistPage />} />
          <Route path="/saved-comparisons" element={<SavedComparisons />} />

          {/* 🔴 PROTECTED USER ROUTES (Requires Login) */}
          <Route 
            path="/dashboard" 
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/add-property" 
            element={
              <ProtectedRoute>
                <AddProperty />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/edit-property/:id" 
            element={
              <ProtectedRoute>
                <EditProperty />
              </ProtectedRoute>
            } 
          />

          {/* 🟣 PROTECTED ADMIN ROUTES (Requires Login + Admin Role) */}
          
          {/* 1. Main Dashboard / Operational Overview */}
          <Route 
            path="/admin" 
            element={
              <AdminRoute>
                <AdminLayout>
                  <AdminDashboard />
                </AdminLayout>
              </AdminRoute>
            } 
          />
          
          {/* 2. Users Management Tab */}
          <Route 
            path="/admin/users" 
            element={
              <AdminRoute>
                <AdminLayout>
                  <AdminUsers />
                </AdminLayout>
              </AdminRoute>
            } 
          />

          {/* 3. Properties Management Tab */}
          <Route 
            path="/admin/properties" 
            element={
              <AdminRoute>
                <AdminLayout>
                  <AdminProperties />
                </AdminLayout>
              </AdminRoute>
            } 
          />

          {/* 4. Inquiries & Leads Tab */}
          <Route 
            path="/admin/inquiries" 
            element={
              <AdminRoute>
                <AdminLayout>
                  <AdminInquiries />
                </AdminLayout>
              </AdminRoute>
            } 
          />

          {/* 5. Area Intelligence Tab */}
          <Route 
            path="/admin/areas" 
            element={
              <AdminRoute>
                <AdminLayout>
                  <AdminAreas />
                </AdminLayout>
              </AdminRoute>
            } 
          />

          {/* 6. User Reports Tab */}
          <Route 
            path="/admin/reports" 
            element={
              <AdminRoute>
                <AdminLayout>
                  <AdminReports />
                </AdminLayout>
              </AdminRoute>
            } 
          />

          {/* 7. AI Control Tab */}
          <Route 
            path="/admin/ai-settings" 
            element={
              <AdminRoute>
                <AdminLayout>
                  <AdminAiControl />
                </AdminLayout>
              </AdminRoute>
            } 
          />

          {/* 8. Platform Controls Tab */}
          <Route 
            path="/admin/settings" 
            element={
              <AdminRoute>
                <AdminLayout>
                  <AdminPlatformSettings />
                </AdminLayout>
              </AdminRoute>
            } 
          />

          {/* Catch-all fallback for any unknown /admin/* URL */}
          <Route 
            path="/admin/*" 
            element={
              <AdminRoute>
                <AdminLayout>
                  <AdminDashboard />
                </AdminLayout>
              </AdminRoute>
            } 
          />
          
        </Routes>
      </main>

      {/* Only show the global Footer if we are NOT on an admin page */}
      {!isAdminRoute && <Footer />}

    </div>
  );
};

export default function App() {
  return (
    <GoogleOAuthProvider clientId="106665184704-k85a9urv8ddegujcclvfpkdj8fvbe69q.apps.googleusercontent.com">
      <Router>
        <AppContent />
      </Router>
    </GoogleOAuthProvider>
  );
}