import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { NexusLogo } from './NexusLogo.tsx';

export function PublicLayout({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { label: 'Accueil', to: '/' },
    { label: 'Services', to: '/#services' },
    { label: 'À propos', to: '/a-propos' },
    { label: 'FAQ', to: '/faq' },
    { label: 'Contact', to: '/contact' },
  ];

  const handleNavClick = (to: string) => {
    setMenuOpen(false);
    if (to.startsWith('/#') && location.pathname === '/') {
      const id = to.slice(2);
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F8] text-[#202B3C] dark:bg-[#071A33] dark:text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-[#071A33]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Ouvrir le menu"
              className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#071A33] dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link to="/" className="shrink-0">
              <NexusLogo />
            </Link>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => handleNavClick(item.to)}
                className="whitespace-nowrap shrink-0 hover:text-[#071A33] dark:hover:text-white transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <Link
                to={user.adminRole ? '/admin' : '/app'}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white whitespace-nowrap shrink-0 transition-colors"
              >
                Mon espace
              </Link>
            ) : (
              <>
                <Link
                  to="/connexion"
                  className="hidden sm:inline-flex px-3.5 py-2 text-sm font-medium text-[#071A33] dark:text-white hover:text-[#FF6B00] dark:hover:text-[#FF8A00] whitespace-nowrap shrink-0 transition-colors"
                >
                  Connexion
                </Link>
                <Link
                  to="/inscription"
                  className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white whitespace-nowrap shrink-0 transition-colors"
                >
                  Ouvrir un compte
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile Drawer */}
        {menuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#071A33] px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => handleNavClick(item.to)}
                className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#071A33] dark:text-white hover:bg-slate-100 dark:hover:bg-white/10"
              >
                {item.label}
              </Link>
            ))}
            {!user && (
              <Link
                to="/connexion"
                onClick={() => setMenuOpen(false)}
                className="block py-2.5 px-3 rounded-lg text-sm font-semibold text-[#FF6B00] hover:bg-[#FF6B00]/10"
              >
                Connexion
              </Link>
            )}
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-[#071A33] text-slate-300 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2 space-y-4">
            <NexusLogo tone="dark" />
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              Néobanque digitale internationale conçue pour simplifier la gestion de vos finances au quotidien. Environnement de démonstration sans fonds réels ni transfert bancaire effectif.
            </p>
            <p className="text-xs text-slate-500">
              Aucune carte affichée n’est utilisable auprès de commerçants réels.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Navigation</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li><Link to="/" className="hover:text-white transition-colors">Accueil</Link></li>
              <li><Link to="/a-propos" className="hover:text-white transition-colors">À propos</Link></li>
              <li><Link to="/faq" className="hover:text-white transition-colors">FAQ</Link></li>
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Accès rapide</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li><Link to="/connexion" className="hover:text-white transition-colors">Espace client</Link></li>
              <li><Link to="/inscription" className="hover:text-white transition-colors">Ouvrir un compte</Link></li>
              <li><Link to="/admin" className="hover:text-white transition-colors">Administration</Link></li>
              <li><span className="text-slate-500">Support : support@nexusbank-demo.local</span></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} NEXUS BANK · Plateforme de démonstration</span>
            <span>Confidentialité · Conditions d’utilisation · Mentions démo</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
