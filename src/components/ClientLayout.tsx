import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  BookOpen,
  CreditCard,
  FileText,
  Gift,
  HelpCircle,
  History,
  Home,
  Landmark,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Send,
  Settings,
  Shield,
  Sun,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { NexusLogo } from './NexusLogo.tsx';

const PRIMARY_BOTTOM_TABS = [
  { label: 'Virement', to: '/app/virements', icon: Send },
  { label: 'Retrait', to: '/app/retraits', icon: ArrowUpRight },
  { label: 'Dépôt', to: '/app/depots', icon: ArrowDownLeft },
  { label: 'Prêt', to: '/app/financements', icon: Landmark },
  { label: 'Affiliation', to: '/app/affiliation', icon: Gift },
];

export function ClientLayout({ children }: { children: ReactNode }) {
  const { user, dashboard, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const unreadCount = dashboard?.notifications.filter((n) => !n.isRead).length || 0;

  const secondaryLinks = [
    { label: 'Tableau de bord', to: '/app', icon: Home },
    { label: 'Mes comptes', to: '/app/comptes', icon: Wallet },
    { label: 'Historique', to: '/app/historique', icon: History },
    { label: 'Cartes bancaires', to: '/app/cartes', icon: CreditCard },
    { label: 'Bénéficiaires', to: '/app/beneficiaires', icon: Users },
    {
      label: 'Notifications',
      to: '/app/notifications',
      icon: Bell,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { label: 'Mon profil', to: '/app/profil', icon: User },
    { label: 'Documents', to: '/app/documents', icon: FileText },
    { label: 'Assistance', to: '/app/assistance', icon: MessageSquare },
    { label: 'À propos', to: '/a-propos', icon: BookOpen },
    { label: 'FAQ', to: '/faq', icon: HelpCircle },
    { label: 'Contact', to: '/contact', icon: MessageSquare },
    { label: 'Paramètres', to: '/app/parametres', icon: Settings },
  ];

  const isActive = (path: string) =>
    path === '/app' ? location.pathname === '/app' : location.pathname.startsWith(path);

  const handleLogout = async () => {
    setDrawerOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex bg-[#F3F5F8] text-[#202B3C] dark:bg-[#071A33] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 flex-col shrink-0 bg-white dark:bg-[#0A1E36] border-r border-slate-200 dark:border-white/10 h-screen sticky top-0">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-white/10">
          <Link to="/app">
            <NexusLogo size="sm" />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <p className="px-3 pb-1 text-xs font-medium text-slate-400 dark:text-slate-500">
            Opérations
          </p>
          {PRIMARY_BOTTOM_TABS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#FF6B00] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="my-3 border-t border-slate-200 dark:border-white/10" />
          <p className="px-3 pb-1 text-xs font-medium text-slate-400 dark:text-slate-500">
            Espace client
          </p>
          {secondaryLinks.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                  active
                    ? 'bg-[#071A33] text-white dark:bg-white/10 dark:text-[#FF8A00] font-medium'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono text-xs font-semibold text-[#FF6B00]">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}

          {user?.adminRole && (
            <Link
              to="/admin"
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-[#FF6B00] hover:bg-[#FF6B00]/10 mt-2"
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span>Console Admin</span>
            </Link>
          )}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-white/10 space-y-1">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (with top-left hamburger on mobile) */}
        <header className="sticky top-0 z-30 h-14 md:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 bg-white/92 dark:bg-[#071A33]/92 backdrop-blur-md border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Ouvrir le menu latéral"
              className="md:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-lg text-[#071A33] dark:text-white hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/app" className="md:hidden">
              <NexusLogo size="sm" variant="full" />
            </Link>
            <div className="hidden md:block text-sm text-slate-500 dark:text-slate-400 truncate">
              Espace démonstration <span aria-hidden="true">·</span>{' '}
              <span className="font-medium text-[#071A33] dark:text-white">
                {user?.firstName} {user?.lastName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Changer de thème"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/app/notifications"
              aria-label="Notifications"
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 text-[10px] font-mono font-bold text-white bg-[#FF6B00] rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Slide-Over Hamburger Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw] bg-white dark:bg-[#071A33] h-full flex flex-col border-r border-slate-200 dark:border-white/10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-white/10">
              <NexusLogo size="sm" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fermer le menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 py-3 border-b border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400">
              <p className="font-semibold text-sm text-[#071A33] dark:text-white">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="font-mono mt-0.5">{user?.clientId}</p>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
              {secondaryLinks.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm ${
                      active
                        ? 'bg-[#FF6B00]/15 text-[#FF6B00] font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="font-mono text-xs font-semibold text-[#FF6B00]">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
              {user?.adminRole && (
                <Link
                  to="/admin"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold text-[#FF6B00]"
                >
                  <Shield className="w-4 h-4" />
                  <span>Console Admin</span>
                </Link>
              )}
            </nav>
            <div className="p-3 border-t border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
              >
                <LogOut className="w-4 h-4" />
                <span>Déconnexion</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Fixed Mobile Bottom Navigation Bar (5 core actions) */}
      <nav
        aria-label="Actions principales"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 grid grid-cols-5 items-center bg-white/95 dark:bg-[#071A33]/95 backdrop-blur-md border-t border-slate-200 dark:border-white/10"
      >
        {PRIMARY_BOTTOM_TABS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                active
                  ? 'text-[#FF6B00]'
                  : 'text-slate-500 dark:text-slate-400 hover:text-[#071A33] dark:hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium whitespace-nowrap">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
