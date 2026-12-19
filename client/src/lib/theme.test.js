import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const KEY = 'zakipay-theme';

function mockSystem(dark) {
  window.matchMedia = vi.fn((q) => ({
    matches: dark && q.includes('prefers-color-scheme: dark'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

// Fresh module each time: the theme module keeps a small in-memory fallback.
async function load() {
  vi.resetModules();
  return import('./theme');
}

describe('theme', () => {
  const original = window.matchMedia;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  afterEach(() => {
    window.matchMedia = original;
    vi.restoreAllMocks();
  });

  it('first visit follows the system preference (dark)', async () => {
    mockSystem(true);
    const t = await load();
    t.initTheme();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(t.currentTheme()).toBe('dark');
  });

  it('first visit follows the system preference (light)', async () => {
    mockSystem(false);
    const t = await load();
    t.initTheme();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('a saved choice wins over the system preference', async () => {
    mockSystem(true);
    localStorage.setItem(KEY, 'light');
    const t = await load();
    t.initTheme();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('setTheme saves the choice and applies it at once', async () => {
    mockSystem(false);
    const t = await load();
    t.initTheme();
    t.setTheme('dark');
    expect(localStorage.getItem(KEY)).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('ignores a broken saved value', async () => {
    mockSystem(false);
    localStorage.setItem(KEY, 'purple');
    const t = await load();
    expect(t.currentTheme()).toBe('light');
  });

  it('still switches when localStorage cannot be used (private mode)', async () => {
    mockSystem(false);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    const t = await load();
    expect(() => t.initTheme()).not.toThrow();
    expect(() => t.setTheme('dark')).not.toThrow();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});
