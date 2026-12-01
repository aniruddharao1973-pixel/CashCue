const test = require('node:test');
const assert = require('node:assert/strict');
const { parseBankNotification } = require('../src/services/notificationParser');

test('parses HDFC Bank UPI debit SMS accurately', () => {
  const res = parseBankNotification({
    title: 'HDFC Bank',
    body: 'Amt Sent Rs.450.00 From HDFC Bank A/C *1234 To SWIGGY on 26-11-26 Ref 432198765432',
    packageName: 'com.google.android.apps.messaging',
  });
  assert.equal(res.isValidTransaction, true);
  assert.equal(res.data.type, 'debit');
  assert.equal(res.data.amount, 450);
  assert.equal(res.data.bankName, 'HDFC Bank');
  assert.equal(res.data.accountNumberMasked, 'XXXX1234');
  assert.equal(res.data.upiReference, '432198765432');
  assert.match(res.data.counterparty, /SWIGGY/i);
});

test('parses SBI NEFT credit notification accurately', () => {
  const res = parseBankNotification({
    title: 'SBI Alert',
    body: 'Dear Customer, Your A/c X5678 is credited by INR 25,000.50 on 26-11-2026 from ACME SOLUTIONS Ref No UTR9988776655',
    packageName: 'com.android.mms',
  });
  assert.equal(res.isValidTransaction, true);
  assert.equal(res.data.type, 'credit');
  assert.equal(res.data.amount, 25000.5);
  assert.equal(res.data.bankName, 'State Bank of India');
  assert.equal(res.data.accountNumberMasked, 'XXXX5678');
  assert.equal(res.data.upiReference, 'UTR9988776655');
  assert.match(res.data.counterparty, /ACME SOLUTIONS/i);
});

test('parses ICICI Bank card spend notification', () => {
  const res = parseBankNotification({
    title: 'ICICI Bank',
    body: 'ICICI Bank Card XX9012 spent ₹1,299.00 at AMAZON INDIA on 26-11-2026. Avl Limit: Rs.45000',
  });
  assert.equal(res.isValidTransaction, true);
  assert.equal(res.data.type, 'debit');
  assert.equal(res.data.amount, 1299);
  assert.equal(res.data.bankName, 'ICICI Bank');
  assert.equal(res.data.accountNumberMasked, 'XXXX9012');
  assert.match(res.data.counterparty, /AMAZON INDIA/i);
});

test('parses Axis Bank debit with credited-to phrasing as debit', () => {
  const res = parseBankNotification({
    title: 'Axis Bank',
    body: 'Your Axis Bank A/c XX3344 is debited by Rs.890.00 on 26-11-26 and credited to ZOMATO via UPI Ref 556677889900',
  });
  assert.equal(res.isValidTransaction, true);
  assert.equal(res.data.type, 'debit');
  assert.equal(res.data.amount, 890);
  assert.equal(res.data.bankName, 'Axis Bank');
  assert.equal(res.data.accountNumberMasked, 'XXXX3344');
  assert.equal(res.data.upiReference, '556677889900');
});

test('parses Kotak Mahindra Bank IMPS credit', () => {
  const res = parseBankNotification({
    title: 'Kotak Bank',
    body: 'Rs. 4,500.00 credited to Kotak Bank A/c XX7788 from rahul@okicici via IMPS Ref 123456789012',
  });
  assert.equal(res.isValidTransaction, true);
  assert.equal(res.data.type, 'credit');
  assert.equal(res.data.amount, 4500);
  assert.equal(res.data.bankName, 'Kotak Mahindra Bank');
  assert.equal(res.data.accountNumberMasked, 'XXXX7788');
  assert.equal(res.data.counterparty, 'rahul@okicici');
});

test('detects payment app from package name (Google Pay & PhonePe)', () => {
  const gpay = parseBankNotification({
    title: 'Google Pay',
    body: 'Paid ₹210.00 to BigBasket from HDFC Bank A/c XX1122 Ref 445566778899',
    packageName: 'com.google.android.apps.nbu.paisa.user',
  });
  assert.equal(gpay.isValidTransaction, true);
  assert.equal(gpay.data.paymentApp, 'Google Pay');

  const phonepe = parseBankNotification({
    title: 'PhonePe',
    body: 'Received ₹750.00 from Ananya via ICICI Bank A/c XX4455 Ref 998877665544',
    packageName: 'com.phonepe.app',
  });
  assert.equal(phonepe.isValidTransaction, true);
  assert.equal(phonepe.data.type, 'credit');
  assert.equal(phonepe.data.paymentApp, 'PhonePe');
});

test('ignores OTP notification', () => {
  const res = parseBankNotification({
    title: 'HDFC Bank',
    body: '123456 is your OTP for transaction of Rs.1500 on HDFC Bank Card XX1234. Do not share.',
  });
  assert.equal(res.isValidTransaction, false);
  assert.match(res.reason, /OTP/i);
});

test('ignores promotional and cashback offer notification', () => {
  const res = parseBankNotification({
    title: 'ICICI Bank Offers',
    body: 'Exclusive Deal! Spend Rs.5000 and get flat 10% off and cashback up to Rs.500. Apply now!',
  });
  assert.equal(res.isValidTransaction, false);
  assert.match(res.reason, /Promotional/i);
});

