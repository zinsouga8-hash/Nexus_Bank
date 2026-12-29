import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CreditCard,
  Gift,
  Landmark,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageSquare,
  Moon,
  Search,
  Shield,
  Sun,
  Users,
  Wallet,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { NexusLogo } from '../components/NexusLogo.tsx';
import { StatusText } from '../components/StatusText.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { formatMoney } from '../../shared/validation.ts';
import {
  ROLE_LABELS,
  type AdminRoleCode,
  type AffiliateSettings,
  type AuditLogRecord,
  type Currency,
  type DepositRecord,
  type EmailPreviewRecord,
  type LoanApplicationRecord,
  type ReferralRewardRecord,
  type SupportMessageRecord,
  type VirtualCardRecord,
  type WithdrawalRecord,
} from '../../shared/types.ts';

type AdminTab =
  | 'overview'
  | 'clients'
  | 'deposits'
  | 'withdrawals'
  | 'cards'
  | 'loans'
  | 'affiliate'
  | 'support'
  | 'admins'
  | 'audit';

interface AdminOverviewData {
  kpis: {
    totalClients: number;
    activeClients: number;
    newSignups7d: number;
    pendingDeposits: number;
    pendingWithdrawals: number;
    totalTransactions: number;
    totalCards: number;
    loanApplications: number;
    totalReferrals: number;
    totalBonusGenerated: number;
  };
  clients: Array<{
    id: string;
    clientId: string;
    firstName: string;
    lastName: string;
    email: string;
    country: string;
    status: string;
    accountBalance: number;
    currency: Currency;
    demoAccountNumber: string;
  }>;
  deposits: Array<DepositRecord & { clientEmail: string; clientName: string }>;
  withdrawals: Array<WithdrawalRecord & { clientEmail: string; clientName: string }>;
  cards: Array<VirtualCardRecord & { clientEmail: string }>;
  loans: LoanApplicationRecord[];
  rewards: Array<ReferralRewardRecord & { referrerEmail: string }>;
  affiliateSettings: AffiliateSettings;
  supportMessages: SupportMessageRecord[];
  adminUsers: Array<{ id: string; userId: string; roleCode: AdminRoleCode; email: string; fullName: string; active: boolean }>;
  auditLogs: AuditLogRecord[];
  emailLogs: EmailPreviewRecord[];
}

