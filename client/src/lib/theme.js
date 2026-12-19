import { useSyncExternalStore } from 'react';

// Light / dark theme for the logged-in app. A first visit starts in Dark; the sun/moon toggle saves
// the choice in localStorage (when the browser allows it) and the saved choice wins from then on.
// The theme is written to <html data-theme="light|dark">.

export const THEME_KEY = 'zakipay-theme';
export const DEFAULT_THEME = 'dark';
const listeners = new Set();
// Used only when localStorage cannot be written (private mode etc.).
let memoryTheme = null;

function readStored() {
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function apply(theme) {
  if (typeof document !== 'undefined') document.documentElement.setAttribute('data-theme', theme);
}

export function currentTheme() {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  return readStored() ?? memoryTheme ?? DEFAULT_THEME;
}

function notify() {
  apply(currentTheme());
  listeners.forEach((l) => l());
}

export function setTheme(theme) {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage blocked: the theme still changes for this visit.
    memoryTheme = theme;
  }
  notify();
}

// Call once before the first render (main.jsx), so the page never flashes the wrong theme.
export function initTheme() {
  apply(currentTheme());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => DEFAULT_THEME);
  return { theme, setTheme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') };
}
