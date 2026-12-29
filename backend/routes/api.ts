import crypto from 'crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  ROLE_PERMISSIONS,
  type AdminRoleCode,
  type CardTier,
  type DashboardPayload,
  type DepositStatus,
  type LoanStatus,
  type SupportStatus,
  type UserRecord,
  type WithdrawalStatus,
} from '../../shared/types.ts';
import {
  ALLOWED_UPLOAD_MIMES,
  adminSetupSchema,
  beneficiarySchema,
  calculateLoanSimulation,
  cardTopupSchema,
  contactMessageSchema,
  depositRequestSchema,
  loanApplicationSchema,
  loginSchema,
  maskDisplayName,
  passwordChangeSchema,
  profileUpdateSchema,
  registerSchema,
  roundMoney,
  supportMessageSchema,
  transferSchema,
  verifyOtpSchema,
  withdrawalRequestSchema,
} from '../../shared/validation.ts';
import {
  defaultStore,
  generateDemoAccountNumber,
  generateDemoCardNumber,
  getStorageMode,
  pingPostgres,
  toSafeUser,
  type NexusStore,
} from '../db/store.ts';
import { getRecentEmailLogs, sendNexusEmail } from '../services/email.ts';
import {
  clearSessionCookie,
  csrfGuard,
  generateOtpCode,
  generateReference,
  generateSessionToken,
  hashPassword,
  hashToken,
  rateLimit,
  sanitizeFilename,
  setSessionCookie,
  verifyPassword,
} from '../services/security.ts';

interface AuthedRequest extends Request {
  authUser?: UserRecord;
  authRole?: AdminRoleCode | null;
  authToken?: string;
}

function extractToken(req: Request): string {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.split(';').find((part) => part.trim().startsWith('nx_session='));
  if (match) {
    return decodeURIComponent(match.trim().slice('nx_session='.length));
  }
  return '';
}

