import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import type {
  AccountRecord,
  AdminRoleCode,
  AdminUserRecord,
  AffiliateSettings,
  AuditLogRecord,
  BeneficiaryRecord,
  CardTransactionRecord,
  ContactMessageRecord,
  Currency,
  DepositRecord,
  LoanApplicationRecord,
  NotificationRecord,
  ReferralRecord,
  ReferralRewardRecord,
  SafeUser,
  SupportMessageRecord,
  TransactionRecord,
  UserRecord,
  VirtualCardRecord,
  WithdrawalRecord,
} from '../../shared/types.ts';
import { maskDisplayName, roundMoney } from '../../shared/validation.ts';
import { generateReference, hashPassword, hashToken } from '../services/security.ts';

interface OtpRecord {
  id: string;
  email: string;
  purpose: 'email_verify' | 'password_reset' | 'login';
  codeHash: string;
  demoPlainCode?: string;
  expiresAt: string;
  consumed: boolean;
  createdAt: string;
}

interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
}

export interface NexusDatabaseState {
  users: UserRecord[];
  accounts: AccountRecord[];
  beneficiaries: BeneficiaryRecord[];
  transactions: TransactionRecord[];
  deposits: DepositRecord[];
  withdrawals: WithdrawalRecord[];
  virtualCards: VirtualCardRecord[];
  cardTransactions: CardTransactionRecord[];
  loanApplications: LoanApplicationRecord[];
  referrals: ReferralRecord[];
  referralRewards: ReferralRewardRecord[];
  notifications: NotificationRecord[];
  supportMessages: SupportMessageRecord[];
  contactMessages: ContactMessageRecord[];
  adminUsers: AdminUserRecord[];
  auditLogs: AuditLogRecord[];
  otps: OtpRecord[];
  sessions: SessionRecord[];
  idempotencyKeys: Record<string, { userId: string; response: unknown; createdAt: string }>;
  affiliateSettings: AffiliateSettings;
  adminBootstrapped: boolean;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DEFAULT_STORE_FILE = path.join(DATA_DIR, 'nexus-store.json');

let pgPool: Pool | null = null;
if (process.env.DATABASE_URL?.trim()) {
  pgPool = new Pool({
    connectionString: process.env.DATABASE_URL.trim(),
    ssl: process.env.DATABASE_URL.includes('localhost')
      ? undefined
      : { rejectUnauthorized: false },
    max: 10,
  });
}

export function getStorageMode(): { mode: 'supabase-postgres' | 'local-demo-store'; pgConfigured: boolean } {
  return {
    mode: pgPool ? 'supabase-postgres' : 'local-demo-store',
    pgConfigured: Boolean(pgPool),
  };
}

export async function pingPostgres(): Promise<boolean> {
  if (!pgPool) return false;
  try {
    await pgPool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export function generateDemoCardNumber(tier: 'classic' | 'premium' | 'virtual'): {
  demoFullNumber: string;
  maskedNumber: string;
} {
  const prefix = tier === 'premium' ? '4599' : tier === 'classic' ? '4532' : '4916';
  const g2 = String(crypto.randomInt(1000, 9999));
  const g3 = String(crypto.randomInt(1000, 9999));
  const g4 = String(crypto.randomInt(1000, 9999));
  return {
    demoFullNumber: `${prefix} ${g2} ${g3} ${g4}`,
    maskedNumber: `${prefix} •••• •••• ${g4}`,
  };
}

export function generateDemoAccountNumber(): string {
  const a = String(crypto.randomInt(1000, 9999));
  const b = String(crypto.randomInt(1000, 9999));
  return `NXD-${new Date().getFullYear()}-${a}-${b}`;
}

export function toSafeUser(user: UserRecord, adminUsers: AdminUserRecord[]): SafeUser {
  const adminEntry = adminUsers.find((a) => a.userId === user.id && a.active);
  return {
    id: user.id,
    clientId: user.clientId,
    email: user.email,
    emailVerified: user.emailVerified,
    status: user.status,
    referralCode: user.referralCode,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    country: user.country,
    preferredCurrency: user.preferredCurrency,
    themePreference: user.themePreference,
    adminRole: adminEntry ? adminEntry.roleCode : null,
    createdAt: user.createdAt,
  };
}

function createInitialSeed(): NexusDatabaseState {
  const now = Date.now();
  const iso = (daysAgo: number) => new Date(now - daysAgo * 86400_000).toISOString();

  const demoUserId = 'usr_demo_mariano';
  const demoAccountId = 'acc_demo_mariano';
  const refUser1Id = 'usr_ref_claire';
  const refUser2Id = 'usr_ref_karim';
  const refUser3Id = 'usr_ref_sophie';

  // Non-privileged demo client account (uses random internal hash; accessed via explicit demo button or OTP registration)
  const lockedRandomPass = hashPassword(crypto.randomBytes(24).toString('hex'));

  const users: UserRecord[] = [
    {
      id: demoUserId,
      clientId: 'NXC-2026-1048',
      email: 'mariano.demo@nexusbank.local',
      passwordHash: lockedRandomPass,
      emailVerified: true,
      status: 'active',
      referralCode: 'NEXUS-MARIANO-2026',
      firstName: 'Mariano',
      lastName: 'Laurent',
      phone: '+33 6 12 34 56 78',
      country: 'France',
      preferredCurrency: 'EUR',
      themePreference: 'dark',
      createdAt: iso(42),
      updatedAt: iso(1),
    },
    {
      id: refUser1Id,
      clientId: 'NXC-2026-1192',
      email: 'claire.dubois@nexusbank.local',
      passwordHash: lockedRandomPass,
      emailVerified: true,
      status: 'active',
      referralCode: 'NEXUS-CLAIRE-2026',
      referredByUserId: demoUserId,
      firstName: 'Claire',
      lastName: 'Dubois',
      phone: '+33 6 22 33 44 55',
      country: 'Belgique',
      preferredCurrency: 'EUR',
      themePreference: 'light',
      createdAt: iso(21),
      updatedAt: iso(4),
    },
    {
      id: refUser2Id,
      clientId: 'NXC-2026-1231',
      email: 'karim.benali@nexusbank.local',
      passwordHash: lockedRandomPass,
      emailVerified: true,
      status: 'active',
      referralCode: 'NEXUS-KARIM-2026',
      referredByUserId: demoUserId,
      firstName: 'Karim',
      lastName: 'Benali',
      phone: '+33 6 88 99 11 22',
      country: 'France',
      preferredCurrency: 'EUR',
      themePreference: 'dark',
      createdAt: iso(12),
      updatedAt: iso(2),
    },
    {
      id: refUser3Id,
      clientId: 'NXC-2026-1305',
      email: 'sophie.martin@nexusbank.local',
      passwordHash: lockedRandomPass,
      emailVerified: false,
      status: 'active',
      referralCode: 'NEXUS-SOPHIE-2026',
      referredByUserId: demoUserId,
      firstName: 'Sophie',
      lastName: 'Martin',
      phone: '+33 6 77 66 55 44',
      country: 'Suisse',
      preferredCurrency: 'EUR',
      themePreference: 'light',
      createdAt: iso(3),
      updatedAt: iso(3),
    },
  ];

  const accounts: AccountRecord[] = [
    {
      id: demoAccountId,
      userId: demoUserId,
      demoAccountNumber: 'NXD-2026-8841-0192',
      label: 'Compte principal de démonstration',
      currency: 'EUR',
      balance: 14850.4,
      affiliateBonusBalance: 50.0,
      status: 'active',
      createdAt: iso(42),
    },
    {
      id: 'acc_ref_claire',
      userId: refUser1Id,
      demoAccountNumber: 'NXD-2026-4410-2081',
      label: 'Compte principal de démonstration',
      currency: 'EUR',
      balance: 3420.0,
      affiliateBonusBalance: 0,
      status: 'active',
      createdAt: iso(21),
    },
    {
      id: 'acc_ref_karim',
      userId: refUser2Id,
      demoAccountNumber: 'NXD-2026-7312-9045',
      label: 'Compte principal de démonstration',
      currency: 'EUR',
      balance: 1950.5,
      affiliateBonusBalance: 0,
      status: 'active',
      createdAt: iso(12),
    },
    {
      id: 'acc_ref_sophie',
      userId: refUser3Id,
      demoAccountNumber: 'NXD-2026-6104-5528',
      label: 'Compte principal de démonstration',
      currency: 'EUR',
      balance: 600.0,
      affiliateBonusBalance: 0,
      status: 'active',
      createdAt: iso(3),
    },
  ];

  const beneficiaries: BeneficiaryRecord[] = [
    {
      id: 'ben_1',
      userId: demoUserId,
      name: 'Claire Dubois',
      demoAccountNumber: 'NXD-2026-4410-2081',
      label: 'Épargne partagée démo',
      createdAt: iso(18),
    },
    {
      id: 'ben_2',
      userId: demoUserId,
      name: 'Karim Benali',
      demoAccountNumber: 'NXD-2026-7312-9045',
      label: 'Projet studio démo',
      createdAt: iso(9),
    },
  ];

  const virtualCards: VirtualCardRecord[] = [
    {
      id: 'card_demo_premium',
      userId: demoUserId,
      accountId: demoAccountId,
      holderName: 'MARIANO LAURENT',
      tier: 'premium',
      maskedNumber: '4599 •••• •••• 7428',
      demoFullNumber: '4599 0012 8840 7428',
      demoExpiry: '09/29',
      demoCvv: '418',
      currency: 'EUR',
      balance: 2450.0,
      status: 'active',
      createdAt: iso(35),
    },
    {
      id: 'card_demo_classic',
      userId: demoUserId,
      accountId: demoAccountId,
      holderName: 'MARIANO LAURENT',
      tier: 'classic',
      maskedNumber: '4532 •••• •••• 3104',
      demoFullNumber: '4532 0091 2274 3104',
      demoExpiry: '04/30',
      demoCvv: '802',
      currency: 'EUR',
      balance: 620.0,
      status: 'active',
      createdAt: iso(20),
    },
    {
      id: 'card_demo_virtual',
      userId: demoUserId,
      accountId: demoAccountId,
      holderName: 'MARIANO LAURENT',
      tier: 'virtual',
      maskedNumber: '4916 •••• •••• 9951',
      demoFullNumber: '4916 0045 6618 9951',
      demoExpiry: '12/28',
      demoCvv: '275',
      currency: 'EUR',
      balance: 180.0,
      status: 'inactive',
      createdAt: iso(7),
    },
  ];

  const transactions: TransactionRecord[] = [
    {
      id: 'tx_1',
      reference: 'DEP-261201-A91F',
      userId: demoUserId,
      accountId: demoAccountId,
      type: 'deposit',
      direction: 'credit',
      amount: 12000,
      currency: 'EUR',
      status: 'completed',
      description: 'Dépôt de démonstration approuvé (Virement test)',
      counterparty: 'Validation interne démo',
      createdAt: iso(28),
    },
    {
      id: 'tx_2',
      reference: 'DEP-261214-C402',
      userId: demoUserId,
      accountId: demoAccountId,
      type: 'deposit',
      direction: 'credit',
      amount: 5200,
      currency: 'EUR',
      status: 'completed',
      description: 'Dépôt de démonstration approuvé (Carte test)',
      counterparty: 'Validation interne démo',
      createdAt: iso(14),
    },
    {
      id: 'tx_3',
      reference: 'CRD-261216-7B19',
      userId: demoUserId,
      accountId: demoAccountId,
      type: 'card_topup',
      direction: 'debit',
      amount: 1500,
      currency: 'EUR',
      status: 'completed',
      description: 'Recharge carte NEXUS Premium (•••• 7428)',
      counterparty: 'Carte virtuelle démo',
      createdAt: iso(12),
    },
    {
      id: 'tx_4',
      reference: 'VIR-261220-E2D1',
      userId: demoUserId,
      accountId: demoAccountId,
      type: 'transfer_out',
      direction: 'debit',
      amount: 849.6,
      currency: 'EUR',
      status: 'completed',
      description: 'Virement interne — Projet studio démo',
      counterparty: 'Karim Benali',
      createdAt: iso(8),
    },
    {
      id: 'tx_5',
      reference: 'BON-261224-90F4',
      userId: demoUserId,
      accountId: demoAccountId,
      type: 'bonus_transfer',
      direction: 'credit',
      amount: 25,
      currency: 'EUR',
      status: 'completed',
      description: 'Transfert de bonus d’affiliation validé',
      counterparty: 'Programme Affiliation NEXUS',
      createdAt: iso(4),
    },
    {
      id: 'tx_6',
      reference: 'RET-261226-F312',
      userId: demoUserId,
      accountId: demoAccountId,
      type: 'withdrawal',
      direction: 'debit',
      amount: 450,
      currency: 'EUR',
      status: 'pending',
      description: 'Demande de retrait simulée — Compte externe test',
      counterparty: 'Compte externe démo',
      createdAt: iso(2),
    },
  ];

  const cardTransactions: CardTransactionRecord[] = [
    {
      id: 'ctx_1',
      cardId: 'card_demo_premium',
      userId: demoUserId,
      type: 'topup',
      amount: 1500,
      currency: 'EUR',
      description: 'Recharge depuis compte principal démo',
      createdAt: iso(12),
    },
    {
      id: 'ctx_2',
      cardId: 'card_demo_premium',
      userId: demoUserId,
      type: 'demo_purchase',
      amount: 149.9,
      currency: 'EUR',
      description: 'Abonnement SaaS (simulation)',
      createdAt: iso(6),
    },
    {
      id: 'ctx_3',
      cardId: 'card_demo_classic',
      userId: demoUserId,
      type: 'topup',
      amount: 620,
      currency: 'EUR',
      description: 'Allocation mensuelle démo',
      createdAt: iso(15),
    },
  ];

  const deposits: DepositRecord[] = [
    {
      id: 'dep_1',
      reference: 'DEP-261201-A91F',
      userId: demoUserId,
      accountId: demoAccountId,
      amount: 12000,
      currency: 'EUR',
      method: 'Virement bancaire simulé',
      externalReference: 'REF-TEST-8801',
      status: 'approved',
      adminComment: 'Justificatif conforme à la démonstration.',
      reviewedAt: iso(28),
      creditedTransactionId: 'tx_1',
      createdAt: iso(29),
      updatedAt: iso(28),
    },
    {
      id: 'dep_2',
      reference: 'DEP-261227-B81C',
      userId: demoUserId,
      accountId: demoAccountId,
      amount: 1500,
      currency: 'EUR',
      method: 'Mobile Money simulé',
      externalReference: 'MM-DEMO-4429',
      proofFilename: 'recu-demo-mobile.pdf',
      proofMime: 'application/pdf',
      status: 'pending',
      createdAt: iso(1),
      updatedAt: iso(1),
    },
  ];

  const withdrawals: WithdrawalRecord[] = [
    {
      id: 'wdr_1',
      reference: 'RET-261226-F312',
      userId: demoUserId,
      accountId: demoAccountId,
      amount: 450,
      currency: 'EUR',
      destinationLabel: 'Compte externe fictif •• 0914',
      description: 'Test de retrait standard',
      status: 'pending',
      createdAt: iso(2),
      updatedAt: iso(2),
    },
  ];

  const loanApplications: LoanApplicationRecord[] = [
    {
      id: 'loan_1',
      reference: 'FIN-261215-5A01',
      userId: demoUserId,
      fullName: 'Mariano Laurent',
      email: 'mariano.demo@nexusbank.local',
      phone: '+33 6 12 34 56 78',
      monthlyIncome: 4200,
      requestedAmount: 15000,
      durationMonths: 36,
      indicativeRate: 4.9,
      indicativeMonthlyPayment: 448.87,
      indicativeTotal: 16159.32,
      reason: 'Équipement professionnel',
      projectDescription: 'Simulation de financement pour équipement informatique et aménagement de bureau.',
      status: 'in_review',
      adminComment: 'Dossier en cours d’étude dans l’environnement de démonstration.',
      createdAt: iso(13),
      updatedAt: iso(5),
    },
  ];

  const referrals: ReferralRecord[] = [
    {
      id: 'ref_1',
      referrerUserId: demoUserId,
      referredUserId: refUser1Id,
      referredDisplayName: maskDisplayName('Claire', 'Dubois'),
      referralCodeUsed: 'NEXUS-MARIANO-2026',
      status: 'validated',
      bonusAmount: 25,
      currency: 'EUR',
      createdAt: iso(21),
    },
    {
      id: 'ref_2',
      referrerUserId: demoUserId,
      referredUserId: refUser2Id,
      referredDisplayName: maskDisplayName('Karim', 'Benali'),
      referralCodeUsed: 'NEXUS-MARIANO-2026',
      status: 'validated',
      bonusAmount: 25,
      currency: 'EUR',
      createdAt: iso(12),
    },
    {
      id: 'ref_3',
      referrerUserId: demoUserId,
      referredUserId: refUser3Id,
      referredDisplayName: maskDisplayName('Sophie', 'Martin'),
      referralCodeUsed: 'NEXUS-MARIANO-2026',
      status: 'pending',
      bonusAmount: 25,
      currency: 'EUR',
      createdAt: iso(3),
    },
  ];

  const referralRewards: ReferralRewardRecord[] = [
    {
      id: 'rew_1',
      referralId: 'ref_1',
      referrerUserId: demoUserId,
      referredDisplayName: maskDisplayName('Claire', 'Dubois'),
      amount: 25,
      currency: 'EUR',
      status: 'transferred',
      triggerEvent: 'Inscription confirmée',
      transferredTransactionId: 'tx_5',
      createdAt: iso(20),
      updatedAt: iso(4),
    },
    {
      id: 'rew_2',
      referralId: 'ref_2',
      referrerUserId: demoUserId,
      referredDisplayName: maskDisplayName('Karim', 'Benali'),
      amount: 25,
      currency: 'EUR',
      status: 'validated',
      triggerEvent: 'Inscription confirmée',
      createdAt: iso(11),
      updatedAt: iso(2),
    },
    {
      id: 'rew_3',
      referralId: 'ref_3',
      referrerUserId: demoUserId,
      referredDisplayName: maskDisplayName('Sophie', 'Martin'),
      amount: 25,
      currency: 'EUR',
      status: 'pending',
      triggerEvent: 'Inscription confirmée',
      createdAt: iso(3),
      updatedAt: iso(3),
    },
  ];

  const notifications: NotificationRecord[] = [
    {
      id: 'not_1',
      userId: demoUserId,
      category: 'affiliation',
      title: 'Bonus d’affiliation disponible',
      body: 'Votre parrainage de Karim B. a été validé : 25,00 € de démonstration sont prêts à être transférés.',
      isRead: false,
      createdAt: iso(2),
    },
    {
      id: 'not_2',
      userId: demoUserId,
      category: 'depot',
      title: 'Demande de dépôt enregistrée',
      body: 'Votre demande DEP-261227-B81C de 1 500,00 € est en attente de validation administrative.',
      isRead: false,
      createdAt: iso(1),
    },
    {
      id: 'not_3',
      userId: demoUserId,
      category: 'financement',
      title: 'Dossier de financement en étude',
      body: 'Votre simulation FIN-261215-5A01 est passée au statut « En étude ».',
      isRead: true,
      createdAt: iso(5),
    },
  ];

  const supportMessages: SupportMessageRecord[] = [
    {
      id: 'sup_1',
      reference: 'SUP-261222-81A2',
      userId: demoUserId,
      userEmail: 'mariano.demo@nexusbank.local',
      category: 'Cartes virtuelles',
      subject: 'Augmenter le plafond de démonstration',
      message: 'Bonjour, est-il possible de tester un rechargement supérieur sur ma carte NEXUS Premium ?',
      status: 'resolved',
      adminReply: 'Bonjour Mariano, vous pouvez recharger votre carte virtuelle démo à tout moment depuis le module Cartes bancaires.',
      createdAt: iso(6),
      updatedAt: iso(4),
    },
  ];

  const auditLogs: AuditLogRecord[] = [
    {
      id: 'aud_1',
      actorEmail: 'système',
      action: 'SEED_DEMO_DATA',
      entityType: 'system',
      details: { note: 'Initialisation de l’environnement de démonstration NEXUS BANK' },
      createdAt: iso(42),
    },
  ];

  return {
    users,
    accounts,
    beneficiaries,
    transactions,
    deposits,
    withdrawals,
    virtualCards,
    cardTransactions,
    loanApplications,
    referrals,
    referralRewards,
    notifications,
    supportMessages,
    contactMessages: [],
    adminUsers: [],
    auditLogs,
    otps: [],
    sessions: [],
    idempotencyKeys: {},
    affiliateSettings: {
      bonusAmount: 25,
      currency: 'EUR',
      triggerEvent: 'Inscription confirmée',
      conditions:
        'Le filleul doit vérifier son adresse e-mail et valider son inscription dans l’environnement de démonstration.',
      enabled: true,
    },
    adminBootstrapped: false,
  };
}

class NexusStore {
  private state: NexusDatabaseState;
  private filePath: string;
  private persistToDisk: boolean;
  private mutex: Promise<void> = Promise.resolve();

  constructor(options?: { filePath?: string; persistToDisk?: boolean }) {
    this.filePath = options?.filePath || DEFAULT_STORE_FILE;
    this.persistToDisk = options?.persistToDisk ?? true;
    this.state = this.loadInitialState();
    this.ensureEnvSuperAdmin();
  }

  private loadInitialState(): NexusDatabaseState {
    if (this.persistToDisk && fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as NexusDatabaseState;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.accounts)) {
          return parsed;
        }
      } catch (err) {
        console.warn('[STORE] Re-creating corrupted demo store file:', err);
      }
    }
    const seed = createInitialSeed();
    if (this.persistToDisk) {
      this.saveSync(seed);
    }
    return seed;
  }

