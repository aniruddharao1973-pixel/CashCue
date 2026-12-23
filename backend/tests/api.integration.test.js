process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const app = require('../src/app');
const { pool, query } = require('../src/config/db');
const { initDb } = require('../src/db/initDb');

const testEmail = `cashcue_test_${Date.now()}@example.com`;
let token = '';
let userId = null;
let bankId = null;
let customCatId = null;
let manualTxId = null;

test.before(async () => {
  await initDb();
});

test.after(async () => {
  if (userId) {
    await query('DELETE FROM users WHERE id = $1', [userId]);
  }
  await pool.end();
});

test('Health check responds with ok and connected database', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.database, 'connected');
});

test('Registers a user, seeds 10 default categories, and logs in', async () => {
  const regRes = await request(app)
    .post('/api/auth/register')
    .send({
      fullName: 'Aniruddha Test',
      email: testEmail,
      password: 'Password123',
      phone: '9876543210',
    });

  assert.equal(regRes.status, 201);
  assert.ok(regRes.body.token);
  assert.equal(regRes.body.user.email, testEmail);
  userId = regRes.body.user.id;

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: testEmail, password: 'Password123' });
  assert.equal(loginRes.status, 200);
  token = loginRes.body.token;

  const refreshRes = await request(app)
    .post('/api/auth/refresh')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(refreshRes.status, 200);
  assert.ok(refreshRes.body.token);
  assert.equal(refreshRes.body.user.email, testEmail);
  token = refreshRes.body.token;

  const catRes = await request(app)
    .get('/api/categories')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(catRes.status, 200);
  assert.equal(catRes.body.categories.length, 10);
});

