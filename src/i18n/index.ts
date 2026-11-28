import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from './en.json';
import ar from './ar.json';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      ar: { translation: ar },
    },
    fallbackLng: 'en',
    supportedLngs: ['en', 'ar'],
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'lang',
    },
    interpolation: { escapeValue: false },
  });

// Sync dir + lang attribute with the selected language
function applyDocumentLanguage(lng: string) {
  const isArabic = lng === 'ar';
  document.documentElement.dir = isArabic ? 'rtl' : 'ltr';
  document.documentElement.lang = lng;
}

i18n.on('languageChanged', applyDocumentLanguage);
// init() above runs synchronously (resources are bundled), so the initial
// languageChanged fired before this listener existed — apply it now.
applyDocumentLanguage(i18n.resolvedLanguage ?? i18n.language);

export default i18n;