export function AdminPage() {
  const { user, login, bootstrapAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Setup / Login forms
  const [setupForm, setSetupForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });

  // Affiliate settings form
  const [affForm, setAffForm] = useState<AffiliateSettings | null>(null);
  const [newAdminForm, setNewAdminForm] = useState({ email: '', roleCode: 'ops_manager' as AdminRoleCode });

  const loadBootstrap = useCallback(async () => {
    try {
      const status = await apiFetch<{ needsSetup: boolean }>('/api/admin/bootstrap-status');
      setNeedsSetup(status.needsSetup);
    } catch {
      setNeedsSetup(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiFetch<AdminOverviewData>('/api/admin/overview');
      setData(res);
      setAffForm(res.affiliateSettings);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur chargement admin.');
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    if (user?.adminRole) {
      void loadOverview();
    }
  }, [user?.adminRole, loadOverview]);

  const handleBootstrap = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await bootstrapAdmin(setupForm);
      setNeedsSetup(false);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Configuration impossible.');
    }
  };

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const u = await login(loginForm.email, loginForm.password);
      if (!u.adminRole) {
        setError('Ce compte ne dispose pas des droits administrateur.');
        return;
      }
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion refusée.');
    }
  };

  const notify = (text: string) => {
    setNotice(text);
    setTimeout(() => setNotice(null), 3000);
  };

  if (needsSetup === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F5F8] dark:bg-[#071A33] text-sm text-slate-500">
        Initialisation de la console administrateur...
      </div>
    );
  }

  // First-run Super Admin Setup
  if (needsSetup && !user?.adminRole) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F5F8] dark:bg-[#071A33] px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between">
            <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#FF6B00]">
              <ArrowLeft className="w-4 h-4" />
              <span>Retour</span>
            </Link>
            <NexusLogo size="sm" />
          </div>
          <form
            onSubmit={handleBootstrap}
            className="bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 rounded-2xl p-7 space-y-4"
          >
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#FF6B00]">Configuration initiale unique</p>
              <h1 className="font-display text-2xl font-bold text-[#071A33] dark:text-white">
                Créer le Super Admin
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-300 leading-relaxed">
                Définissez le mot de passe du premier Super Admin. Ce formulaire se verrouille définitivement après validation.
              </p>
            </div>
            {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Prénom" value={setupForm.firstName} onChange={(e) => setSetupForm({ ...setupForm, firstName: e.target.value })} className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
              <input required placeholder="Nom" value={setupForm.lastName} onChange={(e) => setSetupForm({ ...setupForm, lastName: e.target.value })} className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
            </div>
            <input required type="email" placeholder="E-mail Super Admin" value={setupForm.email} onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })} className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
            <input required type="password" minLength={10} placeholder="Mot de passe (min. 10 car.)" value={setupForm.password} onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })} className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
            <input required type="password" minLength={10} placeholder="Confirmer le mot de passe" value={setupForm.confirmPassword} onChange={(e) => setSetupForm({ ...setupForm, confirmPassword: e.target.value })} className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
            <button type="submit" className="w-full py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold">
              Activer le Super Admin
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Admin Sign-In Gate
  if (!user?.adminRole) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F5F8] dark:bg-[#071A33] px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between">
            <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#FF6B00]">
              <ArrowLeft className="w-4 h-4" />
              <span>Accueil</span>
            </Link>
            <NexusLogo size="sm" />
          </div>
          <form
            onSubmit={handleAdminLogin}
            className="bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 rounded-2xl p-7 space-y-4"
          >
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#FF6B00]">Accès réservé</p>
              <h1 className="font-display text-2xl font-bold text-[#071A33] dark:text-white">
                Console Administrateur
              </h1>
            </div>
            {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
            <input required type="email" placeholder="E-mail administrateur" value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
            <input required type="password" placeholder="Mot de passe" value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
            <button type="submit" className="w-full py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold">
              Se connecter
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Vue d’ensemble', icon: LayoutDashboard },
    { id: 'clients', label: 'Clients', icon: Users },
    { id: 'deposits', label: 'Dépôts', icon: Wallet },
    { id: 'withdrawals', label: 'Retraits', icon: Wallet },
    { id: 'cards', label: 'Cartes virtuelles', icon: CreditCard },
    { id: 'loans', label: 'Financements', icon: Landmark },
    { id: 'affiliate', label: 'Affiliation', icon: Gift },
    { id: 'support', label: 'Support', icon: MessageSquare },
    { id: 'admins', label: 'Rôles & Admins', icon: Shield },
    { id: 'audit', label: 'Audit & E-mails', icon: Mail },
  ];

  const chartSeries = data
    ? [
        { name: 'Clients', count: data.kpis.totalClients },
        { name: 'Dépôts att.', count: data.kpis.pendingDeposits },
        { name: 'Retraits att.', count: data.kpis.pendingWithdrawals },
        { name: 'Cartes', count: data.kpis.totalCards },
        { name: 'Prêts', count: data.kpis.loanApplications },
        { name: 'Filleuls', count: data.kpis.totalReferrals },
      ]
    : [];

  return (
    <div className="min-h-screen flex bg-[#F3F5F8] text-[#202B3C] dark:bg-[#071A33] dark:text-slate-100">
      <aside className="hidden md:flex md:w-64 flex-col shrink-0 bg-[#071A33] text-slate-200 border-r border-white/10 h-screen sticky top-0">
        <div className="h-16 px-5 flex items-center border-b border-white/10">
          <NexusLogo tone="dark" size="sm" />
        </div>
        <div className="px-5 py-3 text-xs text-slate-400 border-b border-white/10">
          <p className="font-semibold text-white">{ROLE_LABELS[user.adminRole]}</p>
          <p className="truncate">{user.email}</p>
        </div>
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((it) => {
            const Icon = it.icon;
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => setTab(it.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  tab === it.id
                    ? 'bg-[#FF6B00] text-white font-medium'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{it.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t border-white/10 space-y-1">
          <Link to="/app" className="block px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-white/10">
            Voir l’espace client
          </Link>
          <button type="button" onClick={logout} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-rose-400 hover:bg-white/10">
            <LogOut className="w-4 h-4" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between gap-4 bg-white dark:bg-[#0A1E36] border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="font-display text-lg font-bold text-[#071A33] dark:text-white truncate">
              Administration NEXUS BANK
            </h1>
            {notice && <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{notice}</span>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={toggleTheme} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10">
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button type="button" onClick={loadOverview} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-medium">
              Actualiser
            </button>
          </div>
        </header>

        {/* Mobile tab strip */}
        <div className="md:hidden flex overflow-x-auto gap-1.5 px-4 py-2 bg-white dark:bg-[#0A1E36] border-b border-slate-200 dark:border-white/10">
          {navItems.map((it) => (
            <button
              key={it.id}
              type="button"
              onClick={() => setTab(it.id)}
              className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap ${
                tab === it.id ? 'bg-[#FF6B00] text-white font-semibold' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {it.label}
            </button>
          ))}
        </div>

        <main className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {error && <p className="text-sm font-medium text-rose-600">{error}</p>}

          {!data ? (
            <p className="text-sm text-slate-500">Chargement des données...</p>
          ) : (
            <>
              {tab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    {[
                      { label: 'Clients', val: data.kpis.totalClients },
                      { label: 'Dépôts en attente', val: data.kpis.pendingDeposits },
                      { label: 'Retraits en attente', val: data.kpis.pendingWithdrawals },
                      { label: 'Transactions', val: data.kpis.totalTransactions },
                      { label: 'Bonus générés', val: formatMoney(data.kpis.totalBonusGenerated, 'EUR') },
                    ].map((k) => (
                      <div key={k.label} className="p-4 rounded-xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10">
                        <p className="text-xs text-slate-500">{k.label}</p>
                        <p className="font-mono text-2xl font-bold tabular-nums mt-1">{k.val}</p>
                      </div>
                    ))}
                  </div>
                  <div className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10">
                    <h2 className="font-display text-base font-semibold mb-4">Activité globale (démonstration)</h2>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartSeries}>
                          <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                          <Tooltip
                            contentStyle={{ background: '#071A33', border: 'none', borderRadius: 8, color: '#fff', fontSize: 12 }}
                          />
                          <Bar dataKey="count" fill="#FF6B00" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'clients' && (
                <div className="space-y-4">
                  <div className="relative max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un client..." className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0D2444] text-sm" />
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/10 text-left text-xs text-slate-500">
                          <th className="py-3 px-4">Client</th>
                          <th className="py-3 px-4">Compte démo</th>
                          <th className="py-3 px-4 text-right">Solde démo</th>
                          <th className="py-3 px-4">Statut</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                        {data.clients
                          .filter((c) => `${c.firstName} ${c.lastName} ${c.email}`.toLowerCase().includes(search.toLowerCase()))
                          .map((c) => (
                            <tr key={c.id}>
                              <td className="py-3 px-4">
                                <p className="font-medium">{c.firstName} {c.lastName}</p>
                                <p className="text-xs text-slate-500">{c.email}</p>
                              </td>
                              <td className="py-3 px-4 font-mono text-xs">{c.demoAccountNumber}</td>
                              <td className="py-3 px-4 font-mono text-right">{formatMoney(c.accountBalance, c.currency)}</td>
                              <td className="py-3 px-4"><StatusText status={c.status} /></td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch(`/api/admin/clients/${c.id}/status`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ status: c.status === 'active' ? 'suspended' : 'active' }),
                                    });
                                    await loadOverview();
                                    notify('Statut client mis à jour.');
                                  }}
                                  className="text-xs font-semibold text-[#FF6B00] hover:underline"
                                >
                                  {c.status === 'active' ? 'Suspendre' : 'Réactiver'}
                                </button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === 'deposits' && (
                <div className="rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-white/10 text-left text-xs text-slate-500">
                        <th className="py-3 px-4">Référence</th>
                        <th className="py-3 px-4">Client</th>
                        <th className="py-3 px-4 text-right">Montant</th>
                        <th className="py-3 px-4">Statut</th>
                        <th className="py-3 px-4 text-right">Validation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                      {data.deposits.map((d) => (
                        <tr key={d.id}>
                          <td className="py-3 px-4 font-mono text-xs">{d.reference}</td>
                          <td className="py-3 px-4">{d.clientName}<span className="block text-xs text-slate-500">{d.method}</span></td>
                          <td className="py-3 px-4 font-mono text-right">{formatMoney(d.amount, d.currency)}</td>
                          <td className="py-3 px-4"><StatusText status={d.status} /></td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            {d.status !== 'approved' && d.status !== 'rejected' && (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch(`/api/admin/deposits/${d.id}/review`, {
                                      method: 'POST',
                                      body: JSON.stringify({ action: 'approve' }),
                                    });
                                    await loadOverview();
                                    notify('Dépôt approuvé (idempotent).');
                                  }}
                                  className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium"
                                >
                                  Approuver
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch(`/api/admin/deposits/${d.id}/review`, {
                                      method: 'POST',
                                      body: JSON.stringify({ action: 'info_requested' }),
                                    });
                                    await loadOverview();
                                    notify('Informations demandées.');
                                  }}
                                  className="px-2.5 py-1 rounded border border-amber-500 text-amber-600 text-xs"
                                >
                                  Infos
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch(`/api/admin/deposits/${d.id}/review`, {
                                      method: 'POST',
                                      body: JSON.stringify({ action: 'reject' }),
                                    });
                                    await loadOverview();
                                    notify('Dépôt rejeté.');
                                  }}
                                  className="px-2.5 py-1 rounded bg-rose-600 text-white text-xs"
                                >
                                  Rejeter
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'withdrawals' && (
                <div className="rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-white/10 text-left text-xs text-slate-500">
                        <th className="py-3 px-4">Référence</th>
                        <th className="py-3 px-4">Client</th>
                        <th className="py-3 px-4 text-right">Montant</th>
                        <th className="py-3 px-4">Statut</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                      {data.withdrawals.map((w) => (
                        <tr key={w.id}>
                          <td className="py-3 px-4 font-mono text-xs">{w.reference}</td>
                          <td className="py-3 px-4">{w.clientName}<span className="block text-xs text-slate-500">{w.destinationLabel}</span></td>
                          <td className="py-3 px-4 font-mono text-right">{formatMoney(w.amount, w.currency)}</td>
                          <td className="py-3 px-4"><StatusText status={w.status} /></td>
                          <td className="py-3 px-4 text-right space-x-2">
                            {w.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch(`/api/admin/withdrawals/${w.id}/review`, {
                                      method: 'POST',
                                      body: JSON.stringify({ action: 'approve' }),
                                    });
                                    await loadOverview();
                                    notify('Retrait de démonstration validé.');
                                  }}
                                  className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs"
                                >
                                  Valider
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch(`/api/admin/withdrawals/${w.id}/review`, {
                                      method: 'POST',
                                      body: JSON.stringify({ action: 'reject' }),
                                    });
                                    await loadOverview();
                                    notify('Retrait rejeté.');
                                  }}
                                  className="px-2.5 py-1 rounded bg-rose-600 text-white text-xs"
                                >
                                  Rejeter
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'cards' && (
                <div className="rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-white/10 text-left text-xs text-slate-500">
                        <th className="py-3 px-4">Client</th>
                        <th className="py-3 px-4">Carte</th>
                        <th className="py-3 px-4 text-right">Solde démo</th>
                        <th className="py-3 px-4">Statut</th>
                        <th className="py-3 px-4 text-right">Contrôles</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                      {data.cards.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 px-4 text-xs">{c.clientEmail}</td>
                          <td className="py-3 px-4 font-mono text-xs">{c.tier.toUpperCase()} · {c.maskedNumber}</td>
                          <td className="py-3 px-4 font-mono text-right">{formatMoney(c.balance, c.currency)}</td>
                          <td className="py-3 px-4"><StatusText status={c.status} /></td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button type="button" onClick={async () => { await apiFetch(`/api/admin/cards/${c.id}`, { method: 'PATCH', body: JSON.stringify({ adjustAmount: 100 }) }); await loadOverview(); notify('+100 démo crédités.'); }} className="text-xs font-medium text-emerald-600">+100</button>
                            <button type="button" onClick={async () => { await apiFetch(`/api/admin/cards/${c.id}`, { method: 'PATCH', body: JSON.stringify({ status: c.status === 'blocked' ? 'active' : 'blocked' }) }); await loadOverview(); notify('Statut carte modifié.'); }} className="text-xs font-medium text-[#FF6B00]">{c.status === 'blocked' ? 'Débloquer' : 'Bloquer'}</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'loans' && (
                <div className="space-y-3">
                  {data.loans.map((l) => (
                    <div key={l.id} className="p-5 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-sm">{l.fullName} · <span className="font-mono">{l.reference}</span></p>
                        <p className="text-xs text-slate-500">{formatMoney(l.requestedAmount, 'EUR')} sur {l.durationMonths} mois · {l.reason}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{l.projectDescription}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusText status={l.status} />
                        <button type="button" onClick={async () => { await apiFetch(`/api/admin/loans/${l.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved_simulation', comment: 'Approuvée dans le cadre de la simulation.' }) }); await loadOverview(); notify('Statut mis à jour.'); }} className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs">Approuver</button>
                        <button type="button" onClick={async () => { await apiFetch(`/api/admin/loans/${l.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected', comment: 'Refusée dans la simulation.' }) }); await loadOverview(); notify('Statut mis à jour.'); }} className="px-2.5 py-1 rounded bg-rose-600 text-white text-xs">Refuser</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {tab === 'affiliate' && affForm && (
                <div className="space-y-6">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiFetch('/api/admin/affiliate/settings', { method: 'PUT', body: JSON.stringify(affForm) });
                      await loadOverview();
                      notify('Configuration d’affiliation enregistrée.');
                    }}
                    className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-4 max-w-xl"
                  >
                    <h2 className="font-display text-base font-semibold">Paramètres du programme de bonus</h2>
                    <div className="grid grid-cols-2 gap-3">
                      <input type="number" step="1" value={affForm.bonusAmount} onChange={(e) => setAffForm({ ...affForm, bonusAmount: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent font-mono text-sm" />
                      <input value={affForm.triggerEvent} onChange={(e) => setAffForm({ ...affForm, triggerEvent: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
                    </div>
                    <textarea rows={2} value={affForm.conditions} onChange={(e) => setAffForm({ ...affForm, conditions: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
                    <button type="submit" className="px-5 py-2 rounded-lg bg-[#FF6B00] text-white text-xs font-semibold">Sauvegarder</button>
                  </form>

                  <div className="rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/10 text-left text-xs text-slate-500">
                          <th className="py-3 px-4">Parrain</th>
                          <th className="py-3 px-4">Filleul</th>
                          <th className="py-3 px-4 text-right">Bonus</th>
                          <th className="py-3 px-4">Statut</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                        {data.rewards.map((rw) => (
                          <tr key={rw.id}>
                            <td className="py-3 px-4 text-xs">{rw.referrerEmail}</td>
                            <td className="py-3 px-4">{rw.referredDisplayName}</td>
                            <td className="py-3 px-4 font-mono text-right">{formatMoney(rw.amount, rw.currency)}</td>
                            <td className="py-3 px-4"><StatusText status={rw.status} /></td>
                            <td className="py-3 px-4 text-right space-x-2">
                              {rw.status !== 'transferred' && (
                                <>
                                  <button type="button" onClick={async () => { await apiFetch(`/api/admin/rewards/${rw.id}/review`, { method: 'POST', body: JSON.stringify({ action: 'validate' }) }); await loadOverview(); notify('Bonus validé.'); }} className="text-xs font-medium text-emerald-600">Valider</button>
                                  <button type="button" onClick={async () => { await apiFetch(`/api/admin/rewards/${rw.id}/review`, { method: 'POST', body: JSON.stringify({ action: 'reject' }) }); await loadOverview(); notify('Bonus rejeté.'); }} className="text-xs font-medium text-rose-600">Rejeter</button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === 'support' && (
                <div className="space-y-3">
                  {data.supportMessages.map((s) => (
                    <div key={s.id} className="p-5 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-2">
                      <div className="flex justify-between gap-4">
                        <p className="font-semibold text-sm">{s.subject} · <span className="font-mono text-xs">{s.reference}</span></p>
                        <StatusText status={s.status} />
                      </div>
                      <p className="text-xs text-slate-500">{s.userEmail} · {s.category}</p>
                      <p className="text-sm">{s.message}</p>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/support/${s.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'resolved', reply: 'Votre demande a été traitée par l’équipe support NEXUS BANK.' }),
                          });
                          await loadOverview();
                          notify('Ticket résolu.');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#FF6B00] text-white text-xs font-semibold"
                      >
                        Répondre et clôturer
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {tab === 'admins' && (
                <div className="space-y-6">
                  {user.adminRole === 'super_admin' && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          await apiFetch('/api/admin/users/role', { method: 'POST', body: JSON.stringify(newAdminForm) });
                          setNewAdminForm({ email: '', roleCode: 'ops_manager' });
                          await loadOverview();
                          notify('Rôle attribué.');
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Erreur.');
                        }
                      }}
                      className="p-5 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 flex flex-wrap gap-3"
                    >
                      <input required type="email" placeholder="E-mail utilisateur existant" value={newAdminForm.email} onChange={(e) => setNewAdminForm({ ...newAdminForm, email: e.target.value })} className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
                      <select value={newAdminForm.roleCode} onChange={(e) => setNewAdminForm({ ...newAdminForm, roleCode: e.target.value as AdminRoleCode })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#071A33] text-sm">
                        {Object.entries(ROLE_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                      <button type="submit" className="px-4 py-2 rounded-lg bg-[#FF6B00] text-white text-xs font-semibold">Attribuer</button>
                    </form>
                  )}

                  <div className="rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/10">
                    {data.adminUsers.map((a) => (
                      <div key={a.id} className="p-4 flex justify-between items-center text-sm">
                        <div>
                          <p className="font-medium">{a.fullName}</p>
                          <p className="text-xs text-slate-500">{a.email}</p>
                        </div>
                        <span className="font-medium text-xs text-[#FF6B00]">{ROLE_LABELS[a.roleCode]}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'audit' && (
                <div className="grid lg:grid-cols-2 gap-6">
                  <div className="p-5 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-3">
                    <h2 className="font-display font-semibold text-base">Journal d’audit</h2>
                    <div className="divide-y divide-slate-100 dark:divide-white/10 text-xs max-h-96 overflow-y-auto">
                      {data.auditLogs.map((l) => (
                        <div key={l.id} className="py-2.5">
                          <p className="font-mono font-semibold">{l.action}</p>
                          <p className="text-slate-500">{l.actorEmail} · {new Date(l.createdAt).toLocaleString('fr-FR')}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="p-5 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-3">
                    <h2 className="font-display font-semibold text-base">Journal des e-mails Resend / Aperçu</h2>
                    <div className="divide-y divide-slate-100 dark:divide-white/10 text-xs max-h-96 overflow-y-auto">
                      {data.emailLogs.length === 0 ? (
                        <p className="text-slate-500 py-4">Aucun e-mail émis depuis le démarrage du serveur.</p>
                      ) : (
                        data.emailLogs.map((m) => (
                          <div key={m.id} className="py-2.5">
                            <p className="font-medium">{m.subject}</p>
                            <p className="text-slate-500">{m.to} · {m.deliveredViaResend ? 'Resend' : 'Aperçu local'}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
