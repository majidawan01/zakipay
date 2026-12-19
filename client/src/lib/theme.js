import { useSyncExternalStore } from 'react';

// Light / dark theme for the logged-in app. The choice is kept in localStorage (when the browser
// allows it); until the user picks one, the system preference (prefers-color-scheme) decides and is
// followed live. The theme is written to <html data-theme="light|dark">.

export const THEME_KEY = 'zakipay-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';
const listeners = new Set();
// Used only when localStorage cannot be written.
let memoryTheme = null;

function readStored() {
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function systemTheme() {
  try {
    return window.matchMedia && window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}


function apply(theme) {
  if (typeof document !== 'undefined') document.documentElement.setAttribute('data-theme', theme);
}

function notify() {
  apply(currentTheme());
  listeners.forEach((l) => l());
}

export function setTheme(theme) {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private mode or storage blocked: the theme still changes for this visit.
    memoryTheme = theme;
  }
  notify();
}

export function currentTheme() {
  if (typeof window === 'undefined') return 'light';
  return readStored() ?? memoryTheme ?? systemTheme();
}

// Call once before the first render (main.jsx), so the page never flashes the wrong theme.
export function initTheme() {
  apply(currentTheme());
  try {
    window.matchMedia?.(DARK_QUERY).addEventListener?.('change', () => {
      if (!readStored() && !memoryTheme) notify();
    });
  } catch {
    // old browsers: no live follow
  }
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => 'light');
  return { theme, setTheme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') };
}
