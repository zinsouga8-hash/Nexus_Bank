# NEXUS BANK — Application Full-Stack de Néobanque (Démonstration)

Application web Full-Stack responsive de néobanque digitale construite avec **React**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **Node.js/Express**, **migrations Supabase PostgreSQL (RLS)** et **Resend**.

> **Avertissement** : environnement strictement de démonstration. Aucun fonds réel, aucun transfert bancaire effectif, aucune carte utilisable auprès de commerçants réels et aucune offre de crédit contractuelle.

## Architecture unifiée (1 seul Web Service Render)

- `src/` : Frontend React + React Router + Recharts + identité bleu marine (`#071A33`, `#102B4C`) & orange fluo (`#FF6B00`, `#FF8A00`).
- `backend/` : API REST Express, sécurité (`scrypt`, sessions, CSRF, rate limiting, RBAC), templates e-mail Resend, magasin transactionnel idempotent.
- `shared/` : Types TypeScript et schémas de validation Zod partagés.
- `migrations/001_initial_schema.sql` : Schéma PostgreSQL complet pour Supabase (18 tables principales + tables de sécurité et politiques Row Level Security).
- `tests/nexus.test.ts` : Suite de tests automatisés (`node:test`).
- `server.ts` : Point d'entrée unique servant l'API (`/api/*`, `/api/health`) et les fichiers statiques `dist/` avec routage SPA React.

## 1. Installation

```bash
npm install
```

## 2. Variables d'environnement

Copiez `.env.example` vers `.env` et renseignez :

- `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `RESEND_API_KEY`, `EMAIL_FROM`
- `APP_URL`, `SESSION_SECRET`
- `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`
- `SUPPORT_EMAIL`, `SUPPORT_WHATSAPP`

Sans `DATABASE_URL`, le serveur bascule automatiquement sur un magasin transactionnel local persistant (`.data/nexus-store.json`) permettant de tester l'application immédiatement. Sans `RESEND_API_KEY`, les codes OTP et e-mails sont journalisés en mode aperçu côté serveur.

## 3. Configuration Supabase

1. Créez un projet Supabase.
2. Exécutez `migrations/001_initial_schema.sql` dans l'éditeur SQL de Supabase.
3. Configurez `DATABASE_URL` (chaîne de connexion PostgreSQL avec SSL).

## 4. Configuration Resend

1. Créez une clé API dans Resend.
2. Validez votre domaine d'envoi.
3. Définissez `RESEND_API_KEY` et `EMAIL_FROM` uniquement côté serveur.

## 5. Création du premier Super Admin

- Option recommandée en production : définissez `SUPER_ADMIN_EMAIL` et `SUPER_ADMIN_PASSWORD` dans les variables d'environnement Render.
- Option aperçu / premier lancement : rendez-vous sur `/admin` pour utiliser le formulaire unique de configuration initiale du Super Admin (verrouillé définitivement après création).

## 6. Développement, Tests & Build

```bash
npm run dev          # Serveur unifié Express + Vite sur le port 3000
npm run lint         # Vérification TypeScript (tsc --noEmit)
npm run test         # Exécution des tests automatisés
npm run build        # Compilation frontend dans dist/
npm start            # Lancement production (API + SPA statique)
```

## 7. Déploiement Render (Web Service unique)

- **Build Command** : `npm install && npm run build`
- **Start Command** : `npm start`
- **Health Check Path** : `/api/health`
- Configurez ensuite votre nom de domaine personnalisé dans l'onglet *Custom Domains* de Render (certificat SSL automatique).
