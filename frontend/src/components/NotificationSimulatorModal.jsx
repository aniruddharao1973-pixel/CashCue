import React, { useState } from 'react';
import { BellRing, Sparkles, X } from 'lucide-react';
import { notificationApi } from '../api/client';
import { useToast } from '../context/ToastContext';

const SAMPLE_NOTIFICATIONS = [
  {
    label: 'Kotak Debit (UPI)',
    title: 'Kotak Bank - ₹450 sent to SWIGGY',
    packageName: 'com.msf.kbank.mobile',
    body: 'Amount debited from XX6272. Check out details.',
  },
  {
    label: 'GPay Credit (Paid You)',
    title: 'GPay - VAIBHAV VINOD paid you ₹2,500.00',
    packageName: 'com.google.android.apps.nbu.paisa.user',
    body: 'Tap to view.',
  },
  {
    label: 'SBI Credit (Salary)',
    title: 'SBI Alert',
    packageName: 'com.android.mms',
    body: 'Dear Customer, Your A/c X5678 is credited by INR 35,000.00 from ACME CORP Ref No UTR9988112233',
  },
  {
    label: 'OTP Alert (Ignored)',
    title: 'HDFC Bank',
    packageName: 'com.android.mms',
    body: '654321 is your OTP for transaction of Rs.1999 on HDFC Card XX9012. Do not share.',
  },
];

export default function NotificationSimulatorModal({ open, onClose, onIngested }) {
  const toast = useToast();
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
      if (res.processed) {
        toast.success(`Recorded ${res.transaction.type} of ₹${res.transaction.amount}`);
        if (onIngested) onIngested(res);
      } else {
        toast.info(`Notification ${res.status}: ${res.reason}`);
      }
    } catch (err) {
      const reason = err.response?.data?.error || 'Failed to process notification';
      setResult({ processed: false, status: 'error', reason });
      toast.error(reason);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="kpi-icon-box" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <BellRing size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0 }}>Simulate Bank Notification</h3>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Test automatic debit/credit extraction &amp; noise filtering
              </div>
            </div>
          </div>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 14 }}>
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
              <Sparkles size={13} />
              <span>{s.label}</span>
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
            <input className="input mono" value={packageName} onChange={(e) => setPackageName(e.target.value)} />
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
                <div style={{ marginTop: 6, fontSize: '0.84rem' }}>
                  Detected <strong>{result.transaction.type.toUpperCase()}</strong> of ₹{result.transaction.amount} •{' '}
                  {result.transaction.bankName} ({result.transaction.accountNumberMasked || 'N/A'}) • Category:{' '}
                  <strong>{result.transaction.categoryName}</strong>
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose}>
              Close
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Processing...' : 'Run Parser & Sync'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
