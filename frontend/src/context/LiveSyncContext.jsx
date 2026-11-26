import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { eventApi } from '../api/client';
import { formatCurrency } from '../utils/format';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const LiveSyncContext = createContext({
  syncTick: 0,
  lastTxId: null,
  connected: false,
});

export function LiveSyncProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const [syncTick, setSyncTick] = useState(0);
  const [lastTxId, setLastTxId] = useState(null);
  const [connected, setConnected] = useState(false);

  const versionRef = useRef(null);
  const lastEventAtRef = useRef(0);
  const lastToastedTxIdRef = useRef(null);

  useEffect(() => {
    if (!user) {
      setConnected(false);
      versionRef.current = null;
      return undefined;
    }

    const token = localStorage.getItem('cashcue_token');
    if (!token) return undefined;

    const notifyArrival = (tx) => {
      if (!tx) return;
      if (tx.id) {
        setLastTxId(tx.id);
        if (lastToastedTxIdRef.current === tx.id) return;
        lastToastedTxIdRef.current = tx.id;
      }
      const isCredit = tx.type === 'credit';
      const party = tx.counterparty || tx.bankName || 'Bank';
      const amt = formatCurrency(tx.amount || 0, user?.currency || 'INR');
      if (isCredit) {
        toast.success(`Live Sync: +${amt} received from ${party}`);
      } else {
        toast.info(`Live Sync: -${amt} paid to ${party}`);
      }
    };

    let es = null;
    try {
      es = new EventSource(eventApi.streamUrl(token));
      es.addEventListener('connected', () => {
        setConnected(true);
      });
      es.addEventListener('cashcue', (msg) => {
        setConnected(true);
        lastEventAtRef.current = Date.now();
        try {
          const payload = JSON.parse(msg.data);
          setSyncTick((n) => n + 1);
          if (payload.kind === 'transaction_created' && payload.transaction) {
            notifyArrival(payload.transaction);
          }
        } catch {
          setSyncTick((n) => n + 1);
        }
      });
      es.onerror = () => {
        setConnected(false);
      };
    } catch {
      setConnected(false);
    }

    // Seed initial version silently so first poll doesn't fire a false toast
    eventApi
      .version()
      .then((v) => {
        versionRef.current = v.version;
        if (v.latestTransaction?.id) {
          lastToastedTxIdRef.current = v.latestTransaction.id;
        }
      })
      .catch(() => {});

    // Resilient fallback check every 5s when tab is visible
    const interval = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastEventAtRef.current < 4000) return;

      eventApi
        .version()
        .then((v) => {
          if (versionRef.current === null) {
            versionRef.current = v.version;
            return;
          }
          if (v.version !== versionRef.current) {
            const prevCount = parseInt(String(versionRef.current).split(':')[0] || '0', 10);
            const nextCount = Number(v.count || 0);
            versionRef.current = v.version;
            setSyncTick((n) => n + 1);
            if (nextCount > prevCount && v.latestTransaction) {
              notifyArrival(v.latestTransaction);
            }
          }
        })
        .catch(() => {});
    }, 5000);

    return () => {
      clearInterval(interval);
      if (es) es.close();
    };
  }, [user, toast]);

  return (
    <LiveSyncContext.Provider value={{ syncTick, lastTxId, connected }}>
      {children}
    </LiveSyncContext.Provider>
  );
}

export function useLiveSync() {
  return useContext(LiveSyncContext);
}
