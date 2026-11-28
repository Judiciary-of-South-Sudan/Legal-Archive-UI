import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Simulates a page reload with a language already saved in localStorage.
async function loadI18nWithSavedLang(lang: string) {
  const documentElement = { dir: '', lang: '' };
  const store: Record<string, string> = { lang };
  vi.stubGlobal('document', { documentElement, cookie: '' });
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => { store[k] = v; },
    removeItem: (k: string) => { delete store[k]; },
  });
  vi.stubGlobal('window', { localStorage: globalThis.localStorage, document: globalThis.document });
  const { default: i18n } = await import('./index');
  return { i18n, documentElement };
}

describe('i18n document direction', () => {
  beforeEach(() => vi.resetModules());
  // i18next is a singleton that survives resetModules; drop listeners from earlier loads.
  afterEach(async () => {
    const { default: i18n } = await import('i18next');
    i18n.off('languageChanged');
    vi.unstubAllGlobals();
  });

  it('applies rtl on load when Arabic is the saved language', async () => {
    const { i18n, documentElement } = await loadI18nWithSavedLang('ar');
    expect(i18n.language).toBe('ar');
    expect(documentElement.dir).toBe('rtl');
    expect(documentElement.lang).toBe('ar');
  });

  it('applies ltr on load when English is the saved language', async () => {
    const { documentElement } = await loadI18nWithSavedLang('en');
    expect(documentElement.dir).toBe('ltr');
    expect(documentElement.lang).toBe('en');
  });

  it('switches direction when the language changes later', async () => {
    const { i18n, documentElement } = await loadI18nWithSavedLang('en');
    await i18n.changeLanguage('ar');
    expect(documentElement.dir).toBe('rtl');
  });
});
