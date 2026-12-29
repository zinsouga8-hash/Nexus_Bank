import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  ChevronDown,
  CreditCard,
  Gift,
  Landmark,
  Lock,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { BankCardVisual } from '../components/BankCardVisual.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';

const HERO_IMG = '/src/assets/images/hero_nexus_bank_1798563231859.jpg';
const MOBILE_IMG = '/src/assets/images/mobile_banking_life_1798563232542.jpg';
const SECURITY_IMG = '/src/assets/images/security_vault_glass_1798563232867.jpg';

const SERVICES = [
  {
    num: '01',
    title: 'Compte digital',
    desc: 'Consultez votre solde de démonstration, votre identifiant unique et suivez vos opérations en temps réel.',
    icon: Wallet,
    to: '/inscription',
    span: 'md:col-span-2',
  },
  {
    num: '02',
    title: 'Dépôts',
    desc: 'Soumettez une demande de dépôt avec référence et justificatif, validée par notre équipe avant crédit.',
    icon: ArrowDownLeft,
    to: '/inscription',
    span: '',
  },
  {
    num: '03',
    title: 'Retraits',
    desc: 'Initiez des demandes de retrait simulées plafonnées à votre solde disponible avec suivi des statuts.',
    icon: ArrowUpRight,
    to: '/inscription',
    span: '',
  },
  {
    num: '04',
    title: 'Virements internes',
    desc: 'Transférez des fonds de démonstration entre bénéficiaires enregistrés avec protection anti-doublon.',
    icon: Send,
    to: '/inscription',
    span: '',
  },
  {
    num: '05',
    title: 'Cartes virtuelles',
    desc: 'Gérez vos cartes Classic, Premium et Virtual : blocage, masquage des numéros et rechargement instantané.',
    icon: CreditCard,
    to: '/inscription',
    span: '',
  },
  {
    num: '06',
    title: 'Financements',
    desc: 'Simulez vos mensualités indicatives et suivez l’instruction complète de votre demande de projet.',
    icon: Landmark,
    to: '/inscription',
    span: '',
  },
  {
    num: '07',
    title: 'Programme d’affiliation',
    desc: 'Partagez votre code personnel, suivez vos filleuls et transférez vos bonus de démonstration validés.',
    icon: Gift,
    to: '/inscription',
    span: 'md:col-span-2',
  },
];

const ADVANTAGES = [
  { title: 'Gestion simplifiée', desc: 'Toutes vos opérations réunies dans une interface claire et rapide.', icon: Wallet },
  { title: 'Expérience mobile', desc: 'Navigation pensée pour le pouce avec barre d’actions inférieure dédiée.', icon: Smartphone },
  { title: 'Notifications', desc: 'Alertes instantanées dans l’application et modèles e-mails Resend.', icon: Bell },
  { title: 'Suivi des opérations', desc: 'Historique filtrable, triable et consultable en détail à tout moment.', icon: ArrowRight },
  { title: 'Gestion des cartes', desc: 'Contrôlez le statut et le solde de chaque carte virtuelle en un clic.', icon: CreditCard },
  { title: 'Programme de récompenses', desc: 'Suivez chaque parrainage et transférez vos bonus sans double crédit.', icon: Gift },
];

const HOME_FAQS = [
  {
    q: 'NEXUS BANK est-il un environnement de démonstration ?',
    a: 'Oui. Cette plateforme sert exclusivement à la démonstration : aucun fonds réel, aucun virement bancaire effectif et aucune carte utilisable chez des commerçants réels ne sont émis.',
  },
  {
    q: 'Comment sont validés les dépôts de démonstration ?',
    a: 'Chaque demande de dépôt passe en statut « En attente ». Le crédit sur votre solde de démonstration intervient uniquement après validation par un administrateur, avec protection idempotente.',
  },
  {
    q: 'Comment fonctionne le programme d’affiliation ?',
    a: 'Chaque client reçoit un code unique (ex. NEXUS-MARIANO-2026). Lorsque vos filleuls s’inscrivent et vérifient leur adresse e-mail, le bonus validé peut être transféré vers votre compte principal.',
  },
  {
    q: 'Mes données de démonstration sont-elles isolées ?',
    a: 'Oui. Le backend vérifie systématiquement la session et les permissions sur chaque route, et le schéma Supabase PostgreSQL applique des politiques Row Level Security (RLS) par utilisateur.',
  },
];

