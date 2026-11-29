import React, { useState } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { ForcePasswordChangeModal } from './components/ForcePasswordChangeModal';
import { NetworkStatusBanner } from './components/NetworkStatusBanner';

import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Customers } from './pages/Customers';
import { Repairs } from './pages/Repairs';
import { Inventory } from './pages/Inventory';
import { Billing } from './pages/Billing';
import { Expenses } from './pages/Expenses';
import { WhatsAppLogs } from './pages/WhatsAppLogs';
import { ContactImport } from './pages/ContactImport';
import { Campaigns } from './pages/Campaigns';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';

const ProtectedLayout: React.FC = () => {
  const { user, loading } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (loading) {
    return (
      <div className="h-screen w-screen bg-cmc-dark flex items-center justify-center text-cmc-muted text-sm">
        Loading CMC Repair CRM...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="h-screen w-screen bg-cmc-dark text-cmc-text flex flex-col overflow-hidden transition-colors duration-150">
      <NetworkStatusBanner />
      <ForcePasswordChangeModal />
      <Header onMenuToggle={() => setMobileMenuOpen(prev => !prev)} />
      <div className="flex flex-1 min-h-0 relative overflow-hidden">
        <Sidebar mobileOpen={mobileMenuOpen} onMobileClose={() => setMobileMenuOpen(false)} />
        <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-2.5 sm:p-4 md:p-6 pb-24 md:pb-6">
          <div className="max-w-7xl mx-auto w-full">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/customers" element={<Customers />} />
              <Route path="/repairs" element={<Repairs />} />
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/billing" element={<Billing />} />
              <Route path="/expenses" element={<Expenses />} />
              <Route path="/whatsapp-logs" element={<WhatsAppLogs />} />
              <Route path="/campaigns" element={<Campaigns />} />
              <Route path="/contacts-import" element={<ContactImport />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </div>
      <MobileNav onMoreClick={() => setMobileMenuOpen(prev => !prev)} isMoreOpen={mobileMenuOpen} />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <HashRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/*" element={<ProtectedLayout />} />
          </Routes>
        </HashRouter>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