test('Ingests valid debit & credit notifications, ignores OTP & duplicates', async () => {
  const debitRes = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'HDFC Bank',
      body: 'Amt Sent Rs.550.00 From HDFC Bank A/C *4321 To SWIGGY on 26-11-26 Ref 111122223333',
      packageName: 'com.google.android.apps.nbu.paisa.user',
    });
  assert.equal(debitRes.status, 201);
  assert.equal(debitRes.body.processed, true);
  assert.equal(debitRes.body.transaction.type, 'debit');
  assert.equal(debitRes.body.transaction.amount, 550);
  assert.equal(debitRes.body.transaction.categoryName, 'Food');
  bankId = debitRes.body.transaction.bankAccountId;

  // Duplicate notification should be ignored
  const dupRes = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'HDFC Bank',
      body: 'Amt Sent Rs.550.00 From HDFC Bank A/C *4321 To SWIGGY on 26-11-26 Ref 111122223333',
      packageName: 'com.google.android.apps.nbu.paisa.user',
    });
  assert.equal(dupRes.status, 200);
  assert.equal(dupRes.body.processed, false);
  assert.equal(dupRes.body.status, 'duplicate');

  // Credit notification
  const creditRes = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'HDFC Bank',
      body: 'Your HDFC Bank A/C XX4321 is credited by Rs.15,000.00 from SALARY CORP Ref 444455556666',
      packageName: 'com.android.mms',
    });
  assert.equal(creditRes.status, 201);
  assert.equal(creditRes.body.transaction.type, 'credit');
  assert.equal(creditRes.body.transaction.amount, 15000);

  // OTP notification should be ignored
  const otpRes = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'HDFC Bank',
      body: '884422 is your OTP for Rs.5000 payment.',
    });
  assert.equal(otpRes.status, 200);
  assert.equal(otpRes.body.processed, false);
  assert.equal(otpRes.body.status, 'ignored');

  // Companion app notifications (Kotak Bank + GPay for same ₹2,000 credit) should merge into 1 record
  const kotakRes = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Kotak Bank - ₹2,000 received from G SAVITHA KUM',
      body: 'Amount credited to XX6272. Check out details.',
      packageName: 'com.msf.kbank.mobile',
    });
  assert.equal(kotakRes.status, 201);
  assert.equal(kotakRes.body.transaction.type, 'credit');
  assert.equal(kotakRes.body.transaction.bankName, 'Kotak Mahindra Bank');

  const gpayCompanionRes = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'GPay - G SAVITHA KUMARI paid you ₹2,000.00',
      body: 'Tap to view.',
      packageName: 'com.google.android.apps.nbu.paisa.user',
    });
  assert.equal(gpayCompanionRes.status, 200);
  assert.equal(gpayCompanionRes.body.processed, false);
  assert.equal(gpayCompanionRes.body.status, 'duplicate');
  assert.equal(gpayCompanionRes.body.transaction.bankName, 'Kotak Mahindra Bank');
  assert.equal(gpayCompanionRes.body.transaction.paymentApp, 'Google Pay');
  assert.equal(gpayCompanionRes.body.transaction.counterparty, 'G SAVITHA KUMARI');

  // Clean up the extra ₹2,000 transaction so downstream dashboard totals test remains exact
  await request(app)
    .delete(`/api/transactions/${kotakRes.body.transaction.id}`)
    .set('Authorization', `Bearer ${token}`);

  // Reverse companion order: GPay arrives first, then Kotak Bank arrives second (e.g. VAIBHAV VINOD ₹1 credit)
  const gpayFirstRes = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'GPay - VAIBHAV VINOD paid you ₹1.00',
      body: 'Tap to view.',
      packageName: 'com.google.android.apps.nbu.paisa.user',
    });
  assert.equal(gpayFirstRes.status, 201);
  assert.equal(gpayFirstRes.body.transaction.type, 'credit');
  assert.equal(gpayFirstRes.body.transaction.counterparty, 'VAIBHAV VINOD');
  assert.notEqual(gpayFirstRes.body.transaction.categoryName, 'Bills & Utilities');

  const kotakSecondRes = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Kotak Bank - ₹1 received from VAIBHAV VINOD',
      body: 'Amount credited to XX6272. Check out details.',
      packageName: 'com.msf.kbank.mobile',
    });
  assert.equal(kotakSecondRes.status, 200);
  assert.equal(kotakSecondRes.body.processed, false);
  assert.equal(kotakSecondRes.body.status, 'duplicate');
  assert.equal(kotakSecondRes.body.transaction.bankName, 'Kotak Mahindra Bank');
  assert.equal(kotakSecondRes.body.transaction.accountNumberMasked, 'XXXX6272');
  assert.equal(kotakSecondRes.body.transaction.paymentApp, 'Google Pay');
  assert.equal(kotakSecondRes.body.transaction.counterparty, 'VAIBHAV VINOD');

  await request(app)
    .delete(`/api/transactions/${gpayFirstRes.body.transaction.id}`)
    .set('Authorization', `Bearer ${token}`);

  // Rapid back-to-back debits of same amount (₹1) within 2 seconds to different people must BOTH track
  const nowMs = Date.now();
  const rapidDebit1 = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Kotak Bank - ₹1 sent to VENKAT RAO',
      body: 'Amount debited from XX6272. Check out details.',
      packageName: 'com.msf.kbank.mobile',
      receivedAt: new Date(nowMs).toISOString(),
    });
  assert.equal(rapidDebit1.status, 201);
  assert.equal(rapidDebit1.body.processed, true);

  const rapidDebit2 = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Kotak Bank - ₹1 sent to VAIBHAV VINOD',
      body: 'Amount debited from XX6272. Check out details.',
      packageName: 'com.msf.kbank.mobile',
      receivedAt: new Date(nowMs + 2000).toISOString(),
    });
  assert.equal(rapidDebit2.status, 201);
  assert.equal(rapidDebit2.body.processed, true);

  // Rapid back-to-back credits of same amount (₹1) within seconds from multiple people must ALL track
  const rapidCredit1 = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Kotak Bank - ₹1 received from VAIBHAV VINOD',
      body: 'Amount credited to XX6272. Check out details.',
      packageName: 'com.msf.kbank.mobile',
      receivedAt: new Date(nowMs + 4000).toISOString(),
    });
  assert.equal(rapidCredit1.status, 201);
  assert.equal(rapidCredit1.body.processed, true);

  const rapidCredit2 = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Kotak Bank - ₹1 received from SREERAG P K',
      body: 'Amount credited to XX6272. Check out details.',
      packageName: 'com.msf.kbank.mobile',
      receivedAt: new Date(nowMs + 6000).toISOString(),
    });
  assert.equal(rapidCredit2.status, 201);
  assert.equal(rapidCredit2.body.processed, true);

  // Same person sending ₹1 again 6 seconds later must also track
  const rapidCredit3SamePerson = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Kotak Bank - ₹1 received from SREERAG P K',
      body: 'Amount credited to XX6272. Check out details.',
      packageName: 'com.msf.kbank.mobile',
      receivedAt: new Date(nowMs + 12000).toISOString(),
    });
  assert.equal(rapidCredit3SamePerson.status, 201);
  assert.equal(rapidCredit3SamePerson.body.processed, true);

  for (const id of [
    rapidDebit1.body.transaction.id,
    rapidDebit2.body.transaction.id,
    rapidCredit1.body.transaction.id,
    rapidCredit2.body.transaction.id,
    rapidCredit3SamePerson.body.transaction.id,
  ]) {
    await request(app)
      .delete(`/api/transactions/${id}`)
      .set('Authorization', `Bearer ${token}`);
  }
});

