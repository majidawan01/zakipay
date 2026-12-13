import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon';
import ps from '../i18n/ps';
import { ToastContext, TOAST_DURATION } from './useToast';
import './Toast.css';

// Small messages in the top-left corner (RTL: away from the sidebar). They close by themselves,
// can be closed with the x button, and never print.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const show = useCallback((type, message) => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-3), { id, type, message }]);
    timers.current.set(id, setTimeout(() => dismiss(id), TOAST_DURATION[type] ?? 4000));
    return id;
  }, [dismiss]);

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => clearTimeout(t));
  }, []);

  const api = useMemo(() => ({
    success: (message) => show('success', message),
    error: (message) => show('error', message),
    dismiss,
  }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-region no-print" dir="rtl" lang="ps" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast toast-${t.type}`}
            role={t.type === 'error' ? 'alert' : 'status'}
            data-testid={`toast-${t.type}`}
          >
            <Icon name={t.type === 'error' ? 'alert' : 'check'} size={18} className="toast-icon" />
            <span className="toast-message">{t.message}</span>
            <button type="button" className="toast-close" onClick={() => dismiss(t.id)} aria-label={ps.common.close}>
              <Icon name="close" size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
