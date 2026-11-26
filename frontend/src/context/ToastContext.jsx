import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

let toastSeq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message, type = 'info') => {
      const id = ++toastSeq;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => removeToast(id), 3500);
    },
    [removeToast]
  );

  const api = {
    success: (msg) => pushToast(msg, 'success'),
    error: (msg) => pushToast(msg, 'error'),
    info: (msg) => pushToast(msg, 'info'),
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-viewport" aria-live="polite">
        {toasts.map((t) => {
          const isSuccess = t.type === 'success';
          const isError = t.type === 'error';
          const accent = isSuccess ? 'var(--credit)' : isError ? 'var(--debit)' : 'var(--primary)';
          const Icon = isSuccess ? CheckCircle2 : isError ? AlertCircle : Info;

          return (
            <div key={t.id} className="toast-item">
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  background: isSuccess
                    ? 'var(--credit-soft)'
                    : isError
                      ? 'var(--debit-soft)'
                      : 'var(--primary-soft)',
                  color: accent,
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <Icon size={17} />
              </div>
              <div style={{ flex: 1, fontSize: '0.88rem', fontWeight: 600 }}>{t.message}</div>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 4,
                  display: 'grid',
                  placeItems: 'center',
                }}
                aria-label="Dismiss notification"
              >
                <X size={15} />
              </button>
              <div className="toast-progress" style={{ background: accent }} />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