export function LandingPage() {
  const { loginDemoClient } = useAuth();
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [demoLoading, setDemoLoading] = useState(false);

  const [contactForm, setContactForm] = useState({
    fullName: '',
    email: '',
    subject: '',
    message: '',
  });
  const [contactState, setContactState] = useState<{ type: 'idle' | 'ok' | 'err'; text?: string }>({
    type: 'idle',
  });

  const handleOpenDemo = async () => {
    setDemoLoading(true);
    try {
      await loginDemoClient();
      navigate('/app');
    } catch {
      navigate('/connexion');
    } finally {
      setDemoLoading(false);
    }
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setContactState({ type: 'idle' });
    try {
      const res = await apiFetch<{ message: string }>('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify(contactForm),
      });
      setContactState({ type: 'ok', text: res.message });
      setContactForm({ fullName: '', email: '', subject: '', message: '' });
    } catch (err) {
      setContactState({
        type: 'err',
        text: err instanceof Error ? err.message : 'Impossible d’envoyer le message.',
      });
    }
  };

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#071A33] text-white">
        <img
          src={HERO_IMG}
          alt="Quartier financier international au crépuscule"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#071A33]/95 via-[#071A33]/82 to-[#071A33]/45"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-sm font-medium text-[#FF8A00]">
              Néobanque digitale internationale · Environnement de démonstration
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold leading-[1.08] tracking-tight text-balance">
              Votre argent. Votre liberté. Votre avenir.
            </h1>
            <p className="text-base sm:text-lg text-slate-200 max-w-xl leading-relaxed">
              Découvrez une nouvelle expérience bancaire pensée pour simplifier votre quotidien et vous accompagner dans vos projets.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/inscription"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <span>Ouvrir un compte</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#services"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/25 hover:border-white/50 text-white text-sm font-medium transition-colors whitespace-nowrap"
              >
                <span>Découvrir nos services</span>
              </a>
              <button
                type="button"
                onClick={handleOpenDemo}
                disabled={demoLoading}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <span>{demoLoading ? 'Ouverture...' : 'Explorer le compte démo'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="max-w-md mx-auto lg:ml-auto space-y-4">
              <BankCardVisual
                tier="premium"
                holderName="MARIANO LAURENT"
                maskedNumber="4599 •••• •••• 7428"
                expiry="09/29"
                cvv="418"
                balance={2450}
                currency="EUR"
              />
              <div className="flex items-center justify-between text-xs text-slate-300 px-1">
                <span>Carte virtuelle de démonstration</span>
                <span className="font-mono tabular-nums text-white">NXD-2026-8841-0192</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Bento Grid */}
      <section id="services" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-2xl mb-12 space-y-3">
          <p className="text-sm font-medium text-[#FF6B00]">Nos services</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#071A33] dark:text-white text-balance">
            Une suite bancaire complète, pensée pour la clarté
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SERVICES.map((svc) => {
            const Icon = svc.icon;
            return (
              <Link
                key={svc.num}
                to={svc.to}
                className={`group p-7 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D2444] hover:border-[#FF6B00]/60 transition-colors flex flex-col justify-between gap-6 ${svc.span}`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {svc.num}.
                    </span>
                    <Icon className="w-5 h-5 text-[#FF6B00]" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#071A33] dark:text-white">
                    {svc.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-prose">
                    {svc.desc}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#071A33] dark:text-white group-hover:text-[#FF6B00] transition-colors">
                  <span>Accéder</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Advantages Split */}
      <section className="bg-white dark:bg-[#0A1E36] border-y border-slate-200 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 grid lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden min-h-[320px] bg-[#071A33]">
            <img
              src={MOBILE_IMG}
              alt="Paiement mobile moderne dans un espace architectural"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#071A33]/85 via-[#071A33]/25 to-transparent"
            />
            <div className="absolute bottom-6 left-6 right-6 text-white space-y-1">
              <p className="text-sm font-semibold">Conçu pour le quotidien mobile</p>
              <p className="text-xs text-slate-200">
                Virement, retrait, dépôt, prêt et affiliation accessibles au pouce.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center space-y-8">
            <div className="space-y-3">
              <p className="text-sm font-medium text-[#FF6B00]">Avantages</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#071A33] dark:text-white text-balance">
                L’essentiel de vos opérations, sans friction
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
              {ADVANTAGES.map((adv) => {
                const Icon = adv.icon;
                return (
                  <div key={adv.title} className="space-y-1.5 border-t border-slate-200 dark:border-white/10 pt-4">
                    <div className="flex items-center gap-2.5 text-[#071A33] dark:text-white">
                      <Icon className="w-4 h-4 text-[#FF6B00] shrink-0" />
                      <h3 className="text-base font-semibold">{adv.title}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {adv.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Security Section */}
      <section className="relative overflow-hidden bg-[#071A33] text-white">
        <img
          src={SECURITY_IMG}
          alt="Structure architecturale en verre et titane symbolisant la protection des données"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#071A33]/95 via-[#071A33]/85 to-[#071A33]/70"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 grid md:grid-cols-2 gap-12 items-center">
          <div className="space-y-5">
            <p className="text-sm font-medium text-[#FF8A00]">Sécurité & Confidentialité</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
              Une architecture conçue pour protéger chaque opération
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              NEXUS BANK met en œuvre les bonnes pratiques modernes de sécurité logicielle dans son environnement de démonstration, sans formuler de promesses réglementaires non vérifiées.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <ShieldCheck className="w-5 h-5 text-[#FF8A00]" />
              <h3 className="text-sm font-semibold">Contrôle d’accès strict</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Sessions sécurisées, vérification RBAC côté serveur et politiques RLS sur PostgreSQL.
              </p>
            </div>
            <div className="p-5 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <Lock className="w-5 h-5 text-[#FF8A00]" />
              <h3 className="text-sm font-semibold">Intégrité transactionnelle</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Clés d’idempotence anti-doublon, soldes non négatifs et journalisation d’audit.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Preview */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#FF6B00]">Questions fréquentes</p>
            <h2 className="font-display text-3xl font-bold text-[#071A33] dark:text-white">
              Réponses rapides
            </h2>
          </div>
          <Link to="/faq" className="text-sm font-medium text-[#FF6B00] hover:underline whitespace-nowrap">
            Voir toute la FAQ
          </Link>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-white/10 border-y border-slate-200 dark:border-white/10">
          {HOME_FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left"
                >
                  <span className="text-base font-medium text-[#071A33] dark:text-white">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-500 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180 text-[#FF6B00]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="pb-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Contact Section */}
      <section className="bg-white dark:bg-[#0A1E36] border-t border-slate-200 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 grid lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <p className="text-sm font-medium text-[#FF6B00]">Contact</p>
              <h2 className="font-display text-3xl font-bold text-[#071A33] dark:text-white">
                Besoin d’informations ?
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Notre équipe support répond à vos questions concernant l’environnement de démonstration NEXUS BANK.
              </p>
            </div>
            <div className="space-y-4 text-sm">
              <div className="flex items-center gap-3 text-[#071A33] dark:text-white">
                <Mail className="w-4 h-4 text-[#FF6B00]" />
                <span>support@nexusbank-demo.local</span>
              </div>
              <div className="flex items-center gap-3 text-[#071A33] dark:text-white">
                <MessageCircle className="w-4 h-4 text-[#FF6B00]" />
                <span>WhatsApp Support : +33 6 00 00 00 00</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleContactSubmit} className="lg:col-span-7 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Nom complet
                </label>
                <input
                  type="text"
                  required
                  value={contactForm.fullName}
                  onChange={(e) => setContactForm({ ...contactForm, fullName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#071A33] text-sm text-[#071A33] dark:text-white focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Adresse e-mail
                </label>
                <input
                  type="email"
                  required
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#071A33] text-sm text-[#071A33] dark:text-white focus:outline-none focus:border-[#FF6B00]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Objet
              </label>
              <input
                type="text"
                required
                value={contactForm.subject}
                onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#071A33] text-sm text-[#071A33] dark:text-white focus:outline-none focus:border-[#FF6B00]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Message
              </label>
              <textarea
                required
                rows={4}
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#071A33] text-sm text-[#071A33] dark:text-white focus:outline-none focus:border-[#FF6B00]"
              />
            </div>

            {contactState.type === 'ok' && (
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                {contactState.text}
              </p>
            )}
            {contactState.type === 'err' && (
              <p className="text-sm font-medium text-rose-700 dark:text-rose-400">
                {contactState.text}
              </p>
            )}

            <button
              type="submit"
              className="px-6 py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold transition-colors"
            >
              Envoyer le message
            </button>
          </form>
        </div>
      </section>
    </PublicLayout>
  );
}
