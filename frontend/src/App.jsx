
import React, { useState, useEffect } from 'react';

import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';

import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';

import Login from './pages/Login';
import Register from './pages/Register';
import UserDashboard from './pages/UserDashboard';
import PaymentHistory from './pages/PaymentHistory';
import FinancialDetails from './pages/FinancialDetails';
import Messages from './pages/Messages';
import Profile from './pages/Profile';
import Help from './pages/Help';
import HomeSelector from './pages/HomeSelector';
import SavingsDashboard from './pages/SavingsDashboard';
import LoansDashboard from './pages/LoansDashboard';
import StorageSpace from './pages/StorageSpace';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import MemberManagement from './pages/admin/MemberManagement';
import PaymentManagement from './pages/admin/PaymentManagement';
import Reports from './pages/admin/Reports';
import Settings from './pages/admin/Settings';
import LoanManagement from './pages/admin/LoanManagement';
import AdminSavingsDashboard from './pages/admin/AdminSavingsDashboard';


function MainApp() {
  const { user, token, loading, isAdmin } = useAuth();

  const [isRegistering, setIsRegistering] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentTab, setCurrentTab] = useState('home');

  // Set default tab based on user role
  useEffect(() => {
    if (user) {
      if (user.role === 'admin') {
        setCurrentTab('admin-dashboard');
      } else {
        setCurrentTab('home');
      }
    }
  }, [user]);

  // Loading screen
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Unauthenticated screen
  if (!token || !user) {
    if (isRegistering) {
      return (
        <Register
          onGoToLogin={() => setIsRegistering(false)}
        />
      );
    }

    return (
      <Login
        onGoToRegister={() => setIsRegistering(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">

      <Navbar
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
      />

      <div className="flex-1 flex max-w-7xl w-full mx-auto">

        <Sidebar
          currentTab={currentTab}
          setTab={setCurrentTab}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 overflow-y-auto">

          {/* ================= MEMBER PAGES ================= */}

          {currentTab === 'home' && (
            <HomeSelector setTab={setCurrentTab} />
          )}

          {currentTab === 'savings' && (
            <SavingsDashboard setTab={setCurrentTab} />
          )}

          {currentTab === 'loans' && (
            <LoansDashboard setTab={setCurrentTab} />
          )}

          {/* Personal Storage - Members Only */}
          {!isAdmin && currentTab === 'storage' && (
            <StorageSpace />
          )}

          {currentTab === 'history' && (
            <PaymentHistory />
          )}

          {currentTab === 'financial' && (
            <FinancialDetails />
          )}

          {currentTab === 'messages' && (
            <Messages />
          )}

          {currentTab === 'notifications' && (
            <UserDashboard setTab={setCurrentTab} />
          )}

          {currentTab === 'profile' && (
            <Profile />
          )}

          {currentTab === 'help' && (
            <Help setTab={setCurrentTab} />
          )}


          {/* ================= ADMIN PAGES ================= */}

          {isAdmin && currentTab === 'admin-dashboard' && (
            <AdminDashboard setTab={setCurrentTab} />
          )}

          {isAdmin && currentTab === 'admin-members' && (
            <MemberManagement />
          )}

          {isAdmin && currentTab === 'admin-payments' && (
            <PaymentManagement />
          )}

          {isAdmin && currentTab === 'admin-savings' && (
            <AdminSavingsDashboard />
          )}

          {isAdmin && currentTab === 'admin-loans' && (
            <LoanManagement />
          )}

          {isAdmin && currentTab === 'admin-messages' && (
            <Messages />
          )}

          {isAdmin && currentTab === 'admin-reports' && (
            <Reports />
          )}

          {isAdmin && currentTab === 'admin-settings' && (
            <Settings />
          )}

        </main>
      </div>
    </div>
  );
}


export default function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <MainApp />
      </LanguageProvider>
    </AuthProvider>
  );
}
