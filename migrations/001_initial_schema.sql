-- =====================================================================
-- NEXUS BANK — Script SQL complet pour Supabase PostgreSQL
-- Environnement de démonstration (aucune opération financière réelle)
-- 100 % idempotent : peut être exécuté sans erreur dans le SQL Editor
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper pour mise à jour automatique de updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Rôles et Permissions RBAC
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(80) UNIQUE NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- 2. Utilisateurs
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id VARCHAR(32) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending')),
  referral_code VARCHAR(40) UNIQUE NOT NULL,
  referred_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Profils clients
CREATE TABLE IF NOT EXISTS public.profiles (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  country VARCHAR(80) NOT NULL,
  preferred_currency VARCHAR(6) NOT NULL DEFAULT 'EUR' CHECK (preferred_currency IN ('EUR', 'USD', 'XOF', 'CAD', 'GBP')),
  theme_preference VARCHAR(10) NOT NULL DEFAULT 'dark' CHECK (theme_preference IN ('light', 'dark')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Comptes de démonstration (aucun IBAN réel)
CREATE TABLE IF NOT EXISTS public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  demo_account_number VARCHAR(32) UNIQUE NOT NULL,
  label VARCHAR(100) NOT NULL DEFAULT 'Compte principal démo',
  currency VARCHAR(6) NOT NULL DEFAULT 'EUR' CHECK (currency IN ('EUR', 'USD', 'XOF', 'CAD', 'GBP')),
  balance NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (balance >= 0),
  affiliate_bonus_balance NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (affiliate_bonus_balance >= 0),
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'frozen', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON public.accounts(user_id);

-- 5. Bénéficiaires internes
CREATE TABLE IF NOT EXISTS public.beneficiaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  demo_account_number VARCHAR(32) NOT NULL,
  label VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_beneficiaries_user_id ON public.beneficiaries(user_id);

-- 6. Transactions unifiées
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference VARCHAR(48) UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
  type VARCHAR(32) NOT NULL CHECK (type IN ('deposit', 'withdrawal', 'transfer_in', 'transfer_out', 'card_topup', 'affiliate_bonus', 'bonus_transfer', 'admin_adjustment')),
  direction VARCHAR(10) NOT NULL CHECK (direction IN ('credit', 'debit')),
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  currency VARCHAR(6) NOT NULL,
  status VARCHAR(24) NOT NULL CHECK (status IN ('completed', 'pending', 'rejected', 'processing')),
  description TEXT NOT NULL,
  counterparty VARCHAR(140),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key VARCHAR(100) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_created ON public.transactions(user_id, created_at DESC);

-- 7. Dépôts (validation admin obligatoire, aucun auto-crédit)
CREATE TABLE IF NOT EXISTS public.deposits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference VARCHAR(48) UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  currency VARCHAR(6) NOT NULL,
  method VARCHAR(60) NOT NULL,
  external_reference VARCHAR(100),
  proof_filename VARCHAR(255),
  proof_mime VARCHAR(80),
  status VARCHAR(32) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verifying', 'approved', 'rejected', 'info_requested')),
  admin_comment TEXT,
  reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  credited_transaction_id UUID UNIQUE REFERENCES public.transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deposits_user_id ON public.deposits(user_id);
CREATE INDEX IF NOT EXISTS idx_deposits_status ON public.deposits(status);

-- 8. Retraits
CREATE TABLE IF NOT EXISTS public.withdrawals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference VARCHAR(48) UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  currency VARCHAR(6) NOT NULL,
  destination_label VARCHAR(140) NOT NULL,
  description TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verifying', 'approved', 'rejected')),
  admin_comment TEXT,
  reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  transaction_id UUID UNIQUE REFERENCES public.transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_withdrawals_user_id ON public.withdrawals(user_id);
CREATE INDEX IF NOT EXISTS idx_withdrawals_status ON public.withdrawals(status);

-- 9. Cartes bancaires virtuelles de démonstration
CREATE TABLE IF NOT EXISTS public.virtual_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
  holder_name VARCHAR(120) NOT NULL,
  tier VARCHAR(24) NOT NULL CHECK (tier IN ('classic', 'premium', 'virtual')),
  masked_number VARCHAR(24) NOT NULL,
  demo_last4 VARCHAR(4) NOT NULL,
  demo_expiry VARCHAR(5) NOT NULL,
  demo_cvv VARCHAR(3) NOT NULL,
  currency VARCHAR(6) NOT NULL DEFAULT 'EUR',
  balance NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (balance >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_virtual_cards_user_id ON public.virtual_cards(user_id);

CREATE TABLE IF NOT EXISTS public.card_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id UUID NOT NULL REFERENCES public.virtual_cards(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type VARCHAR(20) NOT NULL CHECK (type IN ('topup', 'admin_credit', 'admin_debit', 'demo_purchase')),
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  currency VARCHAR(6) NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Prêts & demandes de financement de démonstration
CREATE TABLE IF NOT EXISTS public.loan_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference VARCHAR(48) UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  full_name VARCHAR(140) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  monthly_income NUMERIC(18, 2) NOT NULL CHECK (monthly_income >= 0),
  requested_amount NUMERIC(18, 2) NOT NULL CHECK (requested_amount > 0),
  duration_months INTEGER NOT NULL CHECK (duration_months BETWEEN 6 AND 120),
  indicative_rate NUMERIC(5, 2) NOT NULL DEFAULT 4.90,
  indicative_monthly_payment NUMERIC(18, 2) NOT NULL,
  indicative_total NUMERIC(18, 2) NOT NULL,
  reason VARCHAR(120) NOT NULL,
  project_description TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'in_review', 'info_requested', 'approved_simulation', 'rejected', 'closed')),
  admin_comment TEXT,
  reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID UNIQUE NOT NULL REFERENCES public.loan_applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  principal NUMERIC(18, 2) NOT NULL CHECK (principal > 0),
  duration_months INTEGER NOT NULL,
  indicative_rate NUMERIC(5, 2) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'simulated_active' CHECK (status IN ('simulated_active', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Programme d'affiliation & récompenses
CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  referred_user_id UUID UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  referral_code_used VARCHAR(40) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'validated', 'rejected')),
  bonus_amount NUMERIC(18, 2) NOT NULL DEFAULT 25.00 CHECK (bonus_amount >= 0),
  currency VARCHAR(6) NOT NULL DEFAULT 'EUR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.referral_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id UUID NOT NULL REFERENCES public.referrals(id) ON DELETE CASCADE,
  referrer_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  amount NUMERIC(18, 2) NOT NULL CHECK (amount >= 0),
  currency VARCHAR(6) NOT NULL DEFAULT 'EUR',
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'validated', 'rejected', 'transferred')),
  trigger_event VARCHAR(80) NOT NULL DEFAULT 'Inscription vérifiée',
  transferred_transaction_id UUID UNIQUE REFERENCES public.transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  category VARCHAR(32) NOT NULL,
  title VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, created_at DESC);

