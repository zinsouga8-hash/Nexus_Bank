import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { AboutPage, ContactPage, FaqPage } from './pages/InstitutionalPages.tsx';
import { LoginPage, RegisterPage } from './pages/AuthPages.tsx';
import {
  AccountsPage,
  BeneficiariesPage,
  ClientDashboardPage,
  DepositsPage,
  TransfersPage,
  WithdrawalsPage,
} from './pages/client/ClientCorePages.tsx';
import {
  AffiliatePage,
  CardsPage,
  DocumentsPage,
  HistoryPage,
  LoansPage,
  NotificationsPage,
  ProfileSettingsPage,
  SupportPage,
} from './pages/client/ClientFeaturePages.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

function RequireClient({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F5F8] dark:bg-[#071A33] text-sm text-slate-500">
        Chargement...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/connexion" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/a-propos" element={<AboutPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/connexion" element={<LoginPage />} />
            <Route path="/inscription" element={<RegisterPage />} />

            {/* Client authenticated routes */}
            <Route path="/app" element={<RequireClient><ClientDashboardPage /></RequireClient>} />
            <Route path="/app/comptes" element={<RequireClient><AccountsPage /></RequireClient>} />
            <Route path="/app/depots" element={<RequireClient><DepositsPage /></RequireClient>} />
            <Route path="/app/retraits" element={<RequireClient><WithdrawalsPage /></RequireClient>} />
            <Route path="/app/virements" element={<RequireClient><TransfersPage /></RequireClient>} />
            <Route path="/app/beneficiaires" element={<RequireClient><BeneficiariesPage /></RequireClient>} />
            <Route path="/app/cartes" element={<RequireClient><CardsPage /></RequireClient>} />
            <Route path="/app/financements" element={<RequireClient><LoansPage /></RequireClient>} />
            <Route path="/app/affiliation" element={<RequireClient><AffiliatePage /></RequireClient>} />
            <Route path="/app/historique" element={<RequireClient><HistoryPage /></RequireClient>} />
            <Route path="/app/notifications" element={<RequireClient><NotificationsPage /></RequireClient>} />
            <Route path="/app/profil" element={<RequireClient><ProfileSettingsPage mode="profile" /></RequireClient>} />
            <Route path="/app/parametres" element={<RequireClient><ProfileSettingsPage mode="settings" /></RequireClient>} />
            <Route path="/app/documents" element={<RequireClient><DocumentsPage /></RequireClient>} />
            <Route path="/app/assistance" element={<RequireClient><SupportPage /></RequireClient>} />

            {/* Admin route */}
            <Route path="/admin" element={<AdminPage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
