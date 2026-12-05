import React, { createContext, useContext, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { SupportedLanguage } from '../types';
import { api } from '../services/api';

interface LanguageContextType {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => Promise<void>;
  t: (key: string, defaultValueOrOptions?: any) => string;
  formatDate: (date: Date | string | number, options?: Intl.DateTimeFormatOptions) => string;
  formatNumber: (num: number, options?: Intl.NumberFormatOptions) => string;
  formatCurrency: (amount: number) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const LOCALE_MAP: Record<SupportedLanguage, string> = {
  en: 'en-IN',
  kn: 'kn-IN',
  hi: 'hi-IN',
};

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { i18n } = useTranslation();
  const [language, setLanguageState] = useState<SupportedLanguage>(
    (localStorage.getItem('annasetu_language') as SupportedLanguage) || 'en'
  );

  const translate = (key: string, defaultValueOrOptions?: any): string => {
    if (typeof defaultValueOrOptions === 'string') {
      return i18n.t(key, { defaultValue: defaultValueOrOptions });
    }
    return (i18n.t as any)(key, defaultValueOrOptions);
  };

  useEffect(() => {
    // Sync document language attribute and font if necessary
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = async (newLang: SupportedLanguage) => {
    try {
      await i18n.changeLanguage(newLang);
      setLanguageState(newLang);
      localStorage.setItem('annasetu_language', newLang);
      document.documentElement.lang = newLang;

      // Also persist to backend if token exists
      const token = localStorage.getItem('annasetu_token') || localStorage.getItem('foodrescue_token');
      if (token) {
        api.updateUserLanguage(newLang).catch((err) => {
          console.warn('Could not persist language to user profile:', err);
        });
      }
    } catch (err) {
      console.error('Failed to change language:', err);
    }
  };

  const formatDate = (dateInput: Date | string | number, options?: Intl.DateTimeFormatOptions): string => {
    try {
      const date = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
      const locale = LOCALE_MAP[language] || 'en-IN';
      return new Intl.DateTimeFormat(locale, options || {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
    } catch (e) {
      return String(dateInput);
    }
  };

  const formatNumber = (num: number, options?: Intl.NumberFormatOptions): string => {
    try {
      const locale = LOCALE_MAP[language] || 'en-IN';
      return new Intl.NumberFormat(locale, options).format(num);
    } catch (e) {
      return String(num);
    }
  };

  const formatCurrency = (amount: number): string => {
    try {
      const locale = LOCALE_MAP[language] || 'en-IN';
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }).format(amount);
    } catch (e) {
      return `₹${amount}`;
    }
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t: translate,
        formatDate,
        formatNumber,
        formatCurrency,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
