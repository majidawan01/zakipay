import { createContext, useContext } from 'react';

export const ToastContext = createContext(null);

export const TOAST_DURATION = { success: 4000, error: 7000 };

const noop = { success: () => {}, error: () => {}, dismiss: () => {} };

// Works without a provider too (returns no-ops), so single components can be tested alone.
export function useToast() {
  return useContext(ToastContext) ?? noop;
}
