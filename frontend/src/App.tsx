import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';

// Pages
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DonorDashboard } from './pages/DonorDashboard';
import { NGODashboard } from './pages/NGODashboard';
import { VolunteerDashboard } from './pages/VolunteerDashboard';
import { KarnatakaMapPage } from './pages/KarnatakaMapPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { DeliveryPartnerDashboard } from './pages/DeliveryPartnerDashboard';
import { ExploreNGOsPage } from './pages/ExploreNGOsPage';
import { LiveDonationsPage } from './pages/LiveDonationsPage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { CertificateVerificationPage } from './pages/CertificateVerificationPage';
import { FreshCheckAIPage } from './pages/FreshCheckAIPage';
import { ImpactPage } from './pages/ImpactPage';
import { RescueAIChatbot } from './components/chat/RescueAIChatbot';

// Protected Route Component
const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  allowedRoles?: string[];
}> = ({ children, allowedRoles }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface dark:bg-dark-bg">
        <div className="w-8 h-8 border-4 border-secondary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role) && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <Router>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <NotificationProvider>
              <div className="min-h-screen flex flex-col bg-surface dark:bg-dark-bg text-charcoal dark:text-dark-text transition-colors duration-200">
                <Navbar />
                <main className="flex-1">
                <Routes>
                  {/* Public Routes */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/map" element={<KarnatakaMapPage />} />
                  <Route path="/explore-ngos" element={<ExploreNGOsPage />} />
                  <Route path="/live-donations" element={<LiveDonationsPage />} />
                  <Route path="/impact" element={<ImpactPage />} />
                  <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/freshcheck" element={<FreshCheckAIPage />} />
                <Route path="/verify-certificate" element={<CertificateVerificationPage />} />
                <Route path="/verify-certificate/:certNumber" element={<CertificateVerificationPage />} />

                {/* Protected Role Portals */}
                <Route path="/donor" element={<Navigate to="/donor/dashboard" replace />} />
                <Route
                  path="/donor/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['donor']}>
                      <DonorDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="/ngo" element={<Navigate to="/ngo/dashboard" replace />} />
                <Route
                  path="/ngo/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['ngo']}>
                      <NGODashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="/volunteer" element={<Navigate to="/volunteer/dashboard" replace />} />
                <Route
                  path="/volunteer/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['volunteer']}>
                      <VolunteerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                <Route
                  path="/admin/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="/delivery-partner" element={<Navigate to="/delivery-partner/dashboard" replace />} />
                <Route
                  path="/delivery-partner/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['delivery_partner']}>
                      <DeliveryPartnerDashboard />
                    </ProtectedRoute>
                  }
                />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />

              {/* Floating RescueAI Intelligent Assistant */}
              <RescueAIChatbot />
            </div>
            </NotificationProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </Router>
  );
};

export default App;
