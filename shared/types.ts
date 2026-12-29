export type Currency = 'EUR' | 'USD' | 'XOF' | 'CAD' | 'GBP';

export type AdminRoleCode =
  | 'super_admin'
  | 'admin'
  | 'client_manager'
  | 'support_agent'
  | 'ops_manager';

export type UserStatus = 'active' | 'suspended' | 'pending';
export type AccountStatus = 'active' | 'frozen' | 'closed';

export type TransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'transfer_in'
  | 'transfer_out'
  | 'card_topup'
  | 'affiliate_bonus'
  | 'bonus_transfer'
  | 'admin_adjustment';

export type TransactionStatus = 'completed' | 'pending' | 'rejected' | 'processing';
export type DepositStatus = 'pending' | 'verifying' | 'approved' | 'rejected' | 'info_requested';
export type WithdrawalStatus = 'pending' | 'verifying' | 'approved' | 'rejected';
export type CardTier = 'classic' | 'premium' | 'virtual';
export type CardStatus = 'active' | 'inactive' | 'blocked';
export type LoanStatus =
  | 'submitted'
  | 'in_review'
  | 'info_requested'
  | 'approved_simulation'
  | 'rejected'
  | 'closed';
export type ReferralStatus = 'pending' | 'validated' | 'rejected';
export type RewardStatus = 'pending' | 'validated' | 'rejected' | 'transferred';
export type SupportStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface UserRecord {
  id: string;
  clientId: string;
  email: string;
  passwordHash: string;
  emailVerified: boolean;
  status: UserStatus;
  referralCode: string;
  referredByUserId?: string;
  firstName: string;
  lastName: string;
  phone: string;
  country: string;
  preferredCurrency: Currency;
  themePreference: 'light' | 'dark';
  createdAt: string;
  updatedAt: string;
}

export interface SafeUser {
  id: string;
  clientId: string;
  email: string;
  emailVerified: boolean;
  status: UserStatus;
  referralCode: string;
  firstName: string;
  lastName: string;
  phone: string;
  country: string;
  preferredCurrency: Currency;
  themePreference: 'light' | 'dark';
  adminRole?: AdminRoleCode | null;
  createdAt: string;
}

export interface AccountRecord {
  id: string;
  userId: string;
  demoAccountNumber: string;
  label: string;
  currency: Currency;
  balance: number;
  affiliateBonusBalance: number;
  status: AccountStatus;
  createdAt: string;
}

export interface BeneficiaryRecord {
  id: string;
  userId: string;
  name: string;
  demoAccountNumber: string;
  label: string;
  createdAt: string;
}

export interface TransactionRecord {
  id: string;
  reference: string;
  userId: string;
  accountId: string;
  type: TransactionType;
  direction: 'credit' | 'debit';
  amount: number;
  currency: Currency;
  status: TransactionStatus;
  description: string;
  counterparty?: string;
  idempotencyKey?: string;
  createdAt: string;
}

export interface DepositRecord {
  id: string;
  reference: string;
  userId: string;
  accountId: string;
  amount: number;
  currency: Currency;
  method: string;
  externalReference?: string;
  proofFilename?: string;
  proofMime?: string;
  status: DepositStatus;
  adminComment?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  creditedTransactionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WithdrawalRecord {
  id: string;
  reference: string;
  userId: string;
  accountId: string;
  amount: number;
  currency: Currency;
  destinationLabel: string;
  description?: string;
  status: WithdrawalStatus;
  adminComment?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  transactionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VirtualCardRecord {
  id: string;
  userId: string;
  accountId: string;
  holderName: string;
  tier: CardTier;
  maskedNumber: string;
  demoFullNumber: string;
  demoExpiry: string;
  demoCvv: string;
  currency: Currency;
  balance: number;
  status: CardStatus;
  createdAt: string;
}

export interface CardTransactionRecord {
  id: string;
  cardId: string;
  userId: string;
  type: 'topup' | 'admin_credit' | 'admin_debit' | 'demo_purchase';
  amount: number;
  currency: Currency;
  description: string;
  createdAt: string;
}

export interface LoanApplicationRecord {
  id: string;
  reference: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  monthlyIncome: number;
  requestedAmount: number;
  durationMonths: number;
  indicativeRate: number;
  indicativeMonthlyPayment: number;
  indicativeTotal: number;
  reason: string;
  projectDescription: string;
  status: LoanStatus;
  adminComment?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReferralRecord {
  id: string;
  referrerUserId: string;
  referredUserId: string;
  referredDisplayName: string;
  referralCodeUsed: string;
  status: ReferralStatus;
  bonusAmount: number;
  currency: Currency;
  createdAt: string;
}

export interface ReferralRewardRecord {
  id: string;
  referralId: string;
  referrerUserId: string;
  referredDisplayName: string;
  amount: number;
  currency: Currency;
  status: RewardStatus;
  triggerEvent: string;
  transferredTransactionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  category: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface SupportMessageRecord {
  id: string;
  reference: string;
  userId?: string;
  userEmail?: string;
  category: string;
  subject: string;
  message: string;
  attachmentName?: string;
  status: SupportStatus;
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContactMessageRecord {
  id: string;
  fullName: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface AdminUserRecord {
  id: string;
  userId: string;
  roleCode: AdminRoleCode;
  active: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUserId?: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details: Record<string, unknown>;
  ipAddress?: string;
  createdAt: string;
}

export interface AffiliateSettings {
  bonusAmount: number;
  currency: Currency;
  triggerEvent: string;
  conditions: string;
  enabled: boolean;
}

export interface EmailPreviewRecord {
  id: string;
  to: string;
  subject: string;
  template: string;
  deliveredViaResend: boolean;
  createdAt: string;
}

export const ROLE_LABELS: Record<AdminRoleCode, string> = {
  super_admin: 'Super Admin',
  admin: 'Administrateur',
  client_manager: 'Responsable clientèle',
  support_agent: 'Agent support',
  ops_manager: 'Responsable des opérations',
};

export const ROLE_PERMISSIONS: Record<AdminRoleCode, string[]> = {
  super_admin: [
    'clients.read',
    'clients.manage',
    'deposits.review',
    'withdrawals.review',
    'cards.manage',
    'loans.review',
    'affiliates.manage',
    'support.manage',
    'admins.manage',
    'settings.manage',
  ],
  admin: [
    'clients.read',
    'clients.manage',
    'deposits.review',
    'withdrawals.review',
    'cards.manage',
    'loans.review',
    'affiliates.manage',
    'support.manage',
  ],
  client_manager: ['clients.read', 'clients.manage', 'loans.review', 'support.manage'],
  support_agent: ['clients.read', 'support.manage'],
  ops_manager: ['clients.read', 'deposits.review', 'withdrawals.review', 'cards.manage'],
};

export interface DashboardPayload {
  user: SafeUser;
  account: AccountRecord;
  transactions: TransactionRecord[];
  deposits: DepositRecord[];
  withdrawals: WithdrawalRecord[];
  beneficiaries: BeneficiaryRecord[];
  cards: VirtualCardRecord[];
  cardTransactions: CardTransactionRecord[];
  loanApplications: LoanApplicationRecord[];
  referrals: ReferralRecord[];
  rewards: ReferralRewardRecord[];
  affiliateSettings: AffiliateSettings;
  notifications: NotificationRecord[];
  supportMessages: SupportMessageRecord[];
  demoOtpHints?: { email: string; code: string; purpose: string }[];
}