test('ignores failed or declined transaction notification', () => {
  const res = parseBankNotification({
    title: 'SBI Alert',
    body: 'Your UPI transaction of Rs.900.00 from SBI A/c XX5678 has failed due to insufficient balance.',
  });
  assert.equal(res.isValidTransaction, false);
  assert.match(res.reason, /Failed/i);
});

test('ignores UPI collect / payment request notification', () => {
  const res = parseBankNotification({
    title: 'PhonePe',
    body: 'Rahul Sharma has requested Rs.1200.00 on UPI. Approve request to pay.',
  });
  assert.equal(res.isValidTransaction, false);
  assert.match(res.reason, /collect|request/i);
});

test('ignores upcoming bill reminder notification', () => {
  const res = parseBankNotification({
    title: 'Axis Bank',
    body: 'Reminder: Your credit card bill of Rs.8,450.00 is generated and due on 05-12-2026.',
  });
  assert.equal(res.isValidTransaction, false);
  assert.match(res.reason, /reminder/i);
});

test('ignores balance-only notification without debit/credit', () => {
  const res = parseBankNotification({
    title: 'HDFC Bank',
    body: 'Available balance in your HDFC Bank A/c XX1234 is Rs.19,500.00 as of today.',
  });
  assert.equal(res.isValidTransaction, false);
});

test('ignores empty notification', () => {
  const res = parseBankNotification({ title: '  ', body: '' });
  assert.equal(res.isValidTransaction, false);
});

test('parses UPI slash format counterparty and reference', () => {
  const res = parseBankNotification({
    title: 'Federal Bank',
    body: 'Federal Bank A/c XX6789 debited Rs.320.00 via UPI/DR/432112345678/APOLLO PHARMACY',
  });
  assert.equal(res.isValidTransaction, true);
  assert.equal(res.data.type, 'debit');
  assert.equal(res.data.amount, 320);
  assert.equal(res.data.bankName, 'Federal Bank');
  assert.equal(res.data.upiReference, '432112345678');
  assert.match(res.data.counterparty, /APOLLO/i);
});

test('parses Kotak Bank notification with app label prefix and masked account', () => {
  const res = parseBankNotification({
    title: 'Kotak Bank - ₹2,000 received from G SAVITHA KUM',
    body: 'Amount credited to XX6272. Check out details.',
    packageName: 'com.msf.kbank.mobile',
  });
  assert.equal(res.isValidTransaction, true);
  assert.equal(res.data.type, 'credit');
  assert.equal(res.data.amount, 2000);
  assert.equal(res.data.bankName, 'Kotak Mahindra Bank');
  assert.equal(res.data.accountNumberMasked, 'XXXX6272');
  assert.equal(res.data.counterparty, 'G SAVITHA KUM');
});

test('parses GPay "paid you" notification as credit instead of debit', () => {
  const res = parseBankNotification({
    title: 'GPay - G SAVITHA KUMARI paid you ₹2,000.00',
    body: 'Tap to view.',
    packageName: 'com.google.android.apps.nbu.paisa.user',
  });
  assert.equal(res.isValidTransaction, true);
  assert.equal(res.data.type, 'credit');
  assert.equal(res.data.amount, 2000);
  assert.equal(res.data.paymentApp, 'Google Pay');
  assert.equal(res.data.counterparty, 'G SAVITHA KUMARI');
});

test('parses PhonePe/Paytm "Payment of" and "transferred to" debits', () => {
  const phonepe = parseBankNotification({
    title: 'PhonePe',
    body: 'Payment of ₹500 to SWIGGY successful',
    packageName: 'com.phonepe.app',
  });
  assert.equal(phonepe.isValidTransaction, true);
  assert.equal(phonepe.data.type, 'debit');
  assert.equal(phonepe.data.amount, 500);
  assert.equal(phonepe.data.paymentApp, 'PhonePe');

  const transfer = parseBankNotification({
    title: 'Paytm',
    body: '₹1,200 transferred to Rahul Sharma via UPI',
    packageName: 'net.one97.paytm',
  });
  assert.equal(transfer.isValidTransaction, true);
  assert.equal(transfer.data.type, 'debit');
  assert.equal(transfer.data.amount, 1200);
  assert.equal(transfer.data.paymentApp, 'Paytm');
});

test('parses real completed payment even with scratch card / reward points footer', () => {
  const gpay = parseBankNotification({
    title: 'Google Pay',
    body: 'Paid ₹250 to Swiggy. You won a scratch card!',
    packageName: 'com.google.android.apps.nbu.paisa.user',
  });
  assert.equal(gpay.isValidTransaction, true);
  assert.equal(gpay.data.type, 'debit');
  assert.equal(gpay.data.amount, 250);

  const purePromo = parseBankNotification({
    title: 'Google Pay',
    body: 'Congratulations! You won a scratch card worth Rs.50',
    packageName: 'com.google.android.apps.nbu.paisa.user',
  });
  assert.equal(purePromo.isValidTransaction, false);
  assert.match(purePromo.reason, /Promotional/i);
});
