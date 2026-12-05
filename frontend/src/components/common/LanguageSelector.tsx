import React, { useState, useRef, useEffect } from 'react';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { SupportedLanguage } from '../../types';

interface LanguageOption {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  badge: string;
}

const LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', badge: 'EN' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', badge: 'ಕ' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', badge: 'हि' },
];

interface LanguageSelectorProps {
  variant?: 'navbar' | 'minimal' | 'inline' | 'compact';
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  variant = 'navbar',
  className = '',
}) => {
  const { language, setLanguage, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentOption = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];

  const handleSelect = async (code: SupportedLanguage) => {
    await setLanguage(code);
    setIsOpen(false);
  };

  if (variant === 'inline') {
    return (
      <div className={`flex items-center gap-1.5 p-1 bg-surface-alt/80 dark:bg-dark-elevated rounded-xl border border-gray-200/80 dark:border-dark-border ${className}`}>
        {LANGUAGES.map((item) => {
          const isSelected = item.code === language;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => handleSelect(item.code)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-primary dark:bg-secondary text-white shadow-xs'
                  : 'text-charcoal/70 dark:text-dark-muted hover:text-primary dark:hover:text-dark-text hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <span className="text-[11px] opacity-80 font-mono">[{item.badge}]</span>
              <span>{item.nativeName}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label="Select Application Language"
        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/90 dark:bg-dark-card/90 hover:bg-white dark:hover:bg-dark-elevated border border-gray-200/90 dark:border-dark-border shadow-2xs hover:border-secondary/40 hover:shadow-soft transition-all duration-150 text-charcoal dark:text-dark-text font-medium text-xs sm:text-sm group"
      >
        <div className="w-5 h-5 rounded-md bg-secondary/10 dark:bg-secondary/20 flex items-center justify-center text-secondary group-hover:scale-110 transition-transform">
          <Globe className="w-3.5 h-3.5" />
        </div>
        <div className="flex items-center gap-1">
          <span className="font-semibold text-primary dark:text-dark-text">{currentOption.nativeName}</span>
          <span className="text-[10px] text-charcoal/50 dark:text-dark-muted font-mono hidden sm:inline">
            ({currentOption.code.toUpperCase()})
          </span>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-charcoal/50 dark:text-dark-muted transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-secondary' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 rounded-xl bg-white dark:bg-dark-card shadow-elevated dark:shadow-dark-elevated border border-gray-100 dark:border-dark-border py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 backdrop-blur-md">
          <div className="px-3 py-1.5 border-b border-gray-100 dark:border-dark-border text-[11px] font-bold uppercase tracking-wider text-charcoal/50 dark:text-dark-muted flex items-center justify-between">
            <span>{t('nav.language', 'Language')}</span>
            <span className="text-[10px] text-secondary font-normal">3 Supported</span>
          </div>

          {LANGUAGES.map((item) => {
            const isSelected = item.code === language;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => handleSelect(item.code)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left text-xs sm:text-sm transition-colors ${
                  isSelected
                    ? 'bg-secondary/10 dark:bg-secondary/20 text-secondary font-bold'
                    : 'text-charcoal/80 dark:text-dark-text hover:bg-surface dark:hover:bg-dark-elevated hover:text-primary font-medium'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-bold ${
                      isSelected
                        ? 'bg-secondary text-white'
                        : 'bg-charcoal/5 dark:bg-dark-elevated text-charcoal/70 dark:text-dark-muted'
                    }`}
                  >
                    {item.badge}
                  </span>
                  <div>
                    <p className="leading-tight text-primary dark:text-dark-text font-semibold">{item.nativeName}</p>
                    <p className="text-[10px] text-charcoal/50 dark:text-dark-muted leading-tight">{item.name}</p>
                  </div>
                </div>
                {isSelected && <Check className="w-4 h-4 text-secondary ml-2 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
