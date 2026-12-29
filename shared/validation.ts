import { z } from 'zod';
import type { Currency } from './types.ts';

export const currencies = ['EUR', 'USD', 'XOF', 'CAD', 'GBP'] as const;

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(2, 'Prénom trop court').max(80),
    lastName: z.string().trim().min(2, 'Nom trop court').max(80),
    email: z.string().trim().email('Adresse e-mail invalide').max(255),
    phone: z.string().trim().min(6, 'Téléphone invalide').max(40),
    country: z.string().trim().min(2, 'Pays requis').max(80),
    preferredCurrency: z.enum(currencies).default('EUR'),
    password: z
      .string()
      .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
      .max(128),
    confirmPassword: z.string().min(8),
    referralCode: z.string().trim().max(40).optional(),
    acceptTerms: z.literal(true, {
      message: 'Vous devez accepter les conditions d’utilisation.',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas.',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Adresse e-mail invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
});

export const verifyOtpSchema = z.object({
  email: z.string().trim().email(),
  code: z.string().trim().regex(/^\d{6}$/, 'Le code OTP doit contenir 6 chiffres.'),
  purpose: z.enum(['email_verify', 'password_reset', 'login']).default('email_verify'),
});

export const depositRequestSchema = z.object({
  amount: z.coerce.number().positive('Montant invalide').max(1000000, 'Montant maximal dépassé'),
  method: z.string().trim().min(2).max(80),
  externalReference: z.string().trim().max(100).optional(),
  proofFilename: z.string().trim().max(255).optional(),
  proofMime: z.string().trim().max(80).optional(),
  proofSizeBytes: z.number().max(2 * 1024 * 1024, 'Fichier limité à 2 Mo').optional(),
});

export const withdrawalRequestSchema = z.object({
  amount: z.coerce.number().positive('Montant invalide').max(1000000),
  destinationLabel: z.string().trim().min(3, 'Destination requise').max(140),
  description: z.string().trim().max(240).optional(),
});

export const beneficiarySchema = z.object({
  name: z.string().trim().min(2, 'Nom du bénéficiaire requis').max(120),
  demoAccountNumber: z
    .string()
    .trim()
    .min(6, 'Identifiant de compte démo invalide')
    .max(32),
  label: z.string().trim().max(100).optional(),
});

export const transferSchema = z.object({
  beneficiaryId: z.string().trim().min(1, 'Bénéficiaire requis'),
  amount: z.coerce.number().positive('Montant invalide').max(1000000),
  reason: z.string().trim().min(2, 'Motif requis').max(160),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const cardTopupSchema = z.object({
  amount: z.coerce.number().positive('Montant invalide').max(50000),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const loanApplicationSchema = z.object({
  fullName: z.string().trim().min(3).max(140),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().min(6).max(40),
  monthlyIncome: z.coerce.number().min(0).max(10000000),
  requestedAmount: z.coerce.number().min(500, 'Montant minimum 500').max(500000),
  durationMonths: z.coerce.number().int().min(6).max(120),
  reason: z.string().trim().min(2).max(120),
  projectDescription: z.string().trim().min(10, 'Décrivez brièvement votre projet').max(1500),
});

export const supportMessageSchema = z.object({
  category: z.string().trim().min(2).max(60),
  subject: z.string().trim().min(3).max(180),
  message: z.string().trim().min(10, 'Message trop court').max(2000),
  attachmentName: z.string().trim().max(255).optional(),
  attachmentMime: z.string().trim().max(80).optional(),
});

export const contactMessageSchema = z.object({
  fullName: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(255),
  subject: z.string().trim().min(3).max(180),
  message: z.string().trim().min(10).max(2000),
});

export const profileUpdateSchema = z.object({
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(6).max(40),
  country: z.string().trim().min(2).max(80),
  preferredCurrency: z.enum(currencies),
  themePreference: z.enum(['light', 'dark']).optional(),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8).max(128),
    confirmPassword: z.string().min(8).max(128),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Les nouveaux mots de passe ne correspondent pas.',
    path: ['confirmPassword'],
  });

export const adminSetupSchema = z
  .object({
    email: z.string().trim().email('Adresse e-mail invalide'),
    firstName: z.string().trim().min(2).max(80),
    lastName: z.string().trim().min(2).max(80),
    password: z.string().min(10, 'Minimum 10 caractères pour le Super Admin').max(128),
    confirmPassword: z.string().min(10),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas.',
    path: ['confirmPassword'],
  });

export function formatMoney(amount: number, currency: Currency = 'EUR'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency,
      minimumFractionDigits: currency === 'XOF' ? 0 : 2,
      maximumFractionDigits: currency === 'XOF' ? 0 : 2,
    }).format(safeAmount);
  } catch {
    return `${safeAmount.toFixed(2)} ${currency}`;
  }
}

export function calculateLoanSimulation(
  principal: number,
  durationMonths: number,
  annualRatePercent = 4.9
) {
  const safePrincipal = Math.max(0, Number(principal) || 0);
  const safeMonths = Math.max(1, Math.round(Number(durationMonths) || 12));
  const monthlyRate = annualRatePercent / 100 / 12;

  let monthlyPayment = safePrincipal / safeMonths;
  if (monthlyRate > 0) {
    const factor = Math.pow(1 + monthlyRate, safeMonths);
    monthlyPayment = (safePrincipal * (monthlyRate * factor)) / (factor - 1);
  }

  const totalCost = monthlyPayment * safeMonths;
  const totalInterest = Math.max(0, totalCost - safePrincipal);

  return {
    monthlyPayment: Math.round(monthlyPayment * 100) / 100,
    totalCost: Math.round(totalCost * 100) / 100,
    totalInterest: Math.round(totalInterest * 100) / 100,
    annualRatePercent,
  };
}

export function maskDisplayName(firstName: string, lastName: string): string {
  const cleanFirst = firstName.trim() || 'Client';
  const cleanLast = lastName.trim();
  if (!cleanLast) return cleanFirst;
  return `${cleanFirst} ${cleanLast.charAt(0).toUpperCase()}.`;
}

export function generateReferralCode(firstName: string): string {
  const clean = firstName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 8) || 'MEMBRE';
  const year = new Date().getFullYear();
  return `NEXUS-${clean}-${year}`;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export const ALLOWED_UPLOAD_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);
