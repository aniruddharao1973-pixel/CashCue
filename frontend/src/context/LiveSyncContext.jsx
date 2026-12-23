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

    let disposed = false;
    let es = null;
    let reconnectTimer = null;
    let reconnectAttempts = 0;

    const checkVersion = (silentInitial = false) => {
      eventApi
        .version()
        .then((v) => {
          if (disposed) return;
          setConnected(true);
          if (silentInitial || versionRef.current === null) {
            versionRef.current = v.version;
            if (silentInitial && v.latestTransaction?.id) {
              lastToastedTxIdRef.current = v.latestTransaction.id;
            }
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
    };

    const scheduleReconnect = () => {
      if (disposed || reconnectTimer) return;
      const delayMs = Math.min(30000, 2000 * Math.pow(2, Math.min(reconnectAttempts, 4)));
      reconnectAttempts += 1;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connectStream();
      }, delayMs);
    };

    const connectStream = () => {
      if (disposed) return;
      const latestToken = localStorage.getItem('cashcue_token');
      if (!latestToken) return;

      if (es) {
        try {
          es.close();
        } catch {
          // ignore
        }
        es = null;
      }

      try {
        es = new EventSource(eventApi.streamUrl(latestToken));
        es.addEventListener('connected', () => {
          if (disposed) return;
          reconnectAttempts = 0;
          setConnected(true);
          checkVersion(false);
        });
        es.addEventListener('cashcue', (msg) => {
          if (disposed) return;
          setConnected(true);
          reconnectAttempts = 0;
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
          if (disposed) return;
          setConnected(false);
          if (es) {
            try {
              es.close();
            } catch {
              // ignore
            }
            es = null;
          }
          scheduleReconnect();
        };
      } catch {
        setConnected(false);
        scheduleReconnect();
      }
    };

    // Seed initial version silently so first poll doesn't fire a false toast
    checkVersion(true);
    connectStream();

    // Immediately resync & restore SSE when returning to the tab or regaining network
    const handleWakeup = () => {
      if (disposed) return;
      if (document.visibilityState === 'hidden') return;
      checkVersion(false);
      if (!es || es.readyState === EventSource.CLOSED) {
        reconnectAttempts = 0;
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        connectStream();
      }
    };
    document.addEventListener('visibilitychange', handleWakeup);
    window.addEventListener('online', handleWakeup);

    // Resilient fallback check every 5s when tab is visible
    const interval = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastEventAtRef.current < 4000) return;
      checkVersion(false);
    }, 5000);

    return () => {
      disposed = true;
      clearInterval(interval);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      document.removeEventListener('visibilitychange', handleWakeup);
      window.removeEventListener('online', handleWakeup);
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
