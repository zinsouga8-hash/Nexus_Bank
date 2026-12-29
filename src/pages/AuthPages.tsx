import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { NexusLogo } from '../components/NexusLogo.tsx';
import { apiFetch } from '../lib/api.ts';

export function LoginPage() {
  const { login, loginDemoClient } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [demoHint, setDemoHint] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user = await login(email, password);
      navigate(user.adminRole ? '/admin' : '/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoClient = async () => {
    setError(null);
    setBusy(true);
    try {
      await loginDemoClient();
      navigate('/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Accès démo indisponible.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string; demoOtpPreview?: string }>(
        '/api/auth/request-otp',
        { method: 'POST', body: JSON.stringify({ email, purpose: 'password_reset' }) }
      );
      setMessage(res.message);
      if (res.demoOtpPreview) setDemoHint(res.demoOtpPreview);
      setMode('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code: otpCode, newPassword }),
      });
      setMessage(res.message);
      setMode('login');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Réinitialisation impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F3F5F8] dark:bg-[#071A33] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#FF6B00]">
            <ArrowLeft className="w-4 h-4" />
            <span>Accueil</span>
          </Link>
          <NexusLogo size="sm" />
        </div>

        <div className="bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 rounded-2xl p-7 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-[#071A33] dark:text-white">
              {mode === 'login' ? 'Connexion' : mode === 'forgot' ? 'Mot de passe oublié' : 'Nouveau mot de passe'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {mode === 'login'
                ? 'Accédez à votre espace client de démonstration.'
                : 'Recevez un code OTP à 6 chiffres pour sécuriser la réinitialisation.'}
            </p>
          </div>

          {error && <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>}
          {message && <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">{message}</p>}
          {demoHint && (
            <p className="text-xs font-mono bg-[#071A33] text-white px-3 py-2 rounded-lg">
              Code OTP démo : {demoHint}
            </p>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Adresse e-mail
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Mot de passe
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {busy ? 'Connexion...' : 'Se connecter'}
              </button>
              <button
                type="button"
                onClick={handleDemoClient}
                disabled={busy}
                className="w-full py-2.5 rounded-lg border border-slate-300 dark:border-white/15 text-sm font-medium text-[#071A33] dark:text-white hover:border-[#FF6B00] transition-colors"
              >
                Explorer le compte démo client
              </button>
              <div className="flex items-center justify-between text-xs pt-2 text-slate-500 dark:text-slate-400">
                <button type="button" onClick={() => setMode('forgot')} className="hover:text-[#FF6B00]">
                  Mot de passe oublié ?
                </button>
                <Link to="/inscription" className="text-[#FF6B00] font-medium hover:underline">
                  Ouvrir un compte
                </Link>
              </div>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleRequestReset} className="space-y-4">
              <input
                type="email"
                required
                placeholder="Votre adresse e-mail"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold"
              >
                Envoyer le code OTP
              </button>
              <button type="button" onClick={() => setMode('login')} className="w-full text-xs text-slate-500 hover:text-[#FF6B00]">
                Retour à la connexion
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleReset} className="space-y-4">
              <input
                required
                maxLength={6}
                placeholder="Code OTP à 6 chiffres"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent font-mono text-sm focus:outline-none focus:border-[#FF6B00]"
              />
              <input
                required
                type="password"
                minLength={8}
                placeholder="Nouveau mot de passe (min. 8 car.)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold"
              >
                Réinitialiser
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { register, refreshDashboard } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    country: 'France',
    preferredCurrency: 'EUR',
    password: '',
    confirmPassword: '',
    referralCode: params.get('ref') || '',
    acceptTerms: false,
  });
  const [otpCode, setOtpCode] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await register(form);
      if (res.demoOtpPreview) setDemoOtpHint(res.demoOtpPreview);
      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inscription impossible.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiFetch('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: form.email,
          code: otpCode,
          purpose: 'email_verify',
        }),
      });
      await refreshDashboard();
      navigate('/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Code invalide.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F3F5F8] dark:bg-[#071A33] px-4 py-10">
      <div className="w-full max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#FF6B00]">
            <ArrowLeft className="w-4 h-4" />
            <span>Accueil</span>
          </Link>
          <NexusLogo size="sm" />
        </div>

        <div className="bg-white dark:bg-[#0D2444] border border-slate-200 dark:border-white/10 rounded-2xl p-7 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-[#071A33] dark:text-white">
              {step === 'form' ? 'Ouvrir un compte démo' : 'Vérifier votre adresse e-mail'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {step === 'form'
                ? 'Aucun document d’identité réel n’est requis dans la version de démonstration.'
                : `Saisissez le code à 6 chiffres envoyé à ${form.email}.`}
            </p>
          </div>

          {error && <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>}

          {step === 'form' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  required
                  placeholder="Prénom"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
                />
                <input
                  required
                  placeholder="Nom"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  required
                  type="email"
                  placeholder="Adresse e-mail"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
                />
                <input
                  required
                  placeholder="Téléphone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  required
                  placeholder="Pays de résidence"
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
                />
                <select
                  value={form.preferredCurrency}
                  onChange={(e) => setForm({ ...form, preferredCurrency: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#071A33] text-sm focus:outline-none focus:border-[#FF6B00]"
                >
                  <option value="EUR">EUR — Euro</option>
                  <option value="USD">USD — Dollar US</option>
                  <option value="XOF">XOF — Franc CFA</option>
                  <option value="CAD">CAD — Dollar canadien</option>
                  <option value="GBP">GBP — Livre sterling</option>
                </select>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  required
                  type="password"
                  minLength={8}
                  placeholder="Mot de passe (min. 8 car.)"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
                />
                <input
                  required
                  type="password"
                  minLength={8}
                  placeholder="Confirmer le mot de passe"
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <input
                placeholder="Code d’affiliation (facultatif)"
                value={form.referralCode}
                onChange={(e) => setForm({ ...form, referralCode: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm font-mono focus:outline-none focus:border-[#FF6B00]"
              />
              <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.acceptTerms}
                  onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })}
                  className="mt-0.5 accent-[#FF6B00]"
                />
                <span>
                  J’accepte les conditions d’utilisation et comprends que NEXUS BANK est un environnement de démonstration sans fonds réels.
                </span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {busy ? 'Création...' : 'Créer mon compte démo'}
              </button>
              <p className="text-center text-xs text-slate-500">
                Déjà inscrit ?{' '}
                <Link to="/connexion" className="text-[#FF6B00] font-medium hover:underline">
                  Se connecter
                </Link>
              </p>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              {demoOtpHint && (
                <div className="p-3 rounded-lg bg-[#071A33] text-white text-xs font-mono">
                  Mode aperçu e-mail — Code OTP de démonstration : <strong className="text-[#FF8A00]">{demoOtpHint}</strong>
                </div>
              )}
              <input
                required
                maxLength={6}
                placeholder="000000"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="w-full px-4 py-3 text-center font-mono text-2xl tracking-[0.3em] rounded-lg border border-slate-300 dark:border-white/15 bg-transparent focus:outline-none focus:border-[#FF6B00]"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold"
              >
                {busy ? 'Vérification...' : 'Vérifier et accéder à mon espace'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/app')}
                className="w-full py-2 text-xs text-slate-500 hover:text-[#FF6B00]"
              >
                Passer pour l’instant
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