export function createApiRouter(store: NexusStore = defaultStore): Router {
  const router = Router();
  router.use(csrfGuard);

  const authRateLimit = rateLimit({
    windowMs: 60_000,
    max: 30,
    keyPrefix: 'auth',
  });

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const token = extractToken(req);
    const user = store.resolveUserBySessionToken(token);
    if (!user) {
      res.status(401).json({ error: 'Authentification requise. Veuillez vous connecter.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Votre compte est suspendu. Contactez le support.' });
      return;
    }
    req.authUser = user;
    req.authRole = store.getUserRole(user.id);
    req.authToken = token;
    next();
  };

  const requirePermission =
    (permission: string) =>
    (req: AuthedRequest, res: Response, next: NextFunction): void => {
      if (!req.authUser || !req.authRole) {
        res.status(403).json({ error: 'Accès administrateur requis.' });
        return;
      }
      const perms = ROLE_PERMISSIONS[req.authRole] || [];
      if (!perms.includes(permission)) {
        res.status(403).json({ error: 'Permissions insuffisantes pour cette action.' });
        return;
      }
      next();
    };

  const buildDashboard = (user: UserRecord): DashboardPayload => {
    const db = store.snapshot();
    const account = db.accounts.find((a) => a.userId === user.id)!;
    const isResendConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
    const pendingOtps = isResendConfigured
      ? undefined
      : db.otps
          .filter(
            (o) =>
              o.email.toLowerCase() === user.email.toLowerCase() &&
              !o.consumed &&
              o.demoPlainCode &&
              new Date(o.expiresAt).getTime() > Date.now()
          )
          .slice(0, 2)
          .map((o) => ({ email: o.email, code: o.demoPlainCode!, purpose: o.purpose }));

    return {
      user: toSafeUser(user, db.adminUsers),
      account,
      transactions: db.transactions.filter((t) => t.userId === user.id),
      deposits: db.deposits.filter((d) => d.userId === user.id),
      withdrawals: db.withdrawals.filter((w) => w.userId === user.id),
      beneficiaries: db.beneficiaries.filter((b) => b.userId === user.id),
      cards: db.virtualCards.filter((c) => c.userId === user.id),
      cardTransactions: db.cardTransactions.filter((ct) => ct.userId === user.id),
      loanApplications: db.loanApplications.filter((l) => l.userId === user.id),
      referrals: db.referrals.filter((r) => r.referrerUserId === user.id),
      rewards: db.referralRewards.filter((r) => r.referrerUserId === user.id),
      affiliateSettings: db.affiliateSettings,
      notifications: db.notifications.filter((n) => n.userId === user.id),
      supportMessages: db.supportMessages.filter((s) => s.userId === user.id),
      demoOtpHints: pendingOtps,
    };
  };

  // ==================== HEALTH & PUBLIC ====================
  router.get('/health', async (_req: Request, res: Response) => {
    const storage = getStorageMode();
    const pgAlive = storage.pgConfigured ? await pingPostgres() : false;
    res.json({
      status: 'ok',
      service: 'NEXUS BANK',
      environment: process.env.NODE_ENV || 'development',
      demoMode: true,
      storage: storage.mode,
      postgresConnected: pgAlive,
      emailMode: process.env.RESEND_API_KEY?.trim() ? 'resend' : 'preview',
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/public/config', (_req: Request, res: Response) => {
    const db = store.snapshot();
    res.json({
      supportEmail: process.env.SUPPORT_EMAIL || 'support@nexusbank-demo.local',
      supportWhatsApp: process.env.SUPPORT_WHATSAPP || '+33 6 00 00 00 00',
      affiliateBonusAmount: db.affiliateSettings.bonusAmount,
      affiliateCurrency: db.affiliateSettings.currency,
      adminNeedsSetup: !db.adminBootstrapped && !process.env.SUPER_ADMIN_PASSWORD,
      emailPreviewMode: !process.env.RESEND_API_KEY?.trim(),
    });
  });

  router.post('/public/contact', rateLimit({ windowMs: 60_000, max: 15, keyPrefix: 'contact' }), async (req: Request, res: Response) => {
    const parsed = contactMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides.' });
      return;
    }
    const record = await store.withTransaction((draft) => {
      const entry = {
        id: `cnt_${crypto.randomBytes(5).toString('hex')}`,
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        subject: parsed.data.subject,
        message: parsed.data.message,
        createdAt: new Date().toISOString(),
      };
      draft.contactMessages.unshift(entry);
      return entry;
    });
    res.status(201).json({
      message: 'Votre message a bien été transmis au support NEXUS BANK.',
      id: record.id,
    });
  });

  // ==================== AUTH ====================
  router.get('/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const db = store.snapshot();
    res.json({ user: toSafeUser(req.authUser!, db.adminUsers) });
  });

  router.post('/auth/demo-client', authRateLimit, async (req: Request, res: Response) => {
    const result = await store.withTransaction((draft) => {
      const demo = draft.users.find((u) => u.id === 'usr_demo_mariano');
      if (!demo) {
        throw Object.assign(new Error('Compte démo indisponible.'), { status: 404 });
      }
      const token = generateSessionToken();
      store.createSession(draft, demo.id, token);
      store.addAudit(draft, {
        actor: demo,
        action: 'DEMO_CLIENT_LOGIN',
        entityType: 'user',
        entityId: demo.id,
        ipAddress: req.ip,
      });
      return { token, user: toSafeUser(demo, draft.adminUsers) };
    });
    setSessionCookie(res, result.token);
    res.json(result);
  });

  router.post('/auth/register', authRateLimit, async (req: Request, res: Response) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const otpCode = generateOtpCode();

    try {
      const result = await store.withTransaction((draft) => {
        if (draft.users.some((u) => u.email.toLowerCase() === email)) {
          throw Object.assign(new Error('Un compte existe déjà avec cette adresse e-mail.'), {
            status: 409,
          });
        }

        const referrer = parsed.data.referralCode
          ? draft.users.find(
              (u) => u.referralCode.toUpperCase() === parsed.data.referralCode!.toUpperCase()
            )
          : undefined;

        const now = new Date().toISOString();
        const userId = `usr_${crypto.randomBytes(6).toString('hex')}`;
        const accountId = `acc_${crypto.randomBytes(6).toString('hex')}`;
        const referralCode = store.makeUniqueReferralCode(draft, parsed.data.firstName);

        const newUser: UserRecord = {
          id: userId,
          clientId: `NXC-${new Date().getFullYear()}-${crypto.randomInt(2000, 9999)}`,
          email,
          passwordHash: hashPassword(parsed.data.password),
          emailVerified: false,
          status: 'active',
          referralCode,
          referredByUserId: referrer?.id,
          firstName: parsed.data.firstName,
          lastName: parsed.data.lastName,
          phone: parsed.data.phone,
          country: parsed.data.country,
          preferredCurrency: parsed.data.preferredCurrency,
          themePreference: 'dark',
          createdAt: now,
          updatedAt: now,
        };
        draft.users.push(newUser);

        draft.accounts.push({
          id: accountId,
          userId,
          demoAccountNumber: generateDemoAccountNumber(),
          label: 'Compte principal de démonstration',
          currency: parsed.data.preferredCurrency,
          balance: 0,
          affiliateBonusBalance: 0,
          status: 'active',
          createdAt: now,
        });

        // Default virtual card (demo only)
        const cardNums = generateDemoCardNumber('virtual');
        draft.virtualCards.push({
          id: `card_${crypto.randomBytes(5).toString('hex')}`,
          userId,
          accountId,
          holderName: `${parsed.data.firstName} ${parsed.data.lastName}`.toUpperCase(),
          tier: 'virtual',
          maskedNumber: cardNums.maskedNumber,
          demoFullNumber: cardNums.demoFullNumber,
          demoExpiry: `12/${String((new Date().getFullYear() + 3) % 100)}`,
          demoCvv: String(crypto.randomInt(100, 999)),
          currency: parsed.data.preferredCurrency,
          balance: 0,
          status: 'active',
          createdAt: now,
        });

        // Referral linkage
        if (referrer && draft.affiliateSettings.enabled) {
          const refId = `ref_${crypto.randomBytes(5).toString('hex')}`;
          const displayName = maskDisplayName(newUser.firstName, newUser.lastName);
          draft.referrals.unshift({
            id: refId,
            referrerUserId: referrer.id,
            referredUserId: newUser.id,
            referredDisplayName: displayName,
            referralCodeUsed: referrer.referralCode,
            status: 'pending',
            bonusAmount: draft.affiliateSettings.bonusAmount,
            currency: draft.affiliateSettings.currency,
            createdAt: now,
          });
          draft.referralRewards.unshift({
            id: `rew_${crypto.randomBytes(5).toString('hex')}`,
            referralId: refId,
            referrerUserId: referrer.id,
            referredDisplayName: displayName,
            amount: draft.affiliateSettings.bonusAmount,
            currency: draft.affiliateSettings.currency,
            status: 'pending',
            triggerEvent: draft.affiliateSettings.triggerEvent,
            createdAt: now,
            updatedAt: now,
          });
          store.addNotification(draft, {
            userId: referrer.id,
            category: 'affiliation',
            title: 'Nouveau filleul inscrit',
            body: `${displayName} a rejoint NEXUS BANK avec votre code ${referrer.referralCode}.`,
          });
        }

        // OTP for email verification
        draft.otps.unshift({
          id: `otp_${crypto.randomBytes(5).toString('hex')}`,
          email,
          purpose: 'email_verify',
          codeHash: hashToken(otpCode),
          demoPlainCode: process.env.RESEND_API_KEY?.trim() ? undefined : otpCode,
          expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
          consumed: false,
          createdAt: now,
        });

        store.addNotification(draft, {
          userId,
          category: 'securite',
          title: 'Bienvenue chez NEXUS BANK',
          body: 'Veuillez vérifier votre adresse e-mail à l’aide du code OTP envoyé.',
        });

        const token = generateSessionToken();
        store.createSession(draft, userId, token);

        store.addAudit(draft, {
          actor: newUser,
          action: 'USER_REGISTERED',
          entityType: 'user',
          entityId: userId,
          details: { country: newUser.country, referredBy: referrer?.referralCode || null },
          ipAddress: req.ip,
        });

        return { token, user: toSafeUser(newUser, draft.adminUsers) };
      });

      await sendNexusEmail({
        to: email,
        subject: 'Bienvenue chez NEXUS BANK — Vérifiez votre e-mail',
        template: 'otp',
        title: `Bienvenue ${parsed.data.firstName}`,
        intro: 'Saisissez le code ci-dessous pour confirmer votre adresse e-mail dans votre espace de démonstration.',
        otpCode,
        detailRows: [{ label: 'Identifiant client', value: result.user.clientId }],
      });

      setSessionCookie(res, result.token);
      res.status(201).json({
        ...result,
        demoOtpPreview: process.env.RESEND_API_KEY?.trim() ? undefined : otpCode,
      });
    } catch (err) {
      const status = (err as { status?: number }).status || 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  router.post('/auth/login', authRateLimit, async (req: Request, res: Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Identifiants invalides.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();

    try {
      const result = await store.withTransaction((draft) => {
        const user = draft.users.find((u) => u.email.toLowerCase() === email);
        if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
          throw Object.assign(new Error('Adresse e-mail ou mot de passe incorrect.'), {
            status: 401,
          });
        }
        if (user.status === 'suspended') {
          throw Object.assign(new Error('Votre compte est temporairement suspendu.'), {
            status: 403,
          });
        }
        const token = generateSessionToken();
        store.createSession(draft, user.id, token);
        store.addNotification(draft, {
          userId: user.id,
          category: 'connexion',
          title: 'Nouvelle connexion détectée',
          body: 'Connexion réussie à votre espace NEXUS BANK de démonstration.',
        });
        store.addAudit(draft, {
          actor: user,
          action: 'USER_LOGIN',
          entityType: 'user',
          entityId: user.id,
          ipAddress: req.ip,
        });
        return { token, user: toSafeUser(user, draft.adminUsers) };
      });

      void sendNexusEmail({
        to: email,
        subject: 'Confirmation de connexion — NEXUS BANK',
        template: 'login_confirmation',
        title: 'Connexion confirmée',
        intro: 'Une connexion vient d’être effectuée sur votre espace client NEXUS BANK.',
      });

      setSessionCookie(res, result.token);
      res.json(result);
    } catch (err) {
      const status = (err as { status?: number }).status || 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  router.post('/auth/logout', async (req: Request, res: Response) => {
    const token = extractToken(req);
    if (token) {
      const tokenHash = hashToken(token);
      await store.withTransaction((draft) => {
        draft.sessions = draft.sessions.filter((s) => s.tokenHash !== tokenHash);
      });
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.post('/auth/request-otp', authRateLimit, async (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const purpose = req.body?.purpose === 'password_reset' ? 'password_reset' : 'email_verify';
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Adresse e-mail valide requise.' });
      return;
    }
    const code = generateOtpCode();
    await store.withTransaction((draft) => {
      draft.otps.unshift({
        id: `otp_${crypto.randomBytes(5).toString('hex')}`,
        email,
        purpose,
        codeHash: hashToken(code),
        demoPlainCode: process.env.RESEND_API_KEY?.trim() ? undefined : code,
        expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
        consumed: false,
        createdAt: new Date().toISOString(),
      });
    });

    await sendNexusEmail({
      to: email,
      subject:
        purpose === 'password_reset'
          ? 'Code de réinitialisation — NEXUS BANK'
          : 'Code de vérification OTP — NEXUS BANK',
      template: 'otp',
      title: 'Votre code de sécurité',
      intro: 'Utilisez ce code à usage unique dans les 15 prochaines minutes.',
      otpCode: code,
    });

    res.json({
      message: 'Un code OTP a été envoyé si cette adresse existe.',
      demoOtpPreview: process.env.RESEND_API_KEY?.trim() ? undefined : code,
    });
  });

  router.post('/auth/verify-otp', authRateLimit, async (req: Request, res: Response) => {
    const parsed = verifyOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Code invalide.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const codeHash = hashToken(parsed.data.code);

    try {
      const updated = await store.withTransaction((draft) => {
        const otp = draft.otps.find(
          (o) =>
            o.email.toLowerCase() === email &&
            o.purpose === parsed.data.purpose &&
            !o.consumed &&
            new Date(o.expiresAt).getTime() > Date.now()
        );
        if (!otp || otp.codeHash !== codeHash) {
          throw Object.assign(new Error('Code OTP incorrect ou expiré.'), { status: 400 });
        }
        otp.consumed = true;

        const user = draft.users.find((u) => u.email.toLowerCase() === email);
        if (user && parsed.data.purpose === 'email_verify') {
          user.emailVerified = true;
          user.updatedAt = new Date().toISOString();

          // Auto-validate referral record when email is verified
          const ref = draft.referrals.find(
            (r) => r.referredUserId === user.id && r.status === 'pending'
          );
          if (ref) {
            ref.status = 'validated';
            const rew = draft.referralRewards.find((rw) => rw.referralId === ref.id);
            if (rew && rew.status === 'pending') {
              rew.status = 'validated';
              rew.updatedAt = new Date().toISOString();
              const referrerAcc = draft.accounts.find((a) => a.userId === ref.referrerUserId);
              if (referrerAcc) {
                referrerAcc.affiliateBonusBalance = roundMoney(
                  referrerAcc.affiliateBonusBalance + rew.amount
                );
              }
              store.addNotification(draft, {
                userId: ref.referrerUserId,
                category: 'bonus',
                title: 'Bonus de parrainage validé',
                body: `Votre filleul ${ref.referredDisplayName} a vérifié son e-mail. ${rew.amount.toFixed(2)} ${rew.currency} sont disponibles.`,
              });
            }
          }
        }
        return user ? toSafeUser(user, draft.adminUsers) : null;
      });
      res.json({ verified: true, user: updated });
    } catch (err) {
      const status = (err as { status?: number }).status || 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Erreur OTP.' });
    }
  });

  router.post('/auth/reset-password', authRateLimit, async (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!email || !/^\d{6}$/.test(code) || newPassword.length < 8) {
      res.status(400).json({ error: 'E-mail, code 6 chiffres et mot de passe (min 8 car.) requis.' });
      return;
    }
    try {
      await store.withTransaction((draft) => {
        const otp = draft.otps.find(
          (o) =>
            o.email.toLowerCase() === email &&
            o.purpose === 'password_reset' &&
            !o.consumed &&
            new Date(o.expiresAt).getTime() > Date.now()
        );
        if (!otp || otp.codeHash !== hashToken(code)) {
          throw Object.assign(new Error('Code de réinitialisation invalide ou expiré.'), {
            status: 400,
          });
        }
        const user = draft.users.find((u) => u.email.toLowerCase() === email);
        if (!user) {
          throw Object.assign(new Error('Compte introuvable.'), { status: 404 });
        }
        otp.consumed = true;
        user.passwordHash = hashPassword(newPassword);
        user.updatedAt = new Date().toISOString();
        store.addNotification(draft, {
          userId: user.id,
          category: 'securite',
          title: 'Mot de passe modifié',
          body: 'Votre mot de passe a été réinitialisé avec succès.',
        });
      });
      res.json({ message: 'Mot de passe mis à jour. Vous pouvez vous connecter.' });
    } catch (err) {
      const status = (err as { status?: number }).status || 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  // ==================== CLIENT DASHBOARD & OPERATIONS ====================
  router.get('/dashboard', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json(buildDashboard(req.authUser!));
  });

  router.put('/profile', requireAuth, async (req: AuthedRequest, res: Response) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Profil invalide.' });
      return;
    }
    const updated = await store.withTransaction((draft) => {
      const user = draft.users.find((u) => u.id === req.authUser!.id)!;
      user.firstName = parsed.data.firstName;
      user.lastName = parsed.data.lastName;
      user.phone = parsed.data.phone;
      user.country = parsed.data.country;
      user.preferredCurrency = parsed.data.preferredCurrency;
      if (parsed.data.themePreference) {
        user.themePreference = parsed.data.themePreference;
      }
      user.updatedAt = new Date().toISOString();
      const acc = draft.accounts.find((a) => a.userId === user.id);
      if (acc) acc.currency = parsed.data.preferredCurrency;
      return toSafeUser(user, draft.adminUsers);
    });
    res.json({ user: updated });
  });

  router.post('/profile/password', requireAuth, async (req: AuthedRequest, res: Response) => {
    const parsed = passwordChangeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides.' });
      return;
    }
    try {
      await store.withTransaction((draft) => {
        const user = draft.users.find((u) => u.id === req.authUser!.id)!;
        if (!verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
          throw Object.assign(new Error('Mot de passe actuel incorrect.'), { status: 400 });
        }
        user.passwordHash = hashPassword(parsed.data.newPassword);
        user.updatedAt = new Date().toISOString();
        store.addNotification(draft, {
          userId: user.id,
          category: 'securite',
          title: 'Mot de passe modifié',
          body: 'La modification de votre mot de passe a été enregistrée.',
        });
      });
      void sendNexusEmail({
        to: req.authUser!.email,
        subject: 'Alerte sécurité : mot de passe modifié',
        template: 'password_changed',
        title: 'Mot de passe mis à jour',
        intro: 'Le mot de passe de votre compte NEXUS BANK a été modifié.',
      });
      res.json({ message: 'Mot de passe modifié avec succès.' });
    } catch (err) {
      const status = (err as { status?: number }).status || 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  // Deposits (NO auto-credit; pending until admin approves)
  router.post('/deposits', requireAuth, async (req: AuthedRequest, res: Response) => {
    const parsed = depositRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dépôt invalide.' });
      return;
    }
    if (parsed.data.proofMime && !ALLOWED_UPLOAD_MIMES.has(parsed.data.proofMime)) {
      res.status(400).json({ error: 'Format de justificatif non autorisé (PNG, JPG, WebP ou PDF).' });
      return;
    }

    const deposit = await store.withTransaction((draft) => {
      const account = draft.accounts.find((a) => a.userId === req.authUser!.id)!;
      const now = new Date().toISOString();
      const entry = {
        id: `dep_${crypto.randomBytes(5).toString('hex')}`,
        reference: generateReference('DEP'),
        userId: req.authUser!.id,
        accountId: account.id,
        amount: roundMoney(parsed.data.amount),
        currency: account.currency,
        method: parsed.data.method,
        externalReference: parsed.data.externalReference || undefined,
        proofFilename: parsed.data.proofFilename
          ? sanitizeFilename(parsed.data.proofFilename)
          : undefined,
        proofMime: parsed.data.proofMime,
        status: 'pending' as DepositStatus,
        createdAt: now,
        updatedAt: now,
      };
      draft.deposits.unshift(entry);
      store.addNotification(draft, {
        userId: req.authUser!.id,
        category: 'depot',
        title: 'Demande de dépôt enregistrée',
        body: `Votre demande ${entry.reference} de ${entry.amount.toFixed(2)} ${entry.currency} est en attente de validation administrative.`,
      });
      store.addAudit(draft, {
        actor: req.authUser,
        action: 'DEPOSIT_REQUESTED',
        entityType: 'deposit',
        entityId: entry.id,
        details: { amount: entry.amount, method: entry.method },
        ipAddress: req.ip,
      });
      return entry;
    });

    void sendNexusEmail({
      to: req.authUser!.email,
      subject: `Demande de dépôt ${deposit.reference} reçue`,
      template: 'deposit_notification',
      title: 'Dépôt en attente de validation',
      intro: 'Aucun crédit automatique n’est appliqué. Notre équipe validera cette demande de démonstration.',
      detailRows: [
        { label: 'Référence', value: deposit.reference },
        { label: 'Montant', value: `${deposit.amount.toFixed(2)} ${deposit.currency}` },
        { label: 'Moyen', value: deposit.method },
      ],
    });

    res.status(201).json({ deposit });
  });

  // Withdrawals (cannot exceed demo balance)
  router.post('/withdrawals', requireAuth, async (req: AuthedRequest, res: Response) => {
    const parsed = withdrawalRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Retrait invalide.' });
      return;
    }
    try {
      const withdrawal = await store.withTransaction((draft) => {
        const account = draft.accounts.find((a) => a.userId === req.authUser!.id)!;
        const pendingSum = draft.withdrawals
          .filter(
            (w) =>
              w.userId === req.authUser!.id &&
              (w.status === 'pending' || w.status === 'verifying')
          )
          .reduce((s, w) => s + w.amount, 0);
        const amount = roundMoney(parsed.data.amount);
        if (amount > account.balance - pendingSum) {
          throw Object.assign(
            new Error(
              'Le montant demandé dépasse votre solde de démonstration disponible (en tenant compte des retraits en attente).'
            ),
            { status: 400 }
          );
        }
        const now = new Date().toISOString();
        const entry = {
          id: `wdr_${crypto.randomBytes(5).toString('hex')}`,
          reference: generateReference('RET'),
          userId: req.authUser!.id,
          accountId: account.id,
          amount,
          currency: account.currency,
          destinationLabel: parsed.data.destinationLabel,
          description: parsed.data.description,
          status: 'pending' as WithdrawalStatus,
          createdAt: now,
          updatedAt: now,
        };
        draft.withdrawals.unshift(entry);
        store.addNotification(draft, {
          userId: req.authUser!.id,
          category: 'retrait',
          title: 'Demande de retrait soumise',
          body: `Demande simulée ${entry.reference} de ${entry.amount.toFixed(2)} ${entry.currency} enregistrée.`,
        });
        store.addAudit(draft, {
          actor: req.authUser,
          action: 'WITHDRAWAL_REQUESTED',
          entityType: 'withdrawal',
          entityId: entry.id,
          details: { amount, destination: entry.destinationLabel },
          ipAddress: req.ip,
        });
        return entry;
      });

      void sendNexusEmail({
        to: req.authUser!.email,
        subject: `Demande de retrait ${withdrawal.reference}`,
        template: 'withdrawal_notification',
        title: 'Demande de retrait enregistrée',
        intro: 'Cette demande reste strictement simulée et n’exécute aucun transfert d’argent réel.',
        detailRows: [
          { label: 'Référence', value: withdrawal.reference },
          { label: 'Montant', value: `${withdrawal.amount.toFixed(2)} ${withdrawal.currency}` },
          { label: 'Destination', value: withdrawal.destinationLabel },
        ],
      });

      res.status(201).json({ withdrawal });
    } catch (err) {
      const status = (err as { status?: number }).status || 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  // Beneficiaries & Transfers
  router.post('/beneficiaries', requireAuth, async (req: AuthedRequest, res: Response) => {
    const parsed = beneficiarySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Bénéficiaire invalide.' });
      return;
    }
    const beneficiary = await store.withTransaction((draft) => {
      const entry = {
        id: `ben_${crypto.randomBytes(5).toString('hex')}`,
        userId: req.authUser!.id,
        name: parsed.data.name,
        demoAccountNumber: parsed.data.demoAccountNumber.toUpperCase(),
        label: parsed.data.label || 'Bénéficiaire démo',
        createdAt: new Date().toISOString(),
      };
      draft.beneficiaries.unshift(entry);
      return entry;
    });
    res.status(201).json({ beneficiary });
  });

  router.delete('/beneficiaries/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    await store.withTransaction((draft) => {
      draft.beneficiaries = draft.beneficiaries.filter(
        (b) => !(b.id === req.params.id && b.userId === req.authUser!.id)
      );
    });
    res.json({ ok: true });
  });

  router.post('/transfers', requireAuth, async (req: AuthedRequest, res: Response) => {
    const parsed = transferSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Virement invalide.' });
      return;
    }
    try {
      const result = await store.executeInternalTransfer({
        sender: req.authUser!,
        beneficiaryId: parsed.data.beneficiaryId,
        amount: parsed.data.amount,
        reason: parsed.data.reason,
        idempotencyKey: parsed.data.idempotencyKey,
        ipAddress: req.ip,
      });
      res.status(result.duplicate ? 200 : 201).json(result);
    } catch (err) {
      const status = (err as { status?: number }).status || 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  // Virtual Cards
  router.post('/cards', requireAuth, async (req: AuthedRequest, res: Response) => {
    const tierRaw = String(req.body?.tier || 'virtual');
    const tier: CardTier =
      tierRaw === 'classic' || tierRaw === 'premium' || tierRaw === 'virtual'
        ? tierRaw
        : 'virtual';

    const card = await store.withTransaction((draft) => {
      const account = draft.accounts.find((a) => a.userId === req.authUser!.id)!;
      const existingCount = draft.virtualCards.filter((c) => c.userId === req.authUser!.id).length;
      if (existingCount >= 6) {
        throw Object.assign(new Error('Limite de 6 cartes de démonstration atteinte.'), {
          status: 400,
        });
      }
      const nums = generateDemoCardNumber(tier);
      const entry = {
        id: `card_${crypto.randomBytes(5).toString('hex')}`,
        userId: req.authUser!.id,
        accountId: account.id,
        holderName: `${req.authUser!.firstName} ${req.authUser!.lastName}`.toUpperCase(),
        tier,
        maskedNumber: nums.maskedNumber,
        demoFullNumber: nums.demoFullNumber,
        demoExpiry: `08/${String((new Date().getFullYear() + 3) % 100)}`,
        demoCvv: String(crypto.randomInt(100, 999)),
        currency: account.currency,
        balance: 0,
        status: 'active' as const,
        createdAt: new Date().toISOString(),
      };
      draft.virtualCards.push(entry);
      store.addNotification(draft, {
        userId: req.authUser!.id,
        category: 'carte',
        title: 'Nouvelle carte virtuelle de démonstration',
        body: `Carte NEXUS ${tier.toUpperCase()} créée (${entry.maskedNumber}).`,
      });
      return entry;
    });
    res.status(201).json({ card });
  });

  router.patch('/cards/:id/status', requireAuth, async (req: AuthedRequest, res: Response) => {
    const status = String(req.body?.status || '');
    if (!['active', 'inactive', 'blocked'].includes(status)) {
      res.status(400).json({ error: 'Statut de carte invalide.' });
      return;
    }
    try {
      const card = await store.withTransaction((draft) => {
        const target = draft.virtualCards.find(
          (c) => c.id === req.params.id && c.userId === req.authUser!.id
        );
        if (!target) {
          throw Object.assign(new Error('Carte introuvable.'), { status: 404 });
        }
        target.status = status as 'active' | 'inactive' | 'blocked';
        store.addAudit(draft, {
          actor: req.authUser,
          action: 'CARD_STATUS_CHANGED',
          entityType: 'virtual_card',
          entityId: target.id,
          details: { status },
          ipAddress: req.ip,
        });
        return target;
      });
      res.json({ card });
    } catch (err) {
      const code = (err as { status?: number }).status || 500;
      res.status(code).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  router.post('/cards/:id/topup', requireAuth, async (req: AuthedRequest, res: Response) => {
    const parsed = cardTopupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Montant invalide.' });
      return;
    }
    try {
      const result = await store.withTransaction((draft) => {
        const cached = draft.idempotencyKeys[parsed.data.idempotencyKey];
        if (cached) {
          return { ...(cached.response as object), duplicate: true };
        }
        const card = draft.virtualCards.find(
          (c) => c.id === req.params.id && c.userId === req.authUser!.id
        );
        if (!card) {
          throw Object.assign(new Error('Carte introuvable.'), { status: 404 });
        }
        if (card.status === 'blocked') {
          throw Object.assign(new Error('Débloquez la carte avant de la recharger.'), {
            status: 400,
          });
        }
        const account = draft.accounts.find((a) => a.id === card.accountId)!;
        const amount = roundMoney(parsed.data.amount);
        if (account.balance < amount) {
          throw Object.assign(new Error('Solde principal de démonstration insuffisant.'), {
            status: 400,
          });
        }
        const now = new Date().toISOString();
        account.balance = roundMoney(account.balance - amount);
        card.balance = roundMoney(card.balance + amount);

        draft.cardTransactions.unshift({
          id: `ctx_${crypto.randomBytes(5).toString('hex')}`,
          cardId: card.id,
          userId: req.authUser!.id,
          type: 'topup',
          amount,
          currency: card.currency,
          description: 'Recharge depuis compte principal démo',
          createdAt: now,
        });

        draft.transactions.unshift({
          id: `tx_${crypto.randomBytes(6).toString('hex')}`,
          reference: generateReference('CRD'),
          userId: req.authUser!.id,
          accountId: account.id,
          type: 'card_topup',
          direction: 'debit',
          amount,
          currency: account.currency,
          status: 'completed',
          description: `Recharge carte ${card.tier.toUpperCase()} (${card.maskedNumber})`,
          counterparty: 'Carte virtuelle démo',
          idempotencyKey: parsed.data.idempotencyKey,
          createdAt: now,
        });

        const response = { card, accountBalance: account.balance };
        draft.idempotencyKeys[parsed.data.idempotencyKey] = {
          userId: req.authUser!.id,
          response,
          createdAt: now,
        };
        return { ...response, duplicate: false };
      });
      res.json(result);
    } catch (err) {
      const code = (err as { status?: number }).status || 500;
      res.status(code).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  // Loans / Financing
  router.post('/loans', requireAuth, async (req: AuthedRequest, res: Response) => {
    const parsed = loanApplicationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Demande invalide.' });
      return;
    }
    const sim = calculateLoanSimulation(parsed.data.requestedAmount, parsed.data.durationMonths, 4.9);
    const application = await store.withTransaction((draft) => {
      const now = new Date().toISOString();
      const entry = {
        id: `loan_${crypto.randomBytes(5).toString('hex')}`,
        reference: generateReference('FIN'),
        userId: req.authUser!.id,
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        monthlyIncome: roundMoney(parsed.data.monthlyIncome),
        requestedAmount: roundMoney(parsed.data.requestedAmount),
        durationMonths: parsed.data.durationMonths,
        indicativeRate: sim.annualRatePercent,
        indicativeMonthlyPayment: sim.monthlyPayment,
        indicativeTotal: sim.totalCost,
        reason: parsed.data.reason,
        projectDescription: parsed.data.projectDescription,
        status: 'submitted' as LoanStatus,
        createdAt: now,
        updatedAt: now,
      };
      draft.loanApplications.unshift(entry);
      store.addNotification(draft, {
        userId: req.authUser!.id,
        category: 'financement',
        title: 'Simulation de financement soumise',
        body: `Votre demande ${entry.reference} est enregistrée (simulation indicative, non contractuelle).`,
      });
      return entry;
    });

    void sendNexusEmail({
      to: req.authUser!.email,
      subject: `Demande de financement ${application.reference} enregistrée`,
      template: 'loan_notification',
      title: 'Simulation enregistrée',
      intro: 'Cette demande ne constitue pas une offre de crédit réelle.',
      detailRows: [
        { label: 'Référence', value: application.reference },
        { label: 'Montant indicatif', value: `${application.requestedAmount.toFixed(2)} EUR` },
        { label: 'Mensualité indicative', value: `${application.indicativeMonthlyPayment.toFixed(2)} EUR` },
      ],
    });

    res.status(201).json({ application });
  });

  // Affiliate Bonus Transfer
  router.post('/affiliate/transfer', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const result = await store.transferAffiliateBonuses({
        user: req.authUser!,
        ipAddress: req.ip,
      });
      void sendNexusEmail({
        to: req.authUser!.email,
        subject: 'Bonus d’affiliation transférés',
        template: 'bonus_notification',
        title: 'Transfert effectué',
        intro: `${result.transferredAmount.toFixed(2)} EUR de démonstration ont été ajoutés à votre compte principal.`,
      });
      res.json(result);
    } catch (err) {
      const code = (err as { status?: number }).status || 500;
      res.status(code).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  // Notifications
  router.patch('/notifications/:id/read', requireAuth, async (req: AuthedRequest, res: Response) => {
    await store.withTransaction((draft) => {
      const n = draft.notifications.find(
        (item) => item.id === req.params.id && item.userId === req.authUser!.id
      );
      if (n) n.isRead = true;
    });
    res.json({ ok: true });
  });

  router.post('/notifications/read-all', requireAuth, async (req: AuthedRequest, res: Response) => {
    await store.withTransaction((draft) => {
      for (const n of draft.notifications) {
        if (n.userId === req.authUser!.id) n.isRead = true;
      }
    });
    res.json({ ok: true });
  });

  router.delete('/notifications/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    await store.withTransaction((draft) => {
      draft.notifications = draft.notifications.filter(
        (n) => !(n.id === req.params.id && n.userId === req.authUser!.id)
      );
    });
    res.json({ ok: true });
  });

  // Support Tickets
  router.post('/support', requireAuth, async (req: AuthedRequest, res: Response) => {
    const parsed = supportMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ticket invalide.' });
      return;
    }
    if (parsed.data.attachmentMime && !ALLOWED_UPLOAD_MIMES.has(parsed.data.attachmentMime)) {
      res.status(400).json({ error: 'Type de fichier non autorisé.' });
      return;
    }
    const ticket = await store.withTransaction((draft) => {
      const now = new Date().toISOString();
      const entry = {
        id: `sup_${crypto.randomBytes(5).toString('hex')}`,
        reference: generateReference('SUP'),
        userId: req.authUser!.id,
        userEmail: req.authUser!.email,
        category: parsed.data.category,
        subject: parsed.data.subject,
        message: parsed.data.message,
        attachmentName: parsed.data.attachmentName
          ? sanitizeFilename(parsed.data.attachmentName)
          : undefined,
        status: 'open' as SupportStatus,
        createdAt: now,
        updatedAt: now,
      };
      draft.supportMessages.unshift(entry);
      return entry;
    });
    res.status(201).json({ ticket });
  });

  // ==================== ADMIN BOOTSTRAP & PANEL ====================
  router.get('/admin/bootstrap-status', (_req: Request, res: Response) => {
    const db = store.snapshot();
    const envConfigured = Boolean(process.env.SUPER_ADMIN_EMAIL && process.env.SUPER_ADMIN_PASSWORD);
    res.json({
      needsSetup: !db.adminBootstrapped && !envConfigured,
      envConfigured,
    });
  });

  router.post('/admin/bootstrap', authRateLimit, async (req: Request, res: Response) => {
    const envConfigured = Boolean(process.env.SUPER_ADMIN_EMAIL && process.env.SUPER_ADMIN_PASSWORD);
    if (envConfigured) {
      res.status(403).json({
        error: 'Le Super Admin est déjà configuré via les variables d’environnement.',
      });
      return;
    }
    const parsed = adminSetupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides.' });
      return;
    }

    try {
      const result = await store.withTransaction((draft) => {
        if (draft.adminBootstrapped) {
          throw Object.assign(new Error('Le Super Admin initial a déjà été configuré.'), {
            status: 409,
          });
        }
        const email = parsed.data.email.toLowerCase();
        const now = new Date().toISOString();
        let user = draft.users.find((u) => u.email.toLowerCase() === email);
        if (!user) {
          const userId = `usr_admin_${crypto.randomBytes(5).toString('hex')}`;
          user = {
            id: userId,
            clientId: `NXA-${new Date().getFullYear()}-0001`,
            email,
            passwordHash: hashPassword(parsed.data.password),
            emailVerified: true,
            status: 'active',
            referralCode: store.makeUniqueReferralCode(draft, parsed.data.firstName),
            firstName: parsed.data.firstName,
            lastName: parsed.data.lastName,
            phone: '+33 1 00 00 00 00',
            country: 'France',
            preferredCurrency: 'EUR',
            themePreference: 'dark',
            createdAt: now,
            updatedAt: now,
          };
          draft.users.push(user);
          draft.accounts.push({
            id: `acc_${userId}`,
            userId,
            demoAccountNumber: generateDemoAccountNumber(),
            label: 'Compte administrateur démo',
            currency: 'EUR',
            balance: 0,
            affiliateBonusBalance: 0,
            status: 'active',
            createdAt: now,
          });
        } else {
          user.passwordHash = hashPassword(parsed.data.password);
          user.emailVerified = true;
          user.status = 'active';
          user.updatedAt = now;
        }
        draft.adminUsers.push({
          id: `adm_${crypto.randomBytes(5).toString('hex')}`,
          userId: user.id,
          roleCode: 'super_admin',
          active: true,
          createdAt: now,
        });
        draft.adminBootstrapped = true;

        const token = generateSessionToken();
        store.createSession(draft, user.id, token);
        store.addAudit(draft, {
          actor: user,
          action: 'SUPER_ADMIN_BOOTSTRAPPED',
          entityType: 'admin_user',
          entityId: user.id,
          ipAddress: req.ip,
        });
        return { token, user: toSafeUser(user, draft.adminUsers) };
      });
      setSessionCookie(res, result.token);
      res.status(201).json(result);
    } catch (err) {
      const code = (err as { status?: number }).status || 500;
      res.status(code).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  router.get('/admin/overview', requireAuth, requirePermission('clients.read'), (_req: AuthedRequest, res: Response) => {
    const db = store.snapshot();
    const clients = db.users
      .filter((u) => !db.adminUsers.some((a) => a.userId === u.id))
      .map((u) => {
        const account = db.accounts.find((a) => a.userId === u.id);
        return {
          ...toSafeUser(u, db.adminUsers),
          accountBalance: account?.balance || 0,
          currency: account?.currency || u.preferredCurrency,
          demoAccountNumber: account?.demoAccountNumber || '—',
        };
      });

    const totalBonus = roundMoney(db.referralRewards.reduce((s, r) => s + r.amount, 0));

    res.json({
      kpis: {
        totalClients: clients.length,
        activeClients: clients.filter((c) => c.status === 'active').length,
        newSignups7d: clients.filter(
          (c) => new Date(c.createdAt).getTime() > Date.now() - 7 * 86400_000
        ).length,
        pendingDeposits: db.deposits.filter((d) => d.status === 'pending').length,
        pendingWithdrawals: db.withdrawals.filter((w) => w.status === 'pending').length,
        totalTransactions: db.transactions.length,
        totalCards: db.virtualCards.length,
        loanApplications: db.loanApplications.length,
        totalReferrals: db.referrals.length,
        totalBonusGenerated: totalBonus,
      },
      clients,
      deposits: db.deposits.map((d) => ({
        ...d,
        clientEmail: db.users.find((u) => u.id === d.userId)?.email || '—',
        clientName: (() => {
          const u = db.users.find((us) => us.id === d.userId);
          return u ? `${u.firstName} ${u.lastName}` : '—';
        })(),
      })),
      withdrawals: db.withdrawals.map((w) => ({
        ...w,
        clientEmail: db.users.find((u) => u.id === w.userId)?.email || '—',
        clientName: (() => {
          const u = db.users.find((us) => us.id === w.userId);
          return u ? `${u.firstName} ${u.lastName}` : '—';
        })(),
      })),
      cards: db.virtualCards.map((c) => ({
        ...c,
        clientEmail: db.users.find((u) => u.id === c.userId)?.email || '—',
      })),
      loans: db.loanApplications,
      referrals: db.referrals.map((r) => ({
        ...r,
        referrerEmail: db.users.find((u) => u.id === r.referrerUserId)?.email || '—',
      })),
      rewards: db.referralRewards.map((rw) => ({
        ...rw,
        referrerEmail: db.users.find((u) => u.id === rw.referrerUserId)?.email || '—',
      })),
      affiliateSettings: db.affiliateSettings,
      supportMessages: db.supportMessages,
      contactMessages: db.contactMessages,
      transactions: db.transactions.slice(0, 100),
      adminUsers: db.adminUsers.map((a) => {
        const u = db.users.find((us) => us.id === a.userId);
        return {
          ...a,
          email: u?.email || '—',
          fullName: u ? `${u.firstName} ${u.lastName}` : '—',
        };
      }),
      auditLogs: db.auditLogs.slice(0, 120),
      emailLogs: getRecentEmailLogs(),
    });
  });

  router.patch('/admin/clients/:id/status', requireAuth, requirePermission('clients.manage'), async (req: AuthedRequest, res: Response) => {
    const status = String(req.body?.status || '');
    if (!['active', 'suspended'].includes(status)) {
      res.status(400).json({ error: 'Statut invalide.' });
      return;
    }
    try {
      const updated = await store.withTransaction((draft) => {
        const target = draft.users.find((u) => u.id === req.params.id);
        if (!target) throw Object.assign(new Error('Client introuvable.'), { status: 404 });
        if (draft.adminUsers.some((a) => a.userId === target.id && a.roleCode === 'super_admin')) {
          throw Object.assign(new Error('Impossible de suspendre un Super Admin.'), { status: 403 });
        }
        target.status = status as 'active' | 'suspended';
        target.updatedAt = new Date().toISOString();
        store.addAudit(draft, {
          actor: req.authUser,
          action: status === 'suspended' ? 'CLIENT_SUSPENDED' : 'CLIENT_ACTIVATED',
          entityType: 'user',
          entityId: target.id,
          ipAddress: req.ip,
        });
        return toSafeUser(target, draft.adminUsers);
      });
      res.json({ client: updated });
    } catch (err) {
      const code = (err as { status?: number }).status || 500;
      res.status(code).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  router.post('/admin/deposits/:id/review', requireAuth, requirePermission('deposits.review'), async (req: AuthedRequest, res: Response) => {
    const action = String(req.body?.action || '');
    const comment = String(req.body?.comment || '').trim().slice(0, 400);

    try {
      if (action === 'approve') {
        const result = await store.approveDepositIdempotent({
          depositId: req.params.id,
          adminUser: req.authUser!,
          comment: comment || undefined,
          ipAddress: req.ip,
        });
        res.json(result);
        return;
      }
      if (!['reject', 'info_requested'].includes(action)) {
        res.status(400).json({ error: 'Action invalide.' });
        return;
      }
      const deposit = await store.withTransaction((draft) => {
        const target = draft.deposits.find((d) => d.id === req.params.id);
        if (!target) throw Object.assign(new Error('Dépôt introuvable.'), { status: 404 });
        if (target.status === 'approved') {
          throw Object.assign(new Error('Impossible de rejeter un dépôt déjà approuvé.'), {
            status: 409,
          });
        }
        target.status = action === 'reject' ? 'rejected' : 'info_requested';
        target.adminComment = comment || (action === 'reject' ? 'Demande rejetée.' : 'Informations complémentaires requises.');
        target.reviewedBy = req.authUser!.id;
        target.reviewedAt = new Date().toISOString();
        target.updatedAt = new Date().toISOString();
        store.addNotification(draft, {
          userId: target.userId,
          category: 'depot',
          title: action === 'reject' ? 'Dépôt rejeté' : 'Informations demandées',
          body: `Dépôt ${target.reference} : ${target.adminComment}`,
        });
        store.addAudit(draft, {
          actor: req.authUser,
          action: action === 'reject' ? 'DEPOSIT_REJECTED' : 'DEPOSIT_INFO_REQUESTED',
          entityType: 'deposit',
          entityId: target.id,
          details: { comment },
          ipAddress: req.ip,
        });
        return target;
      });
      res.json({ deposit });
    } catch (err) {
      const code = (err as { status?: number }).status || 500;
      res.status(code).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  router.post('/admin/withdrawals/:id/review', requireAuth, requirePermission('withdrawals.review'), async (req: AuthedRequest, res: Response) => {
    const action = String(req.body?.action || '');
    const comment = String(req.body?.comment || '').trim().slice(0, 400);
    if (!['approve', 'reject'].includes(action)) {
      res.status(400).json({ error: 'Action invalide.' });
      return;
    }
    try {
      const withdrawal = await store.withTransaction((draft) => {
        const target = draft.withdrawals.find((w) => w.id === req.params.id);
        if (!target) throw Object.assign(new Error('Retrait introuvable.'), { status: 404 });
        if (target.status === 'approved' || target.status === 'rejected') {
          return target;
        }
        const now = new Date().toISOString();
        if (action === 'approve') {
          const account = draft.accounts.find((a) => a.id === target.accountId)!;
          if (account.balance < target.amount) {
            throw Object.assign(new Error('Solde client insuffisant pour approuver ce retrait.'), {
              status: 400,
            });
          }
          account.balance = roundMoney(account.balance - target.amount);
          const txId = `tx_${crypto.randomBytes(6).toString('hex')}`;
          draft.transactions.unshift({
            id: txId,
            reference: target.reference,
            userId: target.userId,
            accountId: target.accountId,
            type: 'withdrawal',
            direction: 'debit',
            amount: target.amount,
            currency: target.currency,
            status: 'completed',
            description: `Retrait de démonstration approuvé (${target.destinationLabel})`,
            counterparty: target.destinationLabel,
            createdAt: now,
          });
          target.status = 'approved';
          target.transactionId = txId;
        } else {
          target.status = 'rejected';
        }
        target.adminComment = comment || (action === 'approve' ? 'Retrait de démonstration validé.' : 'Demande rejetée.');
        target.reviewedBy = req.authUser!.id;
        target.reviewedAt = now;
        target.updatedAt = now;
        store.addNotification(draft, {
          userId: target.userId,
          category: 'retrait',
          title: action === 'approve' ? 'Retrait validé (démo)' : 'Retrait rejeté',
          body: `${target.reference} : ${target.adminComment}`,
        });
        store.addAudit(draft, {
          actor: req.authUser,
          action: action === 'approve' ? 'WITHDRAWAL_APPROVED' : 'WITHDRAWAL_REJECTED',
          entityType: 'withdrawal',
          entityId: target.id,
          details: { amount: target.amount, comment },
          ipAddress: req.ip,
        });
        return target;
      });
      res.json({ withdrawal });
    } catch (err) {
      const code = (err as { status?: number }).status || 500;
      res.status(code).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  router.patch('/admin/cards/:id', requireAuth, requirePermission('cards.manage'), async (req: AuthedRequest, res: Response) => {
    const status = req.body?.status as string | undefined;
    const adjustAmount = Number(req.body?.adjustAmount || 0);
    try {
      const card = await store.withTransaction((draft) => {
        const target = draft.virtualCards.find((c) => c.id === req.params.id);
        if (!target) throw Object.assign(new Error('Carte introuvable.'), { status: 404 });
        if (status && ['active', 'inactive', 'blocked'].includes(status)) {
          target.status = status as 'active' | 'inactive' | 'blocked';
        }
        if (Number.isFinite(adjustAmount) && adjustAmount !== 0) {
          const nextBal = roundMoney(target.balance + adjustAmount);
          if (nextBal < 0) {
            throw Object.assign(new Error('Le solde de la carte ne peut pas être négatif.'), {
              status: 400,
            });
          }
          target.balance = nextBal;
          draft.cardTransactions.unshift({
            id: `ctx_${crypto.randomBytes(5).toString('hex')}`,
            cardId: target.id,
            userId: target.userId,
            type: adjustAmount > 0 ? 'admin_credit' : 'admin_debit',
            amount: Math.abs(adjustAmount),
            currency: target.currency,
            description:
              adjustAmount > 0
                ? 'Ajustement crédit administrateur (démo)'
                : 'Ajustement débit administrateur (démo)',
            createdAt: new Date().toISOString(),
          });
        }
        store.addAudit(draft, {
          actor: req.authUser,
          action: 'ADMIN_CARD_UPDATED',
          entityType: 'virtual_card',
          entityId: target.id,
          details: { status, adjustAmount },
          ipAddress: req.ip,
        });
        return target;
      });
      res.json({ card });
    } catch (err) {
      const code = (err as { status?: number }).status || 500;
      res.status(code).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  router.patch('/admin/loans/:id', requireAuth, requirePermission('loans.review'), async (req: AuthedRequest, res: Response) => {
    const status = String(req.body?.status || '') as LoanStatus;
    const comment = String(req.body?.comment || '').trim().slice(0, 500);
    const allowed: LoanStatus[] = [
      'submitted',
      'in_review',
      'info_requested',
      'approved_simulation',
      'rejected',
      'closed',
    ];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Statut de financement invalide.' });
      return;
    }
    try {
      const loan = await store.withTransaction((draft) => {
        const target = draft.loanApplications.find((l) => l.id === req.params.id);
        if (!target) throw Object.assign(new Error('Dossier introuvable.'), { status: 404 });
        target.status = status;
        target.adminComment = comment || target.adminComment;
        target.reviewedBy = req.authUser!.id;
        target.updatedAt = new Date().toISOString();
        store.addNotification(draft, {
          userId: target.userId,
          category: 'financement',
          title: 'Mise à jour de votre financement',
          body: `Dossier ${target.reference} : nouveau statut enregistré.`,
        });
        store.addAudit(draft, {
          actor: req.authUser,
          action: 'LOAN_STATUS_UPDATED',
          entityType: 'loan_application',
          entityId: target.id,
          details: { status, comment },
          ipAddress: req.ip,
        });
        return target;
      });
      res.json({ loan });
    } catch (err) {
      const code = (err as { status?: number }).status || 500;
      res.status(code).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  router.put('/admin/affiliate/settings', requireAuth, requirePermission('affiliates.manage'), async (req: AuthedRequest, res: Response) => {
    const bonusAmount = Number(req.body?.bonusAmount);
    if (!Number.isFinite(bonusAmount) || bonusAmount < 0 || bonusAmount > 10000) {
      res.status(400).json({ error: 'Montant du bonus invalide.' });
      return;
    }
    const settings = await store.withTransaction((draft) => {
      draft.affiliateSettings = {
        ...draft.affiliateSettings,
        bonusAmount: roundMoney(bonusAmount),
        triggerEvent: String(req.body?.triggerEvent || draft.affiliateSettings.triggerEvent).slice(0, 120),
        conditions: String(req.body?.conditions || draft.affiliateSettings.conditions).slice(0, 400),
        enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : draft.affiliateSettings.enabled,
      };
      store.addAudit(draft, {
        actor: req.authUser,
        action: 'AFFILIATE_SETTINGS_UPDATED',
        entityType: 'app_settings',
        details: draft.affiliateSettings as unknown as Record<string, unknown>,
        ipAddress: req.ip,
      });
      return draft.affiliateSettings;
    });
    res.json({ settings });
  });

  router.post('/admin/rewards/:id/review', requireAuth, requirePermission('affiliates.manage'), async (req: AuthedRequest, res: Response) => {
    const action = String(req.body?.action || '');
    if (!['validate', 'reject'].includes(action)) {
      res.status(400).json({ error: 'Action invalide.' });
      return;
    }
    try {
      const reward = await store.withTransaction((draft) => {
        const target = draft.referralRewards.find((r) => r.id === req.params.id);
        if (!target) throw Object.assign(new Error('Bonus introuvable.'), { status: 404 });
        if (target.status === 'transferred') {
          throw Object.assign(new Error('Ce bonus a déjà été transféré.'), { status: 409 });
        }
        const ref = draft.referrals.find((r) => r.id === target.referralId);
        const acc = draft.accounts.find((a) => a.userId === target.referrerUserId);
        if (action === 'validate' && target.status !== 'validated') {
          target.status = 'validated';
          if (ref) ref.status = 'validated';
          if (acc) acc.affiliateBonusBalance = roundMoney(acc.affiliateBonusBalance + target.amount);
        } else if (action === 'reject') {
          if (target.status === 'validated' && acc) {
            acc.affiliateBonusBalance = roundMoney(
              Math.max(0, acc.affiliateBonusBalance - target.amount)
            );
          }
          target.status = 'rejected';
          if (ref) ref.status = 'rejected';
        }
        target.updatedAt = new Date().toISOString();
        store.addAudit(draft, {
          actor: req.authUser,
          action: action === 'validate' ? 'REWARD_VALIDATED' : 'REWARD_REJECTED',
          entityType: 'referral_reward',
          entityId: target.id,
          ipAddress: req.ip,
        });
        return target;
      });
      res.json({ reward });
    } catch (err) {
      const code = (err as { status?: number }).status || 500;
      res.status(code).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  router.patch('/admin/support/:id', requireAuth, requirePermission('support.manage'), async (req: AuthedRequest, res: Response) => {
    const status = String(req.body?.status || 'resolved') as SupportStatus;
    const reply = String(req.body?.reply || '').trim().slice(0, 1500);
    const ticket = await store.withTransaction((draft) => {
      const target = draft.supportMessages.find((s) => s.id === req.params.id);
      if (!target) throw Object.assign(new Error('Ticket introuvable.'), { status: 404 });
      if (['open', 'in_progress', 'resolved', 'closed'].includes(status)) {
        target.status = status;
      }
      if (reply) target.adminReply = reply;
      target.updatedAt = new Date().toISOString();
      if (target.userId) {
        store.addNotification(draft, {
          userId: target.userId,
          category: 'support',
          title: `Réponse du support (${target.reference})`,
          body: reply || 'Le statut de votre demande d’assistance a été mis à jour.',
        });
      }
      return target;
    });
    res.json({ ticket });
  });

  router.post('/admin/users/role', requireAuth, requirePermission('admins.manage'), async (req: AuthedRequest, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const roleCode = String(req.body?.roleCode || '') as AdminRoleCode;
    const validRoles: AdminRoleCode[] = [
      'super_admin',
      'admin',
      'client_manager',
      'support_agent',
      'ops_manager',
    ];
    if (!email || !validRoles.includes(roleCode)) {
      res.status(400).json({ error: 'E-mail et rôle valides requis.' });
      return;
    }
    try {
      const entry = await store.withTransaction((draft) => {
        const user = draft.users.find((u) => u.email.toLowerCase() === email);
        if (!user) {
          throw Object.assign(new Error('Aucun utilisateur trouvé avec cette adresse e-mail.'), {
            status: 404,
          });
        }
        const existing = draft.adminUsers.find((a) => a.userId === user.id);
        if (existing) {
          existing.roleCode = roleCode;
          existing.active = true;
          return existing;
        }
        const created = {
          id: `adm_${crypto.randomBytes(5).toString('hex')}`,
          userId: user.id,
          roleCode,
          active: true,
          createdAt: new Date().toISOString(),
        };
        draft.adminUsers.push(created);
        store.addAudit(draft, {
          actor: req.authUser,
          action: 'ADMIN_ROLE_ASSIGNED',
          entityType: 'admin_user',
          entityId: created.id,
          details: { email, roleCode },
          ipAddress: req.ip,
        });
        return created;
      });
      res.status(201).json({ adminUser: entry });
    } catch (err) {
      const code = (err as { status?: number }).status || 500;
      res.status(code).json({ error: err instanceof Error ? err.message : 'Erreur serveur.' });
    }
  });

  // Centralized error fallback for /api
  router.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Route API introuvable.' });
  });

  return router;
}
