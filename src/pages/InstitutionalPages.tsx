import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Mail, MessageCircle } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { apiFetch } from '../lib/api.ts';

const ABOUT_IMG = '/src/assets/images/about_nexus_hq_1798563232577.jpg';

export function AboutPage() {
  return (
    <PublicLayout>
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 space-y-16">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-sm font-medium text-[#FF6B00]">À propos de NEXUS BANK</p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#071A33] dark:text-white text-balance">
              Une nouvelle vision de la banque digitale.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              NEXUS BANK est un projet de néobanque digitale de démonstration imaginé pour offrir une expérience financière limpide, rapide et accessible depuis n’importe quel écran.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Note de transparence : NEXUS BANK fonctionne exclusivement en environnement de démonstration et ne revendique aucun agrément bancaire ni partenariat avec des établissements tiers.
            </p>
          </div>
          <div className="lg:col-span-6 rounded-2xl overflow-hidden bg-[#071A33] aspect-[4/3]">
            <img
              src={ABOUT_IMG}
              alt="Siège architectural moderne de NEXUS BANK"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-8 border-t border-slate-200 dark:border-white/10 pt-12">
          <div className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#071A33] dark:text-white">
              Notre vision
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Rendre la consultation, la simulation et la gestion des opérations courantes intuitives, transparentes et agréables à utiliser sur mobile comme sur ordinateur.
            </p>
          </div>
          <div className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#071A33] dark:text-white">
              Notre approche technologique
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Architecture Full-Stack unifiée (React, TypeScript, Express, migrations Supabase PostgreSQL avec RLS et templates e-mail Resend), conçue pour des évolutions futures maîtrisées.
            </p>
          </div>
          <div className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#071A33] dark:text-white">
              Nos valeurs
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Clarté des montants, protection des données entre comptes clients, traçabilité des opérations administratives et sobriété de l’interface.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#071A33] text-white p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold">Prêt à découvrir l’interface ?</h2>
            <p className="text-sm text-slate-300">Créez un compte de démonstration en quelques instants.</p>
          </div>
          <Link
            to="/inscription"
            className="px-6 py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold whitespace-nowrap text-center transition-colors"
          >
            Ouvrir un compte
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}

const FAQ_CATEGORIES: Record<string, { q: string; a: string }[]> = {
  'Création de compte': [
    {
      q: 'Quels champs sont demandés à l’inscription ?',
      a: 'Uniquement vos informations de profil (nom, prénom, e-mail, téléphone, pays, devise préférée) et un mot de passe. Aucun document d’identité réel n’est demandé en démonstration.',
    },
    {
      q: 'Comment vérifier mon adresse e-mail ?',
      a: 'Un code OTP à 6 chiffres est généré à l’inscription. Lorsque Resend n’est pas configuré, le code de démonstration s’affiche directement dans l’interface pour faciliter les tests.',
    },
  ],
  'Comptes & Dépôts': [
    {
      q: 'Mon solde est-il crédité automatiquement après un dépôt ?',
      a: 'Non. Conformément aux règles de sécurité, toute demande de dépôt reste en attente jusqu’à validation administrative idempotente.',
    },
    {
      q: 'L’identifiant de compte est-il un vrai IBAN ?',
      a: 'Non. Chaque compte reçoit un identifiant réservé à la démonstration au format NXD-AAAA-XXXX-XXXX.',
    },
  ],
  'Retraits & Virements': [
    {
      q: 'Puis-je retirer plus que mon solde disponible ?',
      a: 'Non. Le serveur vérifie le solde disponible en tenant compte des retraits déjà en attente.',
    },
    {
      q: 'Comment les doubles virements sont-ils évités ?',
      a: 'Chaque virement interne et rechargement de carte utilise une clé d’idempotence unique vérifiée côté serveur.',
    },
  ],
  'Cartes & Financements': [
    {
      q: 'Les cartes virtuelles fonctionnent-elles chez de vrais commerçants ?',
      a: 'Non. Les cartes NEXUS Classic, Premium et Virtual sont strictement fictives et réservées à l’environnement de démonstration.',
    },
    {
      q: 'Le simulateur de prêt vaut-il accord de crédit ?',
      a: 'Non. Les mensualités calculées sont purement indicatives et ne constituent jamais une offre contractuelle.',
    },
  ],
  'Affiliation & Sécurité': [
    {
      q: 'Quand puis-je transférer mon bonus d’affiliation ?',
      a: 'Dès qu’un bonus atteint le statut « Validé », le bouton « TRANSFÉRER VERS MON COMPTE » crédite votre solde de démonstration en une seule opération protégée contre le double transfert.',
    },
    {
      q: 'Les clés secrètes sont-elles exposées dans le navigateur ?',
      a: 'Non. Les clés Resend, Supabase service role et les secrets de session restent strictement côté serveur.',
    },
  ],
};

export function FaqPage() {
  const categories = Object.keys(FAQ_CATEGORIES);
  const [selectedCat, setSelectedCat] = useState(categories[0]);
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <PublicLayout>
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
        <div className="space-y-3">
          <p className="text-sm font-medium text-[#FF6B00]">Centre d’aide</p>
          <h1 className="font-display text-4xl font-bold text-[#071A33] dark:text-white">
            Foire aux questions
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCat(cat);
                setOpenIdx(0);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                selectedCat === cat
                  ? 'bg-[#071A33] text-white dark:bg-[#FF6B00]'
                  : 'bg-white dark:bg-[#0D2444] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-[#FF6B00]/60'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="divide-y divide-slate-200 dark:divide-white/10 border-y border-slate-200 dark:border-white/10">
          {FAQ_CATEGORIES[selectedCat].map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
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
                  <p className="pb-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </PublicLayout>
  );
}

export function ContactPage() {
  const [form, setForm] = useState({ fullName: '', email: '', subject: '', message: '' });
  const [status, setStatus] = useState<{ type: 'idle' | 'ok' | 'err'; text?: string }>({ type: 'idle' });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus({ type: 'idle' });
    try {
      const res = await apiFetch<{ message: string }>('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setStatus({ type: 'ok', text: res.message });
      setForm({ fullName: '', email: '', subject: '', message: '' });
    } catch (err) {
      setStatus({ type: 'err', text: err instanceof Error ? err.message : 'Erreur d’envoi.' });
    }
  };

  return (
    <PublicLayout>
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid md:grid-cols-12 gap-12">
        <div className="md:col-span-5 space-y-5">
          <p className="text-sm font-medium text-[#FF6B00]">Assistance & Contact</p>
          <h1 className="font-display text-4xl font-bold text-[#071A33] dark:text-white">
            Parlons de votre projet
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Écrivez-nous pour toute question relative à la plateforme NEXUS BANK de démonstration.
          </p>
          <div className="space-y-3 pt-2 text-sm">
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-[#FF6B00]" />
              <span>support@nexusbank-demo.local</span>
            </div>
            <div className="flex items-center gap-3">
              <MessageCircle className="w-4 h-4 text-[#FF6B00]" />
              <span>+33 6 00 00 00 00 (WhatsApp démo)</span>
            </div>
          </div>
        </div>
        <form onSubmit={submit} className="md:col-span-7 space-y-4 bg-white dark:bg-[#0D2444] p-7 rounded-2xl border border-slate-200 dark:border-white/10">
          <input
            required
            placeholder="Nom complet"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
          />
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
            placeholder="Objet"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
          />
          <textarea
            required
            rows={5}
            placeholder="Votre message"
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-transparent text-sm focus:outline-none focus:border-[#FF6B00]"
          />
          {status.type === 'ok' && <p className="text-sm text-emerald-600 dark:text-emerald-400">{status.text}</p>}
          {status.type === 'err' && <p className="text-sm text-rose-600 dark:text-rose-400">{status.text}</p>}
          <button
            type="submit"
            className="w-full py-3 rounded-lg bg-[#FF6B00] hover:bg-[#FF8A00] text-white text-sm font-semibold transition-colors"
          >
            Envoyer
          </button>
        </form>
      </section>
    </PublicLayout>
  );
}
