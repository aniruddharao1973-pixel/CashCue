import React, { useState } from 'react';
import { Bell, X } from 'lucide-react';
import { notificationApi } from '../api/client';

const SAMPLE_NOTIFICATIONS = [
  {
    label: 'HDFC Debit (Swiggy)',
    title: 'HDFC Bank',
    packageName: 'com.google.android.apps.nbu.paisa.user',
    body: 'Amt Sent Rs.480.00 From HDFC Bank A/C *1234 To SWIGGY on 26-11-26 Ref 432198765411',
  },
  {
    label: 'SBI Credit (Salary/NEFT)',
    title: 'SBI Alert',
    packageName: 'com.android.mms',
    body: 'Dear Customer, Your A/c X5678 is credited by INR 35,000.00 from ACME CORP Ref No UTR9988112233',
  },
  {
    label: 'OTP Alert (Should Ignore)',
    title: 'ICICI Bank',
    packageName: 'com.android.mms',
    body: '654321 is your OTP for transaction of Rs.1999 on ICICI Card XX9012. Do not share.',
  },
];

export default function NotificationSimulatorModal({ open, onClose, onIngested }) {
  const [title, setTitle] = useState(SAMPLE_NOTIFICATIONS[0].title);
  const [packageName, setPackageName] = useState(SAMPLE_NOTIFICATIONS[0].packageName);
  const [body, setBody] = useState(SAMPLE_NOTIFICATIONS[0].body);
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    try {
      const res = await notificationApi.ingest({ title, body, packageName });
      setResult(res);
      if (res.processed && onIngested) {
        onIngested(res);
      }
    } catch (err) {
      setResult({
        processed: false,
        status: 'error',
        reason: err.response?.data?.error || 'Failed to process notification',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bell size={18} />
            <h3 style={{ margin: 0 }}>Simulate Bank Notification</h3>
          </div>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <p style={{ marginTop: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Test CashCue&apos;s automatic debit/credit parser and non-transaction ignore filter.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {SAMPLE_NOTIFICATIONS.map((s) => (
            <button
              key={s.label}
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setTitle(s.title);
                setPackageName(s.packageName);
                setBody(s.body);
                setResult(null);
              }}
            >
              {s.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Notification Title / Sender</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="field">
            <label>App Package Name</label>
            <input className="input" value={packageName} onChange={(e) => setPackageName(e.target.value)} />
          </div>
          <div className="field">
            <label>Notification Text</label>
            <textarea className="textarea" rows={3} value={body} onChange={(e) => setBody(e.target.value)} required />
          </div>

          {result && (
            <div className={`alert ${result.processed ? 'alert-success' : 'alert-error'}`}>
              <strong>Status: {result.status}</strong>
              {result.reason ? ` — ${result.reason}` : ''}
              {result.transaction && (
                <div style={{ marginTop: 6, fontSize: '0.85rem' }}>
                  Detected {result.transaction.type.toUpperCase()} of ₹{result.transaction.amount} |{' '}
                  {result.transaction.bankName} ({result.transaction.accountNumberMasked || 'N/A'}) | Category:{' '}
                  {result.transaction.categoryName}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose}>
              Close
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Processing...' : 'Send to Parser'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