test('Bank tracking toggle blocks incoming notifications when disabled', async () => {
  const toggleOff = await request(app)
    .patch(`/api/banks/${bankId}/tracking`)
    .set('Authorization', `Bearer ${token}`)
    .send({ trackingEnabled: false });
  assert.equal(toggleOff.status, 200);
  assert.equal(toggleOff.body.bank.trackingEnabled, false);

  const blockedRes = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'HDFC Bank',
      body: 'Amt Sent Rs.200.00 From HDFC Bank A/C *4321 To ZOMATO Ref 777788889999',
    });
  assert.equal(blockedRes.status, 200);
  assert.equal(blockedRes.body.processed, false);
  assert.equal(blockedRes.body.status, 'tracking_disabled');

  // Re-enable tracking
  await request(app)
    .patch(`/api/banks/${bankId}/tracking`)
    .set('Authorization', `Bearer ${token}`)
    .send({ trackingEnabled: true });

  const bankTxRes = await request(app)
    .get(`/api/banks/${bankId}/transactions`)
    .set('Authorization', `Bearer ${token}`);
  assert.equal(bankTxRes.status, 200);
  assert.equal(bankTxRes.body.transactions.length, 2);
});

test('Transactions CRUD, search, filters, and custom category work', async () => {
  const catRes = await request(app)
    .post('/api/categories')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Books & Learning', icon: 'book', color: '#0ea5e9', keywords: 'udemy,coursera' });
  assert.equal(catRes.status, 201);
  customCatId = catRes.body.category.id;

  const createRes = await request(app)
    .post('/api/transactions')
    .set('Authorization', `Bearer ${token}`)
    .send({
      type: 'debit',
      amount: 799,
      bankAccountId: bankId,
      counterparty: 'Udemy Course',
      description: 'React mastery course',
    });
  assert.equal(createRes.status, 201);
  manualTxId = createRes.body.transaction.id;
  assert.equal(createRes.body.transaction.categoryId, customCatId);

  const editRes = await request(app)
    .put(`/api/transactions/${manualTxId}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ amount: 899, description: 'Updated React course' });
  assert.equal(editRes.status, 200);
  assert.equal(editRes.body.transaction.amount, 899);

  const searchRes = await request(app)
    .get('/api/transactions?type=debit&search=Udemy')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.body.transactions.length, 1);

  const detailRes = await request(app)
    .get(`/api/transactions/${manualTxId}`)
    .set('Authorization', `Bearer ${token}`);
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.body.transaction.description, 'Updated React course');
});

test('Dashboard summary, reports, CSV & Excel exports work', async () => {
  const dashRes = await request(app)
    .get('/api/dashboard/summary')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.body.totalIncome, 15000);
  assert.equal(dashRes.body.totalExpenses, 1449);
  assert.equal(dashRes.body.monthlyChart.length, 6);

  const dailyRes = await request(app)
    .get('/api/reports/daily')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(dailyRes.status, 200);
  assert.ok(dailyRes.body.days.length >= 28);

  const monthlyRes = await request(app)
    .get('/api/reports/monthly')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(monthlyRes.status, 200);
  assert.equal(monthlyRes.body.months.length, 12);

  const catRepRes = await request(app)
    .get('/api/reports/categories')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(catRepRes.status, 200);
  assert.ok(catRepRes.body.categories.length >= 2);

  const csvRes = await request(app)
    .get('/api/reports/export/csv')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(csvRes.status, 200);
  assert.match(csvRes.headers['content-type'], /text\/csv/);
  assert.match(csvRes.text, /SWIGGY/);

  const xlsxRes = await request(app)
    .get('/api/reports/export/excel')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(xlsxRes.status, 200);
  assert.match(xlsxRes.headers['content-type'], /spreadsheetml/);

  const pdfRes = await request(app)
    .get('/api/reports/export/pdf')
    .set('Authorization', `Bearer ${token}`)
    .buffer(true)
    .parse((res, cb) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
  assert.equal(pdfRes.status, 200);
  assert.match(pdfRes.headers['content-type'], /application\/pdf/);
  assert.ok(pdfRes.body.toString('latin1').startsWith('%PDF-1.4'));

  const insightsRes = await request(app)
    .get('/api/reports/insights')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(insightsRes.status, 200);
  assert.ok(insightsRes.body.moneyLeaks);
  assert.ok(Array.isArray(insightsRes.body.unusualAlerts));
  assert.ok(insightsRes.body.wrapped);
  assert.ok(insightsRes.body.wrapped.persona);

  const versionRes = await request(app)
    .get('/api/events/version')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(versionRes.status, 200);
  assert.ok(typeof versionRes.body.version === 'string');
  assert.ok(versionRes.body.count >= 3);
});

test('Settings PIN lock, preferences, backup and restore work', async () => {
  const samplePhoto = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const profileRes = await request(app)
    .put('/api/settings/profile')
    .set('Authorization', `Bearer ${token}`)
    .send({ fullName: 'Aniruddha Updated', phone: '9876543210', profilePhoto: samplePhoto });
  assert.equal(profileRes.status, 200);
  assert.equal(profileRes.body.settings.fullName, 'Aniruddha Updated');
  assert.equal(profileRes.body.settings.profilePhoto, samplePhoto);

  const badPinRes = await request(app)
    .put('/api/settings/pin')
    .set('Authorization', `Bearer ${token}`)
    .send({ enabled: true, pin: '123456' });
  assert.equal(badPinRes.status, 400);

  const pinRes = await request(app)
    .put('/api/settings/pin')
    .set('Authorization', `Bearer ${token}`)
    .send({ enabled: true, pin: '2468' });
  assert.equal(pinRes.status, 200);
  assert.equal(pinRes.body.settings.pinEnabled, true);

  const verifyOk = await request(app)
    .post('/api/settings/pin/verify')
    .set('Authorization', `Bearer ${token}`)
    .send({ pin: '2468' });
  assert.equal(verifyOk.body.valid, true);

  const verifyFail = await request(app)
    .post('/api/settings/pin/verify')
    .set('Authorization', `Bearer ${token}`)
    .send({ pin: '0000' });
  assert.equal(verifyFail.body.valid, false);

  const backupRes = await request(app)
    .get('/api/settings/backup')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(backupRes.status, 200);
  assert.equal(backupRes.body.transactions.length, 3);

  // Delete manual transaction and restore from backup
  await request(app)
    .delete(`/api/transactions/${manualTxId}`)
    .set('Authorization', `Bearer ${token}`);

  const restoreRes = await request(app)
    .post('/api/settings/restore')
    .set('Authorization', `Bearer ${token}`)
    .send(backupRes.body);
  assert.equal(restoreRes.status, 200);
  assert.equal(restoreRes.body.restoredTransactions, 1);

  // Delete custom category
  const delCatRes = await request(app)
    .delete(`/api/categories/${customCatId}`)
    .set('Authorization', `Bearer ${token}`);
  assert.equal(delCatRes.status, 200);
});

test('Security hardening: SVG avatar blocked, autoLock & audit logs work, OTP reset succeeds, PIN brute force blocked', async () => {
  // 1. SVG data URI must be rejected on profilePhoto
  const svgRes = await request(app)
    .put('/api/settings/profile')
    .set('Authorization', `Bearer ${token}`)
    .send({
      fullName: 'Aniruddha Updated',
      phone: '9876543210',
      profilePhoto: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    });
  assert.equal(svgRes.status, 400);

  // 2. Update autoLockSeconds preference (default 60, allow 30/60/120/300/600/0)
  const autoLockRes = await request(app)
    .put('/api/settings/preferences')
    .set('Authorization', `Bearer ${token}`)
    .send({ autoLockSeconds: 60 });
  assert.equal(autoLockRes.status, 200);
  assert.equal(autoLockRes.body.settings.autoLockSeconds, 60);

  // 3. Forgot password 3-step OTP flow (request -> verify -> reset -> login)
  const otpReqRes = await request(app)
    .post('/api/auth/forgot-password/request')
    .send({ identifier: testEmail });
  assert.equal(otpReqRes.status, 200);
  assert.equal(otpReqRes.body.ok, true);
  assert.match(otpReqRes.body.demoOtp, /^\d{6}$/);

  const otpVerifyRes = await request(app)
    .post('/api/auth/forgot-password/verify')
    .send({ identifier: testEmail, otp: otpReqRes.body.demoOtp });
  assert.equal(otpVerifyRes.status, 200);
  assert.equal(otpVerifyRes.body.verified, true);
  assert.ok(otpVerifyRes.body.resetToken);

  const resetRes = await request(app)
    .post('/api/auth/forgot-password/reset')
    .send({
      resetToken: otpVerifyRes.body.resetToken,
      newPassword: 'NewPassword456',
      confirmPassword: 'NewPassword456',
    });
  assert.equal(resetRes.status, 200);
  assert.equal(resetRes.body.ok, true);

  // Old JWT issued before password reset must now be revoked (401)
  const revokedRes = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(revokedRes.status, 401);

  const newLoginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: testEmail, password: 'NewPassword456' });
  assert.equal(newLoginRes.status, 200);
  assert.ok(newLoginRes.body.token);
  token = newLoginRes.body.token;

  // Trigger 1 failed password login so failedAttempts records it
  const wrongLoginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: testEmail, password: 'WrongPassword000' });
  assert.equal(wrongLoginRes.status, 401);

  // 4. Security Activity endpoint lists loginActivity & failedAttempts
  const activityRes = await request(app)
    .get('/api/settings/security-activity')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(activityRes.status, 200);
  assert.ok(activityRes.body.loginActivity.length >= 2);
  assert.ok(activityRes.body.failedAttempts.length >= 2);
  assert.equal(activityRes.body.summary.autoLockSeconds, 60);

  // 5. Brute-force PIN lockout after 5 cumulative failed attempts returns HTTP 429
  // (1 failed attempt already occurred in the settings test above -> 3 more allowed before 5th blocks)
  for (let i = 0; i < 3; i++) {
    const attempt = await request(app)
      .post('/api/settings/pin/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ pin: '9999' });
    assert.equal(attempt.status, 200);
    assert.equal(attempt.body.valid, false);
  }
  const lockedOutAttempt = await request(app)
    .post('/api/settings/pin/verify')
    .set('Authorization', `Bearer ${token}`)
    .send({ pin: '9999' });
  assert.equal(lockedOutAttempt.status, 429);

  const blockedCheck = await request(app)
    .post('/api/settings/pin/verify')
    .set('Authorization', `Bearer ${token}`)
    .send({ pin: '2468' });
  assert.equal(blockedCheck.status, 429);
});

test('Merges same-bank multi-channel duplicate credit notifications and keeps richer counterparty', async () => {
  const t1 = new Date().toISOString();
  const t2 = new Date(Date.now() + 10000).toISOString();

  const firstRes = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Kotak Mahindra Bank',
      body: 'Your Kotak Mahindra Bank A/C XXXX6272 is credited with Rs.27,185.00.',
      packageName: 'com.msf.kbank.mobile',
      receivedAt: t1,
    });
  assert.equal(firstRes.status, 201);
  assert.equal(firstRes.body.processed, true);
  assert.equal(firstRes.body.transaction.amount, 27185);
  const createdId = firstRes.body.transaction.id;

  const secondRes = await request(app)
    .post('/api/notifications/ingest')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'VM-KOTAKB',
      body: 'Rs.27,185.00 credited to your Kotak Mahindra Bank A/C XXXX6272 from FACTEYES SOFTWARE SOLUTIONS PVT LTD.',
      packageName: 'com.google.android.apps.messaging',
      receivedAt: t2,
    });
  assert.equal(secondRes.status, 200);
  assert.equal(secondRes.body.processed, false);
  assert.equal(secondRes.body.status, 'duplicate');
  assert.equal(secondRes.body.transaction.id, createdId);
  assert.match(secondRes.body.transaction.counterparty, /FACTEYES SOFTWARE SOLUTIONS PVT LTD/i);
});
