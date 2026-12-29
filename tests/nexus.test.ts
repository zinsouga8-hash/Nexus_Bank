import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import { NexusStore } from '../backend/db/store.ts';
import { createApiRouter } from '../backend/routes/api.ts';
import { calculateLoanSimulation } from '../shared/validation.ts';

async function startTestApp() {
  const store = new NexusStore({ persistToDisk: false });
  const app = express();
  app.use(express.json());
  app.use('/api', createApiRouter(store));
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const req = async (path: string, opts: { method?: string; body?: unknown; token?: string } = {}) => {
    const headers: Record<string, string> = { 'X-Requested-With': 'NexusBank' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.token) headers['Authorization'] = `Bearer ${opts.token}`;
    const res = await fetch(`${baseUrl}${path}`, {
      method: opts.method || 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const json = (await res.json()) as Record<string, unknown>;
    return { status: res.status, json };
  };

  return { server, req, store };
}

test('NEXUS BANK full-stack critical flows & security invariants', async (t) => {
  const { server, req } = await startTestApp();
  t.after(() => server.close());

  // 1. Health endpoint
  const health = await req('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.status, 'ok');
  assert.equal(health.json.demoMode, true);

  // 2. Loan simulator calculation
  const sim = calculateLoanSimulation(10000, 36, 4.9);
  assert.ok(sim.monthlyPayment > 290 && sim.monthlyPayment < 310);
  assert.ok(sim.totalCost > 10000);

  // 3. First-run Super Admin bootstrap & lock
  const bootStatus = await req('/api/admin/bootstrap-status');
  assert.equal(bootStatus.json.needsSetup, true);

  const adminReg = await req('/api/admin/bootstrap', {
    method: 'POST',
    body: {
      firstName: 'Root',
      lastName: 'Admin',
      email: 'admin@nexus-test.local',
      password: 'StrongAdminPassword!1',
      confirmPassword: 'StrongAdminPassword!1',
    },
  });
  assert.equal(adminReg.status, 201);
  const adminToken = adminReg.json.token as string;

  // Bootstrap must lock after first claim
  const secondBoot = await req('/api/admin/bootstrap', {
    method: 'POST',
    body: {
      firstName: 'Evil',
      lastName: 'Actor',
      email: 'evil@nexus-test.local',
      password: 'StrongAdminPassword!2',
      confirmPassword: 'StrongAdminPassword!2',
    },
  });
  assert.equal(secondBoot.status, 409);

  // 4. Register client with referral code of demo user
  const clientReg = await req('/api/auth/register', {
    method: 'POST',
    body: {
      firstName: 'Alice',
      lastName: 'Test',
      email: 'alice@nexus-test.local',
      phone: '+33600000001',
      country: 'France',
      preferredCurrency: 'EUR',
      password: 'AlicePassword123!',
      confirmPassword: 'AlicePassword123!',
      referralCode: 'NEXUS-MARIANO-2026',
      acceptTerms: true,
    },
  });
  assert.equal(clientReg.status, 201);
  const clientToken = clientReg.json.token as string;
  const otp = clientReg.json.demoOtpPreview as string;
  assert.match(otp, /^\d{6}$/);

  // 5. Client cannot access /api/admin/overview (RBAC check)
  const forbiddenAdmin = await req('/api/admin/overview', { token: clientToken });
  assert.equal(forbiddenAdmin.status, 403);

  // 6. Verify OTP validates email & unlocks referral bonus for Mariano
  const verify = await req('/api/auth/verify-otp', {
    method: 'POST',
    body: { email: 'alice@nexus-test.local', code: otp, purpose: 'email_verify' },
  });
  assert.equal(verify.status, 200);
  assert.equal(verify.json.verified, true);

  // 7. Deposit does NOT auto-credit until admin approves
  const dep = await req('/api/deposits', {
    method: 'POST',
    token: clientToken,
    body: { amount: 1000, method: 'Virement bancaire simulé' },
  });
  assert.equal(dep.status, 201);
  const depId = (dep.json.deposit as { id: string }).id;

  const dashBefore = await req('/api/dashboard', { token: clientToken });
  assert.equal((dashBefore.json.account as { balance: number }).balance, 0);

  // 8. Admin double approval is idempotent (credits ONLY ONCE)
  const approve1 = await req(`/api/admin/deposits/${depId}/review`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'approve' },
  });
  assert.equal(approve1.status, 200);
  assert.equal(approve1.json.alreadyProcessed, false);
  assert.equal(approve1.json.accountBalance, 1000);

  const approve2 = await req(`/api/admin/deposits/${depId}/review`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'approve' },
  });
  assert.equal(approve2.status, 200);
  assert.equal(approve2.json.alreadyProcessed, true);
  assert.equal(approve2.json.accountBalance, 1000);

  // 9. Withdrawal exceeding balance must fail
  const overWdr = await req('/api/withdrawals', {
    method: 'POST',
    token: clientToken,
    body: { amount: 5000, destinationLabel: 'Externe test' },
  });
  assert.equal(overWdr.status, 400);

  // 10. Internal transfer idempotency prevents double debit
  const benRes = await req('/api/beneficiaries', {
    method: 'POST',
    token: clientToken,
    body: { name: 'Claire Dubois', demoAccountNumber: 'NXD-2026-4410-2081' },
  });
  const benId = (benRes.json.beneficiary as { id: string }).id;

  const tr1 = await req('/api/transfers', {
    method: 'POST',
    token: clientToken,
    body: { beneficiaryId: benId, amount: 200, reason: 'Test idemp', idempotencyKey: 'key_unique_123456' },
  });
  assert.equal(tr1.status, 201);
  assert.equal(tr1.json.newBalance, 800);

  const tr2 = await req('/api/transfers', {
    method: 'POST',
    token: clientToken,
    body: { beneficiaryId: benId, amount: 200, reason: 'Test idemp', idempotencyKey: 'key_unique_123456' },
  });
  assert.equal(tr2.status, 200);
  assert.equal(tr2.json.duplicate, true);
  assert.equal(tr2.json.newBalance, 800);

  // 11. Card topup works & cannot go negative
  const dashCard = await req('/api/dashboard', { token: clientToken });
  const cardId = (dashCard.json.cards as { id: string }[])[0].id;
  const topup = await req(`/api/cards/${cardId}/topup`, {
    method: 'POST',
    token: clientToken,
    body: { amount: 150, idempotencyKey: 'topup_key_123456' },
  });
  assert.equal(topup.status, 200);
  assert.equal(topup.json.accountBalance, 650);

  const negCard = await req(`/api/admin/cards/${cardId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { adjustAmount: -9999 },
  });
  assert.equal(negCard.status, 400);

  // 12. Affiliate bonus transfer works & cannot double transfer
  const demoLogin = await req('/api/auth/demo-client', { method: 'POST' });
  const demoToken = demoLogin.json.token as string;
  const bonusTx = await req('/api/affiliate/transfer', { method: 'POST', token: demoToken });
  assert.equal(bonusTx.status, 200);
  assert.ok((bonusTx.json.transferredAmount as number) >= 25);

  const bonusTxAgain = await req('/api/affiliate/transfer', { method: 'POST', token: demoToken });
  assert.equal(bonusTxAgain.status, 400);

  // 13. Data isolation: Alice cannot mutate Mariano's card
  const crossCard = await req('/api/cards/card_demo_premium/status', {
    method: 'PATCH',
    token: clientToken,
    body: { status: 'blocked' },
  });
  assert.equal(crossCard.status, 404);
});
