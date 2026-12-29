import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Search,
  Share2,
  Trash2,
  Unlock,
} from 'lucide-react';
import { ClientLayout } from '../../components/ClientLayout.tsx';
import { BankCardVisual } from '../../components/BankCardVisual.tsx';
import { StatusText } from '../../components/StatusText.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { apiFetch, createIdempotencyKey } from '../../lib/api.ts';
import { calculateLoanSimulation, formatMoney } from '../../../shared/validation.ts';
import type { CardTier, Currency, TransactionRecord } from '../../../shared/types.ts';

export function CardsPage() {
  const { dashboard, refreshDashboard } = useAuth();
  const [selectedId, setSelectedId] = useState<string>(dashboard?.cards[0]?.id || '');
  const [revealed, setRevealed] = useState(false);
  const [topupAmount, setTopupAmount] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!dashboard) return null;
  const activeCard = dashboard.cards.find((c) => c.id === selectedId) || dashboard.cards[0];
  const cardTxs = dashboard.cardTransactions.filter((t) => t.cardId === activeCard?.id);

  const changeStatus = async (status: 'active' | 'inactive' | 'blocked') => {
    if (!activeCard) return;
    setMsg(null);
    try {
      await apiFetch(`/api/cards/${activeCard.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await refreshDashboard();
      setMsg({ type: 'ok', text: `Statut de la carte mis à jour.` });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Erreur.' });
    }
  };

  const handleTopup = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeCard) return;
    setMsg(null);
    try {
      await apiFetch(`/api/cards/${activeCard.id}/topup`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(topupAmount),
          idempotencyKey: createIdempotencyKey('topup'),
        }),
      });
      setTopupAmount('');
      await refreshDashboard();
      setMsg({ type: 'ok', text: 'Carte rechargée depuis le compte principal démo.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Erreur recharge.' });
    }
  };

  const createCard = async (tier: CardTier) => {
    setMsg(null);
    try {
      const res = await apiFetch<{ card: { id: string } }>('/api/cards', {
        method: 'POST',
        body: JSON.stringify({ tier }),
      });
      await refreshDashboard();
      setSelectedId(res.card.id);
      setMsg({ type: 'ok', text: `Nouvelle carte NEXUS ${tier} créée.` });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Impossible de créer.' });
    }
  };

  return (
    <ClientLayout>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
              Cartes bancaires virtuelles
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Cartes strictement fictives et non utilisables auprès de commerçants réels.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['classic', 'premium', 'virtual'] as CardTier[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => createCard(t)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-medium hover:border-[#FF6B00] capitalize"
              >
                <Plus className="w-3.5 h-3.5 text-[#FF6B00]" />
                <span>{t}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {dashboard.cards.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setSelectedId(c.id);
                setRevealed(false);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-medium font-mono transition-colors ${
                activeCard?.id === c.id
                  ? 'bg-[#071A33] text-white dark:bg-[#FF6B00]'
                  : 'bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10'
              }`}
            >
              {c.tier.toUpperCase()} · {c.maskedNumber.slice(-4)}
            </button>
          ))}
        </div>

        {activeCard && (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <BankCardVisual
                tier={activeCard.tier}
                holderName={activeCard.holderName}
                maskedNumber={activeCard.maskedNumber}
                fullNumber={activeCard.demoFullNumber}
                expiry={activeCard.demoExpiry}
                cvv={activeCard.demoCvv}
                balance={activeCard.balance}
                currency={activeCard.currency}
                status={activeCard.status}
                revealed={revealed}
              />

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setRevealed((r) => !r)}
                  className="py-2.5 px-3 rounded-lg bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{revealed ? 'Masquer' : 'Afficher'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    changeStatus(activeCard.status === 'active' ? 'inactive' : 'active')
                  }
                  className="py-2.5 px-3 rounded-lg bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 text-xs font-medium"
                >
                  {activeCard.status === 'active' ? 'Désactiver' : 'Activer'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    changeStatus(activeCard.status === 'blocked' ? 'active' : 'blocked')
                  }
                  className="py-2.5 px-3 rounded-lg bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  {activeCard.status === 'blocked' ? (
                    <>
                      <Unlock className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Débloquer</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-rose-500" />
                      <span>Bloquer</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <form
                onSubmit={handleTopup}
                className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-4"
              >
                <h2 className="font-display text-lg font-semibold">Recharger la carte (démo)</h2>
                <p className="text-xs text-slate-500">
                  Solde compte principal :{' '}
                  <strong className="font-mono">{formatMoney(dashboard.account.balance, dashboard.account.currency)}</strong>
                </p>
                <div className="flex gap-3">
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={topupAmount}
                    onChange={(e) => setTopupAmount(e.target.value)}
                    placeholder={`Montant (${activeCard.currency})`}
                    className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent font-mono text-sm"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold whitespace-nowrap"
                  >
                    Recharger
                  </button>
                </div>
                {msg && (
                  <p className={`text-xs font-medium ${msg.type === 'ok' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {msg.text}
                  </p>
                )}
              </form>

              <div className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-3">
                <h2 className="font-display text-base font-semibold">Opérations de la carte</h2>
                {cardTxs.length === 0 ? (
                  <p className="text-sm text-slate-500">Aucune opération sur cette carte.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-white/10 text-sm">
                    {cardTxs.map((ct) => (
                      <div key={ct.id} className="py-2.5 flex justify-between gap-4">
                        <div>
                          <p className="font-medium">{ct.description}</p>
                          <p className="text-xs text-slate-500">
                            {new Date(ct.createdAt).toLocaleDateString('fr-FR')}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums font-medium">
                          {formatMoney(ct.amount, ct.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </ClientLayout>
  );
}

export function LoansPage() {
  const { dashboard, refreshDashboard } = useAuth();
  const [simAmount, setSimAmount] = useState(10000);
  const [simMonths, setSimMonths] = useState(36);
  const [reason, setReason] = useState('Projet professionnel');
  const [monthlyIncome, setMonthlyIncome] = useState('3500');
  const [description, setDescription] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  if (!dashboard) return null;
  const sim = calculateLoanSimulation(simAmount, simMonths, 4.9);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/api/loans', {
        method: 'POST',
        body: JSON.stringify({
          fullName: `${dashboard.user.firstName} ${dashboard.user.lastName}`,
          email: dashboard.user.email,
          phone: dashboard.user.phone,
          monthlyIncome: Number(monthlyIncome),
          requestedAmount: Number(simAmount),
          durationMonths: Number(simMonths),
          reason,
          projectDescription: description,
        }),
      });
      setDescription('');
      await refreshDashboard();
      setMsg('Demande de simulation enregistrée.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Erreur.');
    }
  };

  return (
    <ClientLayout>
      <div className="space-y-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
            Financements & Prêts (simulation)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Simulation purement indicative — ne constitue jamais une offre de crédit réelle.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 p-6 rounded-2xl bg-[#071A33] text-white space-y-6">
            <h2 className="font-display text-lg font-semibold">Simulateur indicatif</h2>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Montant souhaité</span>
                  <span className="font-mono font-semibold">{formatMoney(simAmount, dashboard.account.currency)}</span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={100000}
                  step={500}
                  value={simAmount}
                  onChange={(e) => setSimAmount(Number(e.target.value))}
                  className="w-full accent-[#FF6B00]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Durée</span>
                  <span className="font-mono font-semibold">{simMonths} mois</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={84}
                  step={6}
                  value={simMonths}
                  onChange={(e) => setSimMonths(Number(e.target.value))}
                  className="w-full accent-[#FF6B00]"
                />
              </div>
            </div>
            <div className="border-t border-white/10 pt-5 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-300">Mensualité indicative</span>
                <span className="font-mono text-xl font-bold text-[#FF8A00]">
                  {formatMoney(sim.monthlyPayment, dashboard.account.currency)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Montant total indicatif</span>
                <span className="font-mono">{formatMoney(sim.totalCost, dashboard.account.currency)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-400">
                <span>Taux de simulation</span>
                <span className="font-mono">{sim.annualRatePercent}% / an</span>
              </div>
            </div>
          </div>

          <form onSubmit={submit} className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-4">
            <h2 className="font-display text-lg font-semibold">Déposer une demande de démonstration</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <input
                required
                type="number"
                placeholder="Revenu mensuel indicatif"
                value={monthlyIncome}
                onChange={(e) => setMonthlyIncome(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent font-mono text-sm"
              />
              <input
                required
                placeholder="Motif de la demande"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm"
              />
            </div>
            <textarea
              required
              rows={4}
              placeholder="Décrivez brièvement votre projet..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm"
            />
            {msg && <p className="text-sm font-medium text-emerald-600">{msg}</p>}
            <button type="submit" className="px-6 py-2.5 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold">
              Soumettre la simulation
            </button>
          </form>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-left text-xs text-slate-500">
                <th className="py-3 px-4 font-medium">Référence</th>
                <th className="py-3 px-4 font-medium">Motif</th>
                <th className="py-3 px-4 font-medium text-right">Montant</th>
                <th className="py-3 px-4 font-medium text-right">Durée</th>
                <th className="py-3 px-4 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/10">
              {dashboard.loanApplications.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 px-4 font-mono text-xs">{l.reference}</td>
                  <td className="py-3 px-4">
                    <p>{l.reason}</p>
                    {l.adminComment && <p className="text-xs text-slate-500">{l.adminComment}</p>}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right">
                    {formatMoney(l.requestedAmount, dashboard.account.currency)}
                  </td>
                  <td className="py-3 px-4 font-mono text-right">{l.durationMonths} m.</td>
                  <td className="py-3 px-4"><StatusText status={l.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ClientLayout>
  );
}

export function AffiliatePage() {
  const { dashboard, refreshDashboard } = useAuth();
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [confirmingTransfer, setConfirmingTransfer] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!dashboard) return null;
  const { user, referrals, rewards, account, affiliateSettings } = dashboard;

  const referralUrl = `${window.location.origin}/inscription?ref=${encodeURIComponent(user.referralCode)}`;
  const shareText = `Rejoins NEXUS BANK en démonstration avec mon code ${user.referralCode} : ${referralUrl}`;

  const totalInvited = referrals.length;
  const validatedCount = referrals.filter((r) => r.status === 'validated').length;
  const pendingCount = referrals.filter((r) => r.status === 'pending').length;
  const totalGenerated = rewards.reduce((s, r) => s + r.amount, 0);
  const availableBonus = rewards
    .filter((r) => r.status === 'validated')
    .reduce((s, r) => s + r.amount, 0);
  const transferredBonus = rewards
    .filter((r) => r.status === 'transferred')
    .reduce((s, r) => s + r.amount, 0);

  const copyText = async (val: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      // ignore
    }
  };

  const nativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'NEXUS BANK', text: shareText, url: referralUrl });
      } catch {
        // cancelled
      }
    } else {
      await copyText(referralUrl, 'link');
    }
  };

  const executeTransfer = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiFetch<{ transferredAmount: number }>('/api/affiliate/transfer', {
        method: 'POST',
      });
      await refreshDashboard();
      setConfirmingTransfer(false);
      setMsg({
        type: 'ok',
        text: `${formatMoney(res.transferredAmount, account.currency)} transférés vers votre compte principal de démonstration.`,
      });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Transfert impossible.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ClientLayout>
      <div className="space-y-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
            Programme d’affiliation NEXUS
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Invitez vos proches dans l’environnement de démonstration. Tous les bonus restent fictifs et non encaissables.
          </p>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Personnes invitées', val: String(totalInvited) },
            { label: 'Validés / En attente', val: `${validatedCount} / ${pendingCount}` },
            { label: 'Bonus généré (démo)', val: formatMoney(totalGenerated, affiliateSettings.currency) },
            { label: 'Bonus déjà transféré', val: formatMoney(transferredBonus, affiliateSettings.currency) },
          ].map((k) => (
            <div key={k.label} className="p-5 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10">
              <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
              <p className="font-mono text-xl font-semibold tabular-nums mt-2 text-[#071A33] dark:text-white">
                {k.val}
              </p>
            </div>
          ))}
        </div>

        {/* Code + Share + Transfer Split */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-5">
            <h2 className="font-display text-lg font-semibold">Votre code d’affiliation unique</h2>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#071A33] text-white">
              <span className="font-mono text-xl font-bold tracking-wider text-[#FF8A00]">
                {user.referralCode}
              </span>
              <button
                type="button"
                onClick={() => copyText(user.referralCode, 'code')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
              >
                {copied === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied === 'code' ? 'Code copié' : 'Copier le code'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                readOnly
                value={referralUrl}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-transparent font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => copyText(referralUrl, 'link')}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-medium hover:border-[#FF6B00] whitespace-nowrap"
              >
                {copied === 'link' ? 'Copié' : 'Copier le lien'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-lg bg-[#25D366]/15 text-emerald-800 dark:text-emerald-300 text-xs font-semibold"
              >
                WhatsApp
              </a>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(referralUrl)}`}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-lg bg-blue-500/15 text-blue-700 dark:text-blue-300 text-xs font-semibold"
              >
                Facebook
              </a>
              <a
                href={`https://t.me/share/url?url=${encodeURIComponent(referralUrl)}&text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold"
              >
                Telegram
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-lg bg-slate-200 dark:bg-white/10 text-xs font-semibold"
              >
                X
              </a>
              <button
                type="button"
                onClick={nativeShare}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-semibold"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Partager</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 p-6 rounded-2xl bg-[#071A33] text-white flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <p className="text-xs text-slate-300">Bonus disponible à transférer</p>
              <p className="font-mono text-3xl font-bold tabular-nums text-[#FF8A00]">
                {formatMoney(availableBonus, affiliateSettings.currency)}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Récompense actuelle : {formatMoney(affiliateSettings.bonusAmount, affiliateSettings.currency)} · {affiliateSettings.triggerEvent}
              </p>
            </div>

            {msg && (
              <p className={`text-xs font-medium ${msg.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`}>
                {msg.text}
              </p>
            )}

            {!confirmingTransfer ? (
              <button
                type="button"
                disabled={availableBonus <= 0}
                onClick={() => setConfirmingTransfer(true)}
                className="w-full py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-xs sm:text-sm font-bold tracking-wide transition-colors disabled:opacity-40"
              >
                TRANSFÉRER VERS MON COMPTE
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-slate-200">
                  Confirmer le transfert de {formatMoney(availableBonus, affiliateSettings.currency)} vers votre solde démo principal ?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={executeTransfer}
                    className="flex-1 py-2.5 rounded-lg bg-[#FF6B00] text-white text-xs font-bold"
                  >
                    {busy ? 'Transfert...' : 'Confirmer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingTransfer(false)}
                    className="px-4 py-2.5 rounded-lg bg-white/10 text-xs"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Referrals Table */}
        <div className="rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-left text-xs text-slate-500">
                <th className="py-3 px-4 font-medium">Filleul</th>
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium text-right">Bonus</th>
                <th className="py-3 px-4 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/10">
              {rewards.map((rw) => (
                <tr key={rw.id}>
                  <td className="py-3 px-4 font-medium">{rw.referredDisplayName}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">
                    {new Date(rw.createdAt).toLocaleDateString('fr-FR')}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right">
                    {formatMoney(rw.amount, rw.currency)}
                  </td>
                  <td className="py-3 px-4"><StatusText status={rw.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ClientLayout>
  );
}

export function HistoryPage() {
  const { dashboard } = useAuth();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [detail, setDetail] = useState<TransactionRecord | null>(null);

  const filtered = useMemo(() => {
    const items = dashboard?.transactions || [];
    return items.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (
        search.trim() &&
        !`${t.reference} ${t.description} ${t.counterparty || ''}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [dashboard, search, typeFilter]);

  if (!dashboard) return null;

  return (
    <ClientLayout>
      <div className="space-y-6">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
          Historique des transactions
        </h1>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une référence ou un libellé..."
              className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0D2444] text-sm"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0D2444] text-sm"
          >
            <option value="all">Toutes catégories</option>
            <option value="deposit">Dépôts</option>
            <option value="withdrawal">Retraits</option>
            <option value="transfer_out">Virements émis</option>
            <option value="transfer_in">Virements reçus</option>
            <option value="card_topup">Recharges cartes</option>
            <option value="bonus_transfer">Transferts bonus</option>
          </select>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-left text-xs text-slate-500">
                <th className="py-3 px-4 font-medium">Référence</th>
                <th className="py-3 px-4 font-medium">Description</th>
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium text-right">Montant</th>
                <th className="py-3 px-4 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/10">
              {filtered.map((tx) => (
                <tr
                  key={tx.id}
                  onClick={() => setDetail(tx)}
                  className="hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
                >
                  <td className="py-3 px-4 font-mono text-xs">{tx.reference}</td>
                  <td className="py-3 px-4 font-medium">{tx.description}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">
                    {new Date(tx.createdAt).toLocaleDateString('fr-FR')}
                  </td>
                  <td
                    className={`py-3 px-4 font-mono tabular-nums text-right font-semibold ${
                      tx.direction === 'credit' ? 'text-emerald-600 dark:text-emerald-400' : ''
                    }`}
                  >
                    {tx.direction === 'credit' ? '+' : '−'}
                    {formatMoney(tx.amount, tx.currency)}
                  </td>
                  <td className="py-3 px-4"><StatusText status={tx.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {detail && (
          <div className="p-6 rounded-2xl bg-[#071A33] text-white space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold">Détail · {detail.reference}</h2>
              <button type="button" onClick={() => setDetail(null)} className="text-xs text-slate-300 hover:text-white">
                Fermer
              </button>
            </div>
            <p className="text-sm text-slate-200">{detail.description}</p>
            <p className="text-xs text-slate-400">
              Contrepartie : {detail.counterparty || '—'} · Date : {new Date(detail.createdAt).toLocaleString('fr-FR')}
            </p>
          </div>
        )}
      </div>
    </ClientLayout>
  );
}

export function NotificationsPage() {
  const { dashboard, refreshDashboard } = useAuth();
  if (!dashboard) return null;

  const markRead = async (id: string) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    await refreshDashboard();
  };

  const markAll = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    await refreshDashboard();
  };

  const remove = async (id: string) => {
    await apiFetch(`/api/notifications/${id}`, { method: 'DELETE' });
    await refreshDashboard();
  };

  return (
    <ClientLayout>
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
            Notifications
          </h1>
          <button type="button" onClick={markAll} className="text-xs font-semibold text-[#FF6B00] hover:underline">
            Tout marquer comme lu
          </button>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-white/10 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10">
          {dashboard.notifications.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">Aucune notification.</p>
          ) : (
            dashboard.notifications.map((n) => (
              <div key={n.id} className="p-5 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className={`text-sm ${n.isRead ? 'text-slate-600 dark:text-slate-300' : 'font-semibold text-[#071A33] dark:text-white'}`}>
                    {n.title} {!n.isRead && <span className="text-[#FF6B00] text-xs ml-1">· Nouveau</span>}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{n.body}</p>
                  <p className="text-[11px] text-slate-400">
                    {n.category} · {new Date(n.createdAt).toLocaleString('fr-FR')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!n.isRead && (
                    <button type="button" onClick={() => markRead(n.id)} className="text-xs text-[#FF6B00] hover:underline">
                      Lu
                    </button>
                  )}
                  <button type="button" onClick={() => remove(n.id)} aria-label="Supprimer" className="p-1 text-slate-400 hover:text-rose-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </ClientLayout>
  );
}

export function ProfileSettingsPage({ mode = 'profile' }: { mode?: 'profile' | 'settings' }) {
  const { dashboard, refreshDashboard } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [form, setForm] = useState({
    firstName: dashboard?.user.firstName || '',
    lastName: dashboard?.user.lastName || '',
    phone: dashboard?.user.phone || '',
    country: dashboard?.user.country || '',
    preferredCurrency: (dashboard?.user.preferredCurrency || 'EUR') as Currency,
  });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [msg, setMsg] = useState<string | null>(null);

  if (!dashboard) return null;

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    await apiFetch('/api/profile', { method: 'PUT', body: JSON.stringify(form) });
    await refreshDashboard();
    setMsg('Profil mis à jour.');
  };

  const savePw = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/profile/password', {
        method: 'POST',
        body: JSON.stringify(pwForm),
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setMsg(res.message);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Erreur mot de passe.');
    }
  };

  return (
    <ClientLayout>
      <div className="space-y-8 max-w-2xl">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
          {mode === 'settings' ? 'Paramètres' : 'Mon profil'}
        </h1>

        {msg && <p className="text-sm font-medium text-[#FF6B00]">{msg}</p>}

        <form onSubmit={saveProfile} className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} placeholder="Prénom" className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
            <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} placeholder="Nom" className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Téléphone" className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
            <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Pays" className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
          </div>
          <select value={form.preferredCurrency} onChange={(e) => setForm({ ...form, preferredCurrency: e.target.value as Currency })} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#071A33] text-sm">
            <option value="EUR">EUR</option>
            <option value="USD">USD</option>
            <option value="XOF">XOF</option>
            <option value="CAD">CAD</option>
            <option value="GBP">GBP</option>
          </select>
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#FF6B00] text-white text-sm font-semibold">
            Enregistrer
          </button>
        </form>

        <div className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold">Apparence de l’interface</p>
            <p className="text-xs text-slate-500">Mode actuel : {theme === 'dark' ? 'Sombre' : 'Clair'}</p>
          </div>
          <button type="button" onClick={toggleTheme} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-sm font-medium">
            Basculer en mode {theme === 'dark' ? 'clair' : 'sombre'}
          </button>
        </div>

        <form onSubmit={savePw} className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-3">
          <h2 className="font-display text-base font-semibold">Changer le mot de passe</h2>
          <input type="password" required placeholder="Mot de passe actuel" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
          <input type="password" required minLength={8} placeholder="Nouveau mot de passe" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
          <input type="password" required minLength={8} placeholder="Confirmer" value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#071A33] dark:bg-[#FF6B00] text-white text-sm font-semibold">
            Mettre à jour
          </button>
        </form>
      </div>
    </ClientLayout>
  );
}

export function DocumentsPage() {
  const { dashboard } = useAuth();
  if (!dashboard) return null;

  const downloadSummary = () => {
    const lines = [
      'NEXUS BANK — RELEVÉ DE DÉMONSTRATION',
      '===================================',
      `Titulaire : ${dashboard.user.firstName} ${dashboard.user.lastName}`,
      `Identifiant client : ${dashboard.user.clientId}`,
      `Compte démo : ${dashboard.account.demoAccountNumber}`,
      `Solde démo : ${formatMoney(dashboard.account.balance, dashboard.account.currency)}`,
      `Date : ${new Date().toLocaleString('fr-FR')}`,
      '',
      'Ce document est généré uniquement à des fins de démonstration.',
      '',
      'DERNIÈRES TRANSACTIONS :',
      ...dashboard.transactions.slice(0, 15).map(
        (t) => `${t.reference} | ${new Date(t.createdAt).toLocaleDateString('fr-FR')} | ${t.direction === 'credit' ? '+' : '-'}${t.amount.toFixed(2)} ${t.currency} | ${t.description}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-releve-demo-${dashboard.user.clientId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ClientLayout>
      <div className="space-y-6 max-w-3xl">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
          Documents de démonstration
        </h1>
        <div className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold">Relevé récapitulatif de démonstration</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compte {dashboard.account.demoAccountNumber} · {dashboard.transactions.length} opérations
            </p>
          </div>
          <button
            type="button"
            onClick={downloadSummary}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FF6B00] text-white text-xs font-semibold whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Télécharger</span>
          </button>
        </div>
      </div>
    </ClientLayout>
  );
}

export function SupportPage() {
  const { dashboard, refreshDashboard } = useAuth();
  const [form, setForm] = useState({ category: 'Compte digital', subject: '', message: '' });
  const [msg, setMsg] = useState<string | null>(null);

  if (!dashboard) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    await apiFetch('/api/support', { method: 'POST', body: JSON.stringify(form) });
    setForm({ category: 'Compte digital', subject: '', message: '' });
    await refreshDashboard();
    setMsg('Ticket d’assistance créé.');
  };

  return (
    <ClientLayout>
      <div className="space-y-8 max-w-3xl">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#071A33] dark:text-white">
          Assistance client
        </h1>

        <form onSubmit={submit} className="p-6 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#071A33] text-sm">
              <option>Compte digital</option>
              <option>Dépôts</option>
              <option>Retraits</option>
              <option>Cartes virtuelles</option>
              <option>Affiliation</option>
              <option>Sécurité</option>
            </select>
            <input required placeholder="Objet" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
          </div>
          <textarea required rows={4} placeholder="Décrivez votre demande..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm" />
          {msg && <p className="text-sm font-medium text-emerald-600">{msg}</p>}
          <button type="submit" className="px-6 py-2.5 rounded-lg bg-[#FF6B00] text-white text-sm font-semibold">
            Envoyer la demande
          </button>
        </form>

        <div className="space-y-3">
          {dashboard.supportMessages.map((s) => (
            <div key={s.id} className="p-5 rounded-2xl bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-4">
                <p className="font-semibold text-sm">{s.subject}</p>
                <StatusText status={s.status} />
              </div>
              <p className="text-xs text-slate-500">{s.reference} · {s.category}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">{s.message}</p>
              {s.adminReply && (
                <p className="text-xs p-3 rounded-lg bg-[#F3F5F8] dark:bg-[#071A33] text-[#071A33] dark:text-slate-200">
                  <strong>Réponse support :</strong> {s.adminReply}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </ClientLayout>
  );
}
