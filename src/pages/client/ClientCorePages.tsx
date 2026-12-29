import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Gift,
  Landmark,
  Plus,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ClientLayout } from '../../components/ClientLayout.tsx';
import { BankCardVisual } from '../../components/BankCardVisual.tsx';
import { StatusText } from '../../components/StatusText.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { apiFetch, createIdempotencyKey } from '../../lib/api.ts';
import { formatMoney } from '../../../shared/validation.ts';

function CopyButton({ value, label = 'Copier' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard refusal
    }
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-300 hover:text-[#FF6B00] transition-colors"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
      <span>{copied ? 'Copié' : label}</span>
    </button>
  );
}

export function ClientDashboardPage() {
  const { dashboard, refreshDashboard } = useAuth();
  const [hideBalance, setHideBalance] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpMsg, setOtpMsg] = useState<string | null>(null);

  const chartData = useMemo(() => {
    const txs = dashboard?.transactions || [];
    const base = dashboard?.account.balance || 0;
    const months = ['Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'];
    const multipliers = [0.68, 0.74, 0.81, 0.88, 0.93, 1];
    return months.map((m, idx) => ({
      name: m,
      solde: Math.max(0, Math.round(base * multipliers[idx] + (txs.length ? idx * 12 : 0))),
    }));
  }, [dashboard]);

  if (!dashboard) {
    return (
      <ClientLayout>
        <div className="py-12 text-sm text-slate-500">Chargement de votre espace...</div>
      </ClientLayout>
    );
  }

  const { user, account, transactions, cards, notifications, rewards, loanApplications } = dashboard;
  const availableBonus = rewards
    .filter((r) => r.status === 'validated')
    .reduce((sum, r) => sum + r.amount, 0);
  const recentTx = transactions.slice(0, 5);
  const primaryCard = cards[0];
  const otpHint = dashboard.demoOtpHints?.find((h) => h.purpose === 'email_verify');

  const verifyEmailInline = async (e: FormEvent) => {
    e.preventDefault();
    setOtpMsg(null);
    try {
      await apiFetch('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: user.email, code: otpInput, purpose: 'email_verify' }),
      });
      await refreshDashboard();
      setOtpMsg('Adresse e-mail vérifiée.');
    } catch (err) {
      setOtpMsg(err instanceof Error ? err.message : 'Code invalide.');
    }
  };

  return (
    <ClientLayout>
      <div className="space-y-8">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Bonjour, {user.firstName} · Client {user.clientId}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white mt-0.5">
              Tableau de bord
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/app/depots"
              className="px-4 py-2 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold whitespace-nowrap transition-colors"
            >
              Déposer
            </Link>
            <Link
              to="/app/virements"
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-sm font-medium hover:border-[#FF6B00] whitespace-nowrap transition-colors"
            >
              Virement
            </Link>
          </div>
        </div>

        {/* Inline OTP verification prompt if unverified */}
        {!user.emailVerified && (
          <form
            onSubmit={verifyEmailInline}
            className="p-4 rounded-xl bg-amber-50 dark:bg-[#102B4C] border border-amber-200 dark:border-[#FF6B00]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="text-sm space-y-0.5">
              <p className="font-semibold text-[#071A33] dark:text-white">
                Confirmez votre adresse e-mail
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {otpHint
                  ? `Code OTP de démonstration : ${otpHint.code}`
                  : 'Saisissez le code à 6 chiffres reçu par e-mail.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                maxLength={6}
                placeholder="6 chiffres"
                className="w-28 px-3 py-2 rounded-lg border border-slate-300 dark:border-white/20 bg-white dark:bg-[#071A33] font-mono text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#FF6B00] text-white text-xs font-semibold whitespace-nowrap"
              >
                Vérifier
              </button>
            </div>
            {otpMsg && <span className="text-xs font-medium text-[#FF6B00]">{otpMsg}</span>}
          </form>
        )}

        {/* Primary Balance & Card Split */}
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-[#071A33] text-white flex flex-col justify-between gap-8 border border-white/10">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-300">Solde principal de démonstration</p>
                <div className="flex items-center gap-3 mt-2">
                  <p className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums tracking-tight">
                    {hideBalance ? '•••••••' : formatMoney(account.balance, account.currency)}
                  </p>
                  <button
                    type="button"
                    onClick={() => setHideBalance((h) => !h)}
                    aria-label={hideBalance ? 'Afficher le solde' : 'Masquer le solde'}
                    className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    {hideBalance ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <span className="text-xs font-mono text-[#FF8A00]">{account.currency}</span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-white/10 text-xs">
              <div className="space-y-0.5">
                <span className="text-slate-400">Identifiant de compte (démo)</span>
                <p className="font-mono tabular-nums text-white">{account.demoAccountNumber}</p>
              </div>
              <CopyButton value={account.demoAccountNumber} label="Copier l’identifiant" />
            </div>

            {/* Quick actions row */}
            <div className="grid grid-cols-4 gap-2 pt-2">
              {[
                { label: 'Dépôt', to: '/app/depots', icon: ArrowDownLeft },
                { label: 'Retrait', to: '/app/retraits', icon: ArrowUpRight },
                { label: 'Virement', to: '/app/virements', icon: Send },
                { label: 'Cartes', to: '/app/cartes', icon: CreditCard },
              ].map((q) => {
                const Icon = q.icon;
                return (
                  <Link
                    key={q.to}
                    to={q.to}
                    className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-white/6 hover:bg-white/12 transition-colors text-xs font-medium"
                  >
                    <Icon className="w-4 h-4 text-[#FF8A00]" />
                    <span>{q.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            {primaryCard ? (
              <Link to="/app/cartes" className="block group">
                <BankCardVisual
                  tier={primaryCard.tier}
                  holderName={primaryCard.holderName}
                  maskedNumber={primaryCard.maskedNumber}
                  expiry={primaryCard.demoExpiry}
                  cvv={primaryCard.demoCvv}
                  balance={primaryCard.balance}
                  currency={primaryCard.currency}
                  status={primaryCard.status}
                  compact
                />
              </Link>
            ) : (
              <div className="p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D2444] text-sm">
                Aucune carte active. <Link to="/app/cartes" className="text-[#FF6B00] underline">Créer une carte démo</Link>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <Link
                to="/app/affiliation"
                className="p-4 rounded-xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 hover:border-[#FF6B00]/60 transition-colors"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Bonus démo dispo.</span>
                  <Gift className="w-4 h-4 text-[#FF6B00]" />
                </div>
                <p className="font-mono text-lg font-semibold tabular-nums mt-2 text-[#071A33] dark:text-white">
                  {formatMoney(availableBonus, account.currency)}
                </p>
              </Link>
              <Link
                to="/app/financements"
                className="p-4 rounded-xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 hover:border-[#FF6B00]/60 transition-colors"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Financements</span>
                  <Landmark className="w-4 h-4 text-[#FF6B00]" />
                </div>
                <p className="font-mono text-lg font-semibold tabular-nums mt-2 text-[#071A33] dark:text-white">
                  {loanApplications.length} dossier{loanApplications.length > 1 ? 's' : ''}
                </p>
              </Link>
            </div>
          </div>
        </div>

        {/* Analytics Chart + Recent Transactions */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#071A33] dark:text-white">
                Évolution indicative du solde
              </h2>
              <span className="text-xs text-slate-500">6 mois</span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="nexusArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF6B00" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#FF6B00" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val: unknown) => [formatMoney(Number(val), account.currency), 'Solde']}
                    contentStyle={{
                      background: '#071A33',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: 8,
                      color: '#fff',
                      fontSize: 12,
                    }}
                  />
                  <Area type="monotone" dataKey="solde" stroke="#FF6B00" strokeWidth={2} fill="url(#nexusArea)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#071A33] dark:text-white">
                Dernières transactions
              </h2>
              <Link to="/app/historique" className="text-xs font-medium text-[#FF6B00] hover:underline">
                Tout voir
              </Link>
            </div>
            {recentTx.length === 0 ? (
              <p className="text-sm text-slate-500 py-6">Aucune opération enregistrée pour le moment.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/10">
                {recentTx.map((tx) => (
                  <div key={tx.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#071A33] dark:text-white truncate">
                        {tx.description}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{tx.reference}</span> ·{' '}
                        {new Date(tx.createdAt).toLocaleDateString('fr-FR')}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <p
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          tx.direction === 'credit'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-[#071A33] dark:text-white'
                        }`}
                      >
                        {tx.direction === 'credit' ? '+' : '−'}
                        {formatMoney(tx.amount, tx.currency)}
                      </p>
                      <StatusText status={tx.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent notifications preview */}
        <div className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#071A33] dark:text-white">
              Notifications récentes
            </h2>
            <Link to="/app/notifications" className="text-xs font-medium text-[#FF6B00] hover:underline">
              Centre de notifications
            </Link>
          </div>
          {notifications.slice(0, 3).map((n) => (
            <div key={n.id} className="py-2 border-t first:border-t-0 border-slate-100 dark:border-white/10 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#071A33] dark:text-white">{n.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{n.body}</p>
              </div>
              <span className="text-xs text-slate-400 whitespace-nowrap">
                {new Date(n.createdAt).toLocaleDateString('fr-FR')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </ClientLayout>
  );
}

export function AccountsPage() {
  const { dashboard } = useAuth();
  if (!dashboard) return null;
  const { user, account } = dashboard;

  return (
    <ClientLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
            Mes comptes
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Identifiant réservé à l’environnement de démonstration (aucun IBAN bancaire réel).
          </p>
        </div>

        <div className="p-7 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-white/10">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{account.label}</p>
              <p className="font-mono text-3xl font-semibold tabular-nums text-[#071A33] dark:text-white mt-1">
                {formatMoney(account.balance, account.currency)}
              </p>
            </div>
            <StatusText status={account.status} />
          </div>

          <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 text-sm">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Titulaire</dt>
              <dd className="font-medium mt-1">{user.firstName} {user.lastName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Identifiant unique (démo)</dt>
              <dd className="mt-1 flex items-center gap-3">
                <span className="font-mono tabular-nums font-medium">{account.demoAccountNumber}</span>
                <CopyButton value={account.demoAccountNumber} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Devise</dt>
              <dd className="font-mono font-medium mt-1">{account.currency}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Identifiant client</dt>
              <dd className="font-mono mt-1">{user.clientId}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Date de création</dt>
              <dd className="mt-1">{new Date(account.createdAt).toLocaleDateString('fr-FR')}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Bonus affiliation disponible</dt>
              <dd className="font-mono font-medium mt-1 text-[#FF6B00]">
                {formatMoney(account.affiliateBonusBalance, account.currency)}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </ClientLayout>
  );
}

export function DepositsPage() {
  const { dashboard, refreshDashboard } = useAuth();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('Virement bancaire simulé');
  const [externalReference, setExternalReference] = useState('');
  const [proofFile, setProofFile] = useState<{ name: string; type: string; size: number } | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!dashboard) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      await apiFetch('/api/deposits', {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(amount),
          method,
          externalReference: externalReference || undefined,
          proofFilename: proofFile?.name,
          proofMime: proofFile?.type,
          proofSizeBytes: proofFile?.size,
        }),
      });
      setAmount('');
      setExternalReference('');
      setProofFile(null);
      await refreshDashboard();
      setMsg({
        type: 'ok',
        text: 'Demande enregistrée. Aucun crédit automatique n’est appliqué avant validation administrative.',
      });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Erreur dépôt.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ClientLayout>
      <div className="space-y-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
            Dépôts de démonstration
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Chaque demande est créditée uniquement après approbation dans la console administrateur.
          </p>
        </div>

        <form onSubmit={submit} className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Moyen de dépôt (simulé)
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#071A33] text-sm"
              >
                <option>Virement bancaire simulé</option>
                <option>Mobile Money simulé</option>
                <option>Carte bancaire test</option>
                <option>Dépôt interne démo</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Montant ({dashboard.account.currency})
              </label>
              <input
                required
                type="number"
                min="1"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Ex. 500"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Référence (facultatif)
              </label>
              <input
                value={externalReference}
                onChange={(e) => setExternalReference(e.target.value)}
                placeholder="Ex. REF-DEMO-123"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Justificatif fictif (PNG, JPG, PDF — max 2 Mo)
              </label>
              <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-dashed border-slate-300 dark:border-white/20 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:border-[#FF6B00]">
                <Upload className="w-4 h-4 text-[#FF6B00]" />
                <span className="truncate">{proofFile ? proofFile.name : 'Choisir un fichier'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setProofFile({ name: f.name, type: f.type, size: f.size });
                  }}
                />
              </label>
            </div>
          </div>

          {msg && (
            <p className={`text-sm font-medium ${msg.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {msg.text}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold disabled:opacity-60"
          >
            {busy ? 'Envoi...' : 'Soumettre la demande'}
          </button>
        </form>

        <div className="rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-left text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Référence</th>
                <th className="py-3 px-4 font-medium">Moyen</th>
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium text-right">Montant</th>
                <th className="py-3 px-4 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/10">
              {dashboard.deposits.map((d) => (
                <tr key={d.id}>
                  <td className="py-3 px-4 font-mono text-xs">{d.reference}</td>
                  <td className="py-3 px-4">{d.method}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">
                    {new Date(d.createdAt).toLocaleDateString('fr-FR')}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right font-medium">
                    {formatMoney(d.amount, d.currency)}
                  </td>
                  <td className="py-3 px-4">
                    <StatusText status={d.status} />
                    {d.adminComment && (
                      <p className="text-[11px] text-slate-500 mt-0.5">{d.adminComment}</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ClientLayout>
  );
}

export function WithdrawalsPage() {
  const { dashboard, refreshDashboard } = useAuth();
  const [amount, setAmount] = useState('');
  const [destinationLabel, setDestinationLabel] = useState('');
  const [description, setDescription] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!dashboard) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      await apiFetch('/api/withdrawals', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(amount), destinationLabel, description }),
      });
      setAmount('');
      setDestinationLabel('');
      setDescription('');
      await refreshDashboard();
      setMsg({ type: 'ok', text: 'Demande de retrait simulée enregistrée.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Erreur retrait.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ClientLayout>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
              Retraits (simulation)
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Aucun transfert d’argent réel n’est exécuté.
            </p>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Solde démo :{' '}
            <strong className="font-mono tabular-nums">
              {formatMoney(dashboard.account.balance, dashboard.account.currency)}
            </strong>
          </p>
        </div>

        <form onSubmit={submit} className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <input
              required
              type="number"
              min="1"
              step="0.01"
              placeholder={`Montant (${dashboard.account.currency})`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent font-mono text-sm"
            />
            <input
              required
              placeholder="Compte de destination fictif"
              value={destinationLabel}
              onChange={(e) => setDestinationLabel(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm"
            />
          </div>
          <input
            placeholder="Description facultative"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm"
          />
          {msg && (
            <p className={`text-sm font-medium ${msg.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {msg.text}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold disabled:opacity-60"
          >
            Soumettre le retrait
          </button>
        </form>

        <div className="rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-left text-xs text-slate-500">
                <th className="py-3 px-4 font-medium">Référence</th>
                <th className="py-3 px-4 font-medium">Destination</th>
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium text-right">Montant</th>
                <th className="py-3 px-4 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/10">
              {dashboard.withdrawals.map((w) => (
                <tr key={w.id}>
                  <td className="py-3 px-4 font-mono text-xs">{w.reference}</td>
                  <td className="py-3 px-4">{w.destinationLabel}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">
                    {new Date(w.createdAt).toLocaleDateString('fr-FR')}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right">
                    {formatMoney(w.amount, w.currency)}
                  </td>
                  <td className="py-3 px-4"><StatusText status={w.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ClientLayout>
  );
}

export function TransfersPage() {
  const { dashboard, refreshDashboard } = useAuth();
  const [beneficiaryId, setBeneficiaryId] = useState(dashboard?.beneficiaries[0]?.id || '');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [idempKey, setIdempKey] = useState(() => createIdempotencyKey('vir'));
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!dashboard) return null;
  const selectedBen = dashboard.beneficiaries.find((b) => b.id === beneficiaryId) || dashboard.beneficiaries[0];

  const handleConfirm = async () => {
    if (!selectedBen) return;
    setBusy(true);
    setMsg(null);
    try {
      await apiFetch('/api/transfers', {
        method: 'POST',
        body: JSON.stringify({
          beneficiaryId: selectedBen.id,
          amount: Number(amount),
          reason,
          idempotencyKey: idempKey,
        }),
      });
      await refreshDashboard();
      setAmount('');
      setReason('');
      setReviewing(false);
      setIdempKey(createIdempotencyKey('vir'));
      setMsg({ type: 'ok', text: 'Virement interne simulé exécuté avec succès.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Erreur virement.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ClientLayout>
      <div className="space-y-8 max-w-3xl">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
              Virements internes
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Transferts strictement internes à l’environnement de démonstration.
            </p>
          </div>
          <Link to="/app/beneficiaires" className="text-xs font-semibold text-[#FF6B00] hover:underline whitespace-nowrap">
            Gérer les bénéficiaires
          </Link>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-5">
          {!reviewing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setReviewing(true);
              }}
              className="space-y-4"
            >
              <div className="p-4 rounded-xl bg-[#F3F5F8] dark:bg-[#071A33] flex items-center justify-between text-sm">
                <span className="text-slate-500 dark:text-slate-400">Compte source</span>
                <span className="font-mono font-semibold tabular-nums">
                  {dashboard.account.demoAccountNumber} · {formatMoney(dashboard.account.balance, dashboard.account.currency)}
                </span>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Bénéficiaire
                </label>
                <select
                  required
                  value={selectedBen?.id || ''}
                  onChange={(e) => setBeneficiaryId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#071A33] text-sm"
                >
                  {dashboard.beneficiaries.length === 0 && <option value="">Aucun bénéficiaire</option>}
                  {dashboard.beneficiaries.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} — {b.demoAccountNumber}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder={`Montant (${dashboard.account.currency})`}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent font-mono text-sm"
                />
                <input
                  required
                  placeholder="Motif du virement"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm"
                />
              </div>
              {msg && (
                <p className={`text-sm font-medium ${msg.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {msg.text}
                </p>
              )}
              <button
                type="submit"
                disabled={!selectedBen}
                className="px-6 py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold disabled:opacity-50"
              >
                Vérifier le récapitulatif
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              <h2 className="font-display text-lg font-semibold">Récapitulatif avant validation</h2>
              <dl className="divide-y divide-slate-200 dark:divide-white/10 text-sm">
                <div className="py-3 flex justify-between"><dt className="text-slate-500">Bénéficiaire</dt><dd className="font-medium">{selectedBen?.name}</dd></div>
                <div className="py-3 flex justify-between"><dt className="text-slate-500">Identifiant démo</dt><dd className="font-mono">{selectedBen?.demoAccountNumber}</dd></div>
                <div className="py-3 flex justify-between"><dt className="text-slate-500">Montant</dt><dd className="font-mono font-bold text-[#FF6B00]">{formatMoney(Number(amount), dashboard.account.currency)}</dd></div>
                <div className="py-3 flex justify-between"><dt className="text-slate-500">Motif</dt><dd>{reason}</dd></div>
              </dl>
              {msg && <p className="text-sm text-rose-600 dark:text-rose-400">{msg.text}</p>}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={busy}
                  className="px-6 py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold disabled:opacity-60"
                >
                  {busy ? 'Exécution...' : 'Confirmer le virement'}
                </button>
                <button
                  type="button"
                  onClick={() => setReviewing(false)}
                  className="px-5 py-3 rounded-lg border border-slate-300 dark:border-white/15 text-sm"
                >
                  Modifier
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </ClientLayout>
  );
}

export function BeneficiariesPage() {
  const { dashboard, refreshDashboard } = useAuth();
  const [form, setForm] = useState({ name: '', demoAccountNumber: '', label: '' });
  const [msg, setMsg] = useState<string | null>(null);

  if (!dashboard) return null;

  const add = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/api/beneficiaries', { method: 'POST', body: JSON.stringify(form) });
      setForm({ name: '', demoAccountNumber: '', label: '' });
      await refreshDashboard();
      setMsg('Bénéficiaire ajouté.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Erreur.');
    }
  };

  const remove = async (id: string) => {
    await apiFetch(`/api/beneficiaries/${id}`, { method: 'DELETE' });
    await refreshDashboard();
  };

  return (
    <ClientLayout>
      <div className="space-y-8 max-w-3xl">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
          Bénéficiaires
        </h1>
        <form onSubmit={add} className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <input required placeholder="Nom complet" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
            <input required placeholder="ID compte (NXD-...)" value={form.demoAccountNumber} onChange={(e) => setForm({ ...form, demoAccountNumber: e.target.value })} className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent font-mono text-sm" />
            <input placeholder="Libellé" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
          </div>
          {msg && <p className="text-xs font-medium text-emerald-600">{msg}</p>}
          <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FF6B00] text-white text-sm font-semibold">
            <Plus className="w-4 h-4" />
            <span>Ajouter un bénéficiaire</span>
          </button>
        </form>
        <div className="divide-y divide-slate-200 dark:divide-white/10 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10">
          {dashboard.beneficiaries.map((b) => (
            <div key={b.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">{b.name}</p>
                <p className="text-xs text-slate-500 font-mono">{b.demoAccountNumber} · {b.label}</p>
              </div>
              <button type="button" onClick={() => remove(b.id)} aria-label="Supprimer" className="p-2 text-slate-400 hover:text-rose-600">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </ClientLayout>
  );
}
