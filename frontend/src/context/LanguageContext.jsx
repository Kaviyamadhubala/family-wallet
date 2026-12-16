import React, { createContext, useContext, useState, useEffect } from 'react';
import ta from '../locales/ta.json';
import en from '../locales/en.json';

const LanguageContext = createContext();

const translations = { ta, en };

export function LanguageProvider({ children }) {
  // Default language is Tamil ('ta') as per user requirement
  const [lang, setLang] = useState(() => {
    return localStorage.getItem('ffm_lang') || 'ta';
  });

  useEffect(() => {
    localStorage.setItem('ffm_lang', lang);
  }, [lang]);

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'ta' ? 'en' : 'ta'));
  };

  const t = (path) => {
    const keys = path.split('.');
    let current = translations[lang];
    for (const key of keys) {
      if (current && current[key] !== undefined) {
        current = current[key];
      } else {
        // Fallback to English
        let fallback = translations.en;
        for (const fbKey of keys) {
          if (fallback && fallback[fbKey] !== undefined) {
            fallback = fallback[fbKey];
          } else {
            return path;
          }
        }
        return fallback;
      }
    }
    return current;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
