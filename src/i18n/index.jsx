import { createContext, useContext, useEffect, useState } from 'react';
import fr from './fr.js';
import en from './en.js';
import es from './es.js';
import pt from './pt.js';
import zh from './zh.js';
import hi from './hi.js';
import ar from './ar.js';

const translations = { fr, en, es, pt, zh, hi, ar };
const SUPPORTED = Object.keys(translations);
const STORAGE_KEY = 'piou-language';
const I18nContext = createContext(null);

// Language options for the header selector. Each label is written in its own language.
export const LANGUAGES = [
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
  { code: 'zh', label: '简体中文' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'ar', label: 'العربية' },
];

// Saved preference first; otherwise the browser language, falling back to French.
function initialLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (SUPPORTED.includes(saved)) return saved;
  } catch {
    // localStorage can be blocked by the browser.
  }
  if (typeof navigator !== 'undefined') {
    const code = navigator.language.toLowerCase().split('-')[0];
    if (SUPPORTED.includes(code)) return code;
  }
  return 'fr';
}

export function I18nProvider({ children }) {
  const [language, setLanguage] = useState(initialLanguage);
  const t = translations[language];

  function changeLanguage(next) {
    if (!SUPPORTED.includes(next)) return;
    setLanguage(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The choice stays active even without storage.
    }
  }

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.title = t.pageTitle;
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.pageDescription);
  }, [language, t]);

  return (
    <I18nContext.Provider value={{ language, changeLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('I18nProvider is missing');
  return context;
}

// Known technical details are translated while keeping the original code.
export function translateEngineError(detail, t) {
  const match = String(detail).match(/^([A-Z_]+)(.*)$/);
  if (!match || !t.engineErrors[match[1]]) return detail;
  return t.engineErrors[match[1]] + match[2];
}