  private saveSync(state: NexusDatabaseState): void {
    if (!this.persistToDisk) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.filePath);
  }

  private ensureEnvSuperAdmin(): void {
    const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.SUPER_ADMIN_PASSWORD;
    if (!email || !password) return;

    let user = this.state.users.find((u) => u.email.toLowerCase() === email);
    const now = new Date().toISOString();
    if (!user) {
      user = {
        id: `usr_admin_${crypto.randomBytes(4).toString('hex')}`,
        clientId: `NXA-${new Date().getFullYear()}-0001`,
        email,
        passwordHash: hashPassword(password),
        emailVerified: true,
        status: 'active',
        referralCode: 'NEXUS-ADMIN-2026',
        firstName: 'Super',
        lastName: 'Admin',
        phone: '+33 1 00 00 00 00',
        country: 'France',
        preferredCurrency: 'EUR',
        themePreference: 'dark',
        createdAt: now,
        updatedAt: now,
      };
      this.state.users.push(user);
      this.state.accounts.push({
        id: `acc_${user.id}`,
        userId: user.id,
        demoAccountNumber: generateDemoAccountNumber(),
        label: 'Compte administrateur démo',
        currency: 'EUR',
        balance: 0,
        affiliateBonusBalance: 0,
        status: 'active',
        createdAt: now,
      });
    } else {
      user.passwordHash = hashPassword(password);
      user.emailVerified = true;
      user.status = 'active';
      user.updatedAt = now;
    }

    const existingAdmin = this.state.adminUsers.find((a) => a.userId === user!.id);
    if (existingAdmin) {
      existingAdmin.roleCode = 'super_admin';
      existingAdmin.active = true;
    } else {
      this.state.adminUsers.push({
        id: `adm_${crypto.randomBytes(4).toString('hex')}`,
        userId: user.id,
        roleCode: 'super_admin',
        active: true,
        createdAt: now,
      });
    }
    this.state.adminBootstrapped = true;
    this.saveSync(this.state);
  }

  public snapshot(): NexusDatabaseState {
    return this.state;
  }

  public async withTransaction<T>(fn: (draft: NexusDatabaseState) => Promise<T> | T): Promise<T> {
    let release!: () => void;
    const prev = this.mutex;
    this.mutex = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;

    const backup = structuredClone(this.state);
    try {
      const result = await fn(this.state);
      this.saveSync(this.state);
      return result;
    } catch (err) {
      this.state = backup;
      throw err;
    } finally {
      release();
    }
  }

  public addAudit(
    draft: NexusDatabaseState,
    params: {
      actor?: UserRecord | null;
      action: string;
      entityType: string;
      entityId?: string;
      details?: Record<string, unknown>;
      ipAddress?: string;
    }
  ): void {
    draft.auditLogs.unshift({
      id: `aud_${crypto.randomBytes(5).toString('hex')}`,
      actorUserId: params.actor?.id,
      actorEmail: params.actor?.email || 'système',
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      details: params.details || {},
      ipAddress: params.ipAddress,
      createdAt: new Date().toISOString(),
    });
    if (draft.auditLogs.length > 500) {
      draft.auditLogs.length = 500;
    }
  }

  public addNotification(
    draft: NexusDatabaseState,
    params: { userId: string; category: string; title: string; body: string }
  ): void {
    draft.notifications.unshift({
      id: `not_${crypto.randomBytes(5).toString('hex')}`,
      userId: params.userId,
      category: params.category,
      title: params.title,
      body: params.body,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }

  public createSession(draft: NexusDatabaseState, userId: string, rawToken: string): void {
    draft.sessions = draft.sessions.filter(
      (s) => new Date(s.expiresAt).getTime() > Date.now()
    );
    draft.sessions.push({
      id: `ses_${crypto.randomBytes(5).toString('hex')}`,
      userId,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
      createdAt: new Date().toISOString(),
    });
  }

  public resolveUserBySessionToken(rawToken: string): UserRecord | null {
    if (!rawToken) return null;
    const tokenHash = hashToken(rawToken);
    const session = this.state.sessions.find(
      (s) => s.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > Date.now()
    );
    if (!session) return null;
    return this.state.users.find((u) => u.id === session.userId) || null;
  }

  public getUserRole(userId: string): AdminRoleCode | null {
    const rec = this.state.adminUsers.find((a) => a.userId === userId && a.active);
    return rec ? rec.roleCode : null;
  }

  public makeUniqueReferralCode(draft: NexusDatabaseState, firstName: string): string {
    const clean =
      firstName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z]/g, '')
        .toUpperCase()
        .slice(0, 8) || 'MEMBRE';
    const year = new Date().getFullYear();
    const base = `NEXUS-${clean}-${year}`;
    if (!draft.users.some((u) => u.referralCode === base)) return base;
    for (let i = 0; i < 20; i += 1) {
      const candidate = `NEXUS-${clean}-${crypto.randomInt(10, 99)}${year.toString().slice(-2)}`;
      if (!draft.users.some((u) => u.referralCode === candidate)) return candidate;
    }
    return `NEXUS-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${year}`;
  }

  public async approveDepositIdempotent(params: {
    depositId: string;
    adminUser: UserRecord;
    comment?: string;
    ipAddress?: string;
  }): Promise<{ deposit: DepositRecord; alreadyProcessed: boolean; accountBalance: number }> {
    return this.withTransaction((draft) => {
      const deposit = draft.deposits.find((d) => d.id === params.depositId);
      if (!deposit) {
        throw Object.assign(new Error('Demande de dépôt introuvable.'), { status: 404 });
      }
      if (deposit.status === 'approved' && deposit.creditedTransactionId) {
        const existingAcc = draft.accounts.find((a) => a.id === deposit.accountId);
        return {
          deposit,
          alreadyProcessed: true,
          accountBalance: existingAcc ? existingAcc.balance : 0,
        };
      }
      if (deposit.status === 'rejected') {
        throw Object.assign(new Error('Ce dépôt a déjà été rejeté.'), { status: 409 });
      }

      const account = draft.accounts.find((a) => a.id === deposit.accountId);
      if (!account) {
        throw Object.assign(new Error('Compte client introuvable.'), { status: 404 });
      }

      const txId = `tx_${crypto.randomBytes(6).toString('hex')}`;
      account.balance = roundMoney(account.balance + deposit.amount);

      const now = new Date().toISOString();
      deposit.status = 'approved';
      deposit.adminComment = params.comment || 'Approuvé par l’administration (démonstration).';
      deposit.reviewedBy = params.adminUser.id;
      deposit.reviewedAt = now;
      deposit.creditedTransactionId = txId;
      deposit.updatedAt = now;

      draft.transactions.unshift({
        id: txId,
        reference: deposit.reference,
        userId: deposit.userId,
        accountId: deposit.accountId,
        type: 'deposit',
        direction: 'credit',
        amount: deposit.amount,
        currency: deposit.currency,
        status: 'completed',
        description: `Dépôt de démonstration approuvé (${deposit.method})`,
        counterparty: 'Validation administrative démo',
        idempotencyKey: `deposit_approve_${deposit.id}`,
        createdAt: now,
      });

      this.addNotification(draft, {
        userId: deposit.userId,
        category: 'depot',
        title: 'Dépôt de démonstration approuvé',
        body: `Votre demande ${deposit.reference} de ${deposit.amount.toFixed(2)} ${deposit.currency} a été créditée sur votre compte de démonstration.`,
      });

      this.addAudit(draft, {
        actor: params.adminUser,
        action: 'DEPOSIT_APPROVED',
        entityType: 'deposit',
        entityId: deposit.id,
        details: { amount: deposit.amount, currency: deposit.currency, reference: deposit.reference },
        ipAddress: params.ipAddress,
      });

      return { deposit, alreadyProcessed: false, accountBalance: account.balance };
    });
  }

  public async executeInternalTransfer(params: {
    sender: UserRecord;
    beneficiaryId: string;
    amount: number;
    reason: string;
    idempotencyKey: string;
    ipAddress?: string;
  }): Promise<{ transaction: TransactionRecord; duplicate: boolean; newBalance: number }> {
    return this.withTransaction((draft) => {
      const existingKey = draft.idempotencyKeys[params.idempotencyKey];
      if (existingKey) {
        if (existingKey.userId !== params.sender.id) {
          throw Object.assign(new Error('Clé d’idempotence invalide.'), { status: 409 });
        }
        const cached = existingKey.response as {
          transaction: TransactionRecord;
          newBalance: number;
        };
        return { ...cached, duplicate: true };
      }

      const senderAcc = draft.accounts.find((a) => a.userId === params.sender.id);
      if (!senderAcc) {
        throw Object.assign(new Error('Compte source introuvable.'), { status: 404 });
      }
      if (senderAcc.status !== 'active') {
        throw Object.assign(new Error('Votre compte est temporairement restreint.'), { status: 403 });
      }
      const beneficiary = draft.beneficiaries.find(
        (b) => b.id === params.beneficiaryId && b.userId === params.sender.id
      );
      if (!beneficiary) {
        throw Object.assign(new Error('Bénéficiaire introuvable.'), { status: 404 });
      }

      const amount = roundMoney(params.amount);
      if (amount <= 0) {
        throw Object.assign(new Error('Le montant doit être positif.'), { status: 400 });
      }
      if (senderAcc.balance < amount) {
        throw Object.assign(new Error('Solde de démonstration insuffisant pour ce virement.'), {
          status: 400,
        });
      }

      senderAcc.balance = roundMoney(senderAcc.balance - amount);
      const now = new Date().toISOString();
      const reference = generateReference('VIR');

      const outTx: TransactionRecord = {
        id: `tx_${crypto.randomBytes(6).toString('hex')}`,
        reference,
        userId: params.sender.id,
        accountId: senderAcc.id,
        type: 'transfer_out',
        direction: 'debit',
        amount,
        currency: senderAcc.currency,
        status: 'completed',
        description: `Virement interne — ${params.reason}`,
        counterparty: `${beneficiary.name} (${beneficiary.demoAccountNumber})`,
        idempotencyKey: params.idempotencyKey,
        createdAt: now,
      };
      draft.transactions.unshift(outTx);

      // Credit internal destination if account exists in the demo registry
      const targetAcc = draft.accounts.find(
        (a) => a.demoAccountNumber === beneficiary.demoAccountNumber && a.userId !== params.sender.id
      );
      if (targetAcc) {
        targetAcc.balance = roundMoney(targetAcc.balance + amount);
        draft.transactions.unshift({
          id: `tx_${crypto.randomBytes(6).toString('hex')}`,
          reference: `${reference}-IN`,
          userId: targetAcc.userId,
          accountId: targetAcc.id,
          type: 'transfer_in',
          direction: 'credit',
          amount,
          currency: targetAcc.currency,
          status: 'completed',
          description: `Virement interne reçu — ${params.reason}`,
          counterparty: `${params.sender.firstName} ${params.sender.lastName}`,
          createdAt: now,
        });
        this.addNotification(draft, {
          userId: targetAcc.userId,
          category: 'virement',
          title: 'Virement interne reçu',
          body: `Vous avez reçu ${amount.toFixed(2)} ${targetAcc.currency} en démonstration de ${params.sender.firstName}.`,
        });
      }

      this.addNotification(draft, {
        userId: params.sender.id,
        category: 'virement',
        title: 'Virement interne effectué',
        body: `Transfert simulé de ${amount.toFixed(2)} ${senderAcc.currency} vers ${beneficiary.name} (${reference}).`,
      });

      this.addAudit(draft, {
        actor: params.sender,
        action: 'INTERNAL_TRANSFER',
        entityType: 'transaction',
        entityId: outTx.id,
        details: { amount, beneficiary: beneficiary.demoAccountNumber, reference },
        ipAddress: params.ipAddress,
      });

      const payload = { transaction: outTx, newBalance: senderAcc.balance };
      draft.idempotencyKeys[params.idempotencyKey] = {
        userId: params.sender.id,
        response: payload,
        createdAt: now,
      };
      return { ...payload, duplicate: false };
    });
  }

  public async transferAffiliateBonuses(params: {
    user: UserRecord;
    ipAddress?: string;
  }): Promise<{ transferredAmount: number; count: number; accountBalance: number }> {
    return this.withTransaction((draft) => {
      const account = draft.accounts.find((a) => a.userId === params.user.id);
      if (!account) {
        throw Object.assign(new Error('Compte principal introuvable.'), { status: 404 });
      }
      const eligible = draft.referralRewards.filter(
        (r) => r.referrerUserId === params.user.id && r.status === 'validated' && !r.transferredTransactionId
      );
      if (eligible.length === 0) {
        throw Object.assign(new Error('Aucun bonus validé disponible à transférer.'), {
          status: 400,
        });
      }
      const total = roundMoney(eligible.reduce((sum, r) => sum + r.amount, 0));
      const now = new Date().toISOString();
      const txId = `tx_${crypto.randomBytes(6).toString('hex')}`;
      const reference = generateReference('BON');

      account.balance = roundMoney(account.balance + total);
      account.affiliateBonusBalance = roundMoney(
        Math.max(0, account.affiliateBonusBalance - total)
      );

      draft.transactions.unshift({
        id: txId,
        reference,
        userId: params.user.id,
        accountId: account.id,
        type: 'bonus_transfer',
        direction: 'credit',
        amount: total,
        currency: account.currency,
        status: 'completed',
        description: `Transfert de ${eligible.length} bonus d’affiliation vers le compte principal démo`,
        counterparty: 'Programme Affiliation NEXUS',
        createdAt: now,
      });

      for (const reward of eligible) {
        reward.status = 'transferred';
        reward.transferredTransactionId = txId;
        reward.updatedAt = now;
      }

      this.addNotification(draft, {
        userId: params.user.id,
        category: 'bonus',
        title: 'Bonus d’affiliation transférés',
        body: `${total.toFixed(2)} ${account.currency} de démonstration ont été ajoutés à votre solde principal (${reference}).`,
      });

      this.addAudit(draft, {
        actor: params.user,
        action: 'AFFILIATE_BONUS_TRANSFERRED',
        entityType: 'account',
        entityId: account.id,
        details: { total, rewardCount: eligible.length, reference },
        ipAddress: params.ipAddress,
      });

      return {
        transferredAmount: total,
        count: eligible.length,
        accountBalance: account.balance,
      };
    });
  }
}

export const defaultStore = new NexusStore({ persistToDisk: true });
export { NexusStore };
export type { Currency };
