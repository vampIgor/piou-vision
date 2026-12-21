import { createContext, useContext, useEffect, useState } from 'react';
import fr from './fr.js';
import en from './en.js';

const translations = { fr, en };
const STORAGE_KEY = 'piou-language';
const I18nContext = createContext(null);

// La préférence enregistrée est prioritaire ; sinon, la langue du navigateur.
function initialLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'fr' || saved === 'en') return saved;
  } catch {
    // Le navigateur peut bloquer localStorage.
  }
  return typeof navigator !== 'undefined' &&
    navigator.language.toLowerCase().startsWith('en') ? 'en' : 'fr';
}

export function I18nProvider({ children }) {
  const [language, setLanguage] = useState(initialLanguage);
  const t = translations[language];

  function changeLanguage(next) {
    if (next !== 'fr' && next !== 'en') return;
    setLanguage(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Le choix reste actif même sans stockage.
    }
  }

  useEffect(() => {
    document.documentElement.lang = language;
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

// Les détails techniques connus sont traduits sans perdre le code d’origine.
export function translateEngineError(detail, t) {
  const match = String(detail).match(/^([A-Z_]+)(.*)$/);
  if (!match || !t.engineErrors[match[1]]) return detail;
  return t.engineErrors[match[1]] + match[2];
}