-- 13. Support & contact
CREATE TABLE IF NOT EXISTS public.support_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference VARCHAR(48) UNIQUE NOT NULL,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  category VARCHAR(60) NOT NULL,
  subject VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  attachment_name VARCHAR(255),
  status VARCHAR(24) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  admin_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(140) NOT NULL,
  email VARCHAR(255) NOT NULL,
  subject VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Administrateurs
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role_code VARCHAR(50) NOT NULL REFERENCES public.roles(code) ON DELETE RESTRICT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Journal d'audit
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  actor_email VARCHAR(255),
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(100),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);

-- 16. Paramètres applicatifs
CREATE TABLE IF NOT EXISTS public.app_settings (
  key VARCHAR(80) PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. Sécurité: OTP, sessions et clés d'idempotence
CREATE TABLE IF NOT EXISTS public.otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  purpose VARCHAR(40) NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_codes_email ON public.otp_codes(email);

CREATE TABLE IF NOT EXISTS public.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.idempotency_keys (
  key VARCHAR(120) PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  response_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- Triggers updated_at (idempotents)
-- =====================================================================
DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_accounts_updated_at ON public.accounts;
CREATE TRIGGER trg_accounts_updated_at BEFORE UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_deposits_updated_at ON public.deposits;
CREATE TRIGGER trg_deposits_updated_at BEFORE UPDATE ON public.deposits FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_withdrawals_updated_at ON public.withdrawals;
CREATE TRIGGER trg_withdrawals_updated_at BEFORE UPDATE ON public.withdrawals FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_virtual_cards_updated_at ON public.virtual_cards;
CREATE TRIGGER trg_virtual_cards_updated_at BEFORE UPDATE ON public.virtual_cards FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_loan_applications_updated_at ON public.loan_applications;
CREATE TRIGGER trg_loan_applications_updated_at BEFORE UPDATE ON public.loan_applications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_referrals_updated_at ON public.referrals;
CREATE TRIGGER trg_referrals_updated_at BEFORE UPDATE ON public.referrals FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_referral_rewards_updated_at ON public.referral_rewards;
CREATE TRIGGER trg_referral_rewards_updated_at BEFORE UPDATE ON public.referral_rewards FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_support_messages_updated_at ON public.support_messages;
CREATE TRIGGER trg_support_messages_updated_at BEFORE UPDATE ON public.support_messages FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_app_settings_updated_at ON public.app_settings;
CREATE TRIGGER trg_app_settings_updated_at BEFORE UPDATE ON public.app_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =====================================================================
-- Row Level Security (RLS) — activé sur toutes les tables publiques
-- =====================================================================
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beneficiaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deposits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.virtual_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;

-- Politiques d'isolation stricte entre clients (idempotentes)
DROP POLICY IF EXISTS "users_self_select" ON public.users;
CREATE POLICY "users_self_select" ON public.users FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_self_all" ON public.profiles;
CREATE POLICY "profiles_self_all" ON public.profiles FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "accounts_self_select" ON public.accounts;
CREATE POLICY "accounts_self_select" ON public.accounts FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "beneficiaries_self_all" ON public.beneficiaries;
CREATE POLICY "beneficiaries_self_all" ON public.beneficiaries FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "transactions_self_select" ON public.transactions;
CREATE POLICY "transactions_self_select" ON public.transactions FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "deposits_self_select" ON public.deposits;
CREATE POLICY "deposits_self_select" ON public.deposits FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "deposits_self_insert" ON public.deposits;
CREATE POLICY "deposits_self_insert" ON public.deposits FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "withdrawals_self_select" ON public.withdrawals;
CREATE POLICY "withdrawals_self_select" ON public.withdrawals FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "withdrawals_self_insert" ON public.withdrawals;
CREATE POLICY "withdrawals_self_insert" ON public.withdrawals FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "cards_self_select" ON public.virtual_cards;
CREATE POLICY "cards_self_select" ON public.virtual_cards FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "card_tx_self_select" ON public.card_transactions;
CREATE POLICY "card_tx_self_select" ON public.card_transactions FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "loan_apps_self_select" ON public.loan_applications;
CREATE POLICY "loan_apps_self_select" ON public.loan_applications FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "loan_apps_self_insert" ON public.loan_applications;
CREATE POLICY "loan_apps_self_insert" ON public.loan_applications FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "loans_self_select" ON public.loans;
CREATE POLICY "loans_self_select" ON public.loans FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "referrals_self_select" ON public.referrals;
CREATE POLICY "referrals_self_select" ON public.referrals FOR SELECT USING (auth.uid() = referrer_user_id);

DROP POLICY IF EXISTS "rewards_self_select" ON public.referral_rewards;
CREATE POLICY "rewards_self_select" ON public.referral_rewards FOR SELECT USING (auth.uid() = referrer_user_id);

DROP POLICY IF EXISTS "notifications_self_all" ON public.notifications;
CREATE POLICY "notifications_self_all" ON public.notifications FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "support_self_select" ON public.support_messages;
CREATE POLICY "support_self_select" ON public.support_messages FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "support_self_insert" ON public.support_messages;
CREATE POLICY "support_self_insert" ON public.support_messages FOR INSERT WITH CHECK (auth.uid() = user_id);

-- =====================================================================
-- Données initiales (rôles RBAC, permissions et paramètres affiliation)
-- =====================================================================
INSERT INTO public.roles (code, name, description) VALUES
  ('super_admin', 'Super Admin', 'Accès intégral à la plateforme, aux paramètres et aux administrateurs.'),
  ('admin', 'Administrateur', 'Gestion complète des clients, dépôts, retraits, cartes, financements et affiliation.'),
  ('client_manager', 'Responsable clientèle', 'Consultation et gestion des comptes clients et financements.'),
  ('support_agent', 'Agent support', 'Traitement des demandes d''assistance et consultation des profils.'),
  ('ops_manager', 'Responsable des opérations', 'Validation des dépôts, retraits et opérations sur cartes virtuelles.')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.permissions (code, description) VALUES
  ('clients.read', 'Consulter les clients'),
  ('clients.manage', 'Activer ou suspendre un client'),
  ('deposits.review', 'Approuver ou rejeter les dépôts'),
  ('withdrawals.review', 'Valider ou rejeter les retraits'),
  ('cards.manage', 'Gérer les cartes virtuelles'),
  ('loans.review', 'Étudier les demandes de financement'),
  ('affiliates.manage', 'Configurer et valider les bonus d''affiliation'),
  ('support.manage', 'Répondre aux tickets support'),
  ('admins.manage', 'Gérer les comptes administrateurs et rôles'),
  ('settings.manage', 'Modifier les paramètres applicatifs')
ON CONFLICT (code) DO NOTHING;

-- Liaison par défaut des permissions aux rôles
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r CROSS JOIN public.permissions p WHERE r.code = 'super_admin'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'clients.read', 'clients.manage', 'deposits.review', 'withdrawals.review',
  'cards.manage', 'loans.review', 'affiliates.manage', 'support.manage'
) WHERE r.code = 'admin'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'clients.read', 'clients.manage', 'loans.review', 'support.manage'
) WHERE r.code = 'client_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'clients.read', 'support.manage'
) WHERE r.code = 'support_agent'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r JOIN public.permissions p ON p.code IN (
  'clients.read', 'deposits.review', 'withdrawals.review', 'cards.manage'
) WHERE r.code = 'ops_manager'
ON CONFLICT DO NOTHING;

INSERT INTO public.app_settings (key, value) VALUES
  ('affiliate', '{"bonusAmount": 25, "currency": "EUR", "triggerEvent": "Inscription confirmée", "conditions": "Le filleul doit vérifier son adresse e-mail et effectuer sa première opération de démonstration.", "enabled": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;
