import React, { useState, useRef, useEffect } from 'react';
import { Sun, Moon, Monitor, Check } from 'lucide-react';
import { useTheme, Theme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';

interface ThemeToggleProps {
  variant?: 'navbar' | 'inline' | 'compact';
  showLabel?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'navbar',
  showLabel = false,
}) => {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { t } = useLanguage();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };

    if (dropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [dropdownOpen]);

  const options: Array<{ value: Theme; label: string; icon: typeof Sun; desc: string }> = [
    {
      value: 'light',
      label: t('theme.light', 'Light'),
      icon: Sun,
      desc: t('theme.lightDesc', 'Light Mode'),
    },
    {
      value: 'dark',
      label: t('theme.dark', 'Dark'),
      icon: Moon,
      desc: t('theme.darkDesc', 'Dark Mode'),
    },
    {
      value: 'system',
      label: t('theme.system', 'System'),
      icon: Monitor,
      desc: t('theme.systemDesc', 'System Default'),
    },
  ];

  // Active Icon to show in toggle button
  const ActiveIcon = theme === 'system' ? Monitor : resolvedTheme === 'dark' ? Moon : Sun;

  const currentThemeLabel =
    theme === 'system'
      ? `${t('theme.system', 'System')} (${resolvedTheme === 'dark' ? t('theme.dark', 'Dark') : t('theme.light', 'Light')})`
      : theme === 'dark'
      ? t('theme.dark', 'Dark')
      : t('theme.light', 'Light');

  // Inline segmented control (for mobile drawer or user settings)
  if (variant === 'inline') {
    return (
      <div className="flex items-center p-1 bg-charcoal/5 dark:bg-dark-card rounded-xl border border-charcoal/10 dark:border-dark-border w-full">
        {options.map((opt) => {
          const Icon = opt.icon;
          const isActive = theme === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setTheme(opt.value)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-white dark:bg-dark-elevated text-secondary shadow-sm'
                  : 'text-charcoal/70 dark:text-dark-muted hover:text-charcoal dark:hover:text-dark-text'
              }`}
              title={opt.desc}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      {/* Toggle Button */}
      <button
        type="button"
        onClick={() => setDropdownOpen(!dropdownOpen)}
        title={`${t('theme.theme', 'Theme')}: ${currentThemeLabel}`}
        aria-label={`${t('theme.theme', 'Theme')}: ${currentThemeLabel}`}
        aria-expanded={dropdownOpen}
        className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/80 dark:bg-dark-card/90 hover:bg-white dark:hover:bg-dark-elevated border border-charcoal/10 dark:border-dark-border shadow-xs text-charcoal dark:text-dark-text transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-secondary/30"
      >
        <ActiveIcon
          className={`w-4 h-4 transition-transform duration-200 ${
            resolvedTheme === 'dark' ? 'text-accent' : 'text-secondary'
          }`}
        />
        {showLabel && (
          <span className="text-xs font-semibold hidden sm:inline-block">
            {currentThemeLabel}
          </span>
        )}
      </button>

      {/* Dropdown Menu */}
      {dropdownOpen && (
        <div
          role="menu"
          aria-orientation="vertical"
          className="absolute right-0 mt-2 w-48 rounded-xl bg-white dark:bg-dark-card shadow-elevated dark:shadow-dark-elevated border border-gray-100 dark:border-dark-border py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 backdrop-blur-md"
        >
          <div className="px-3 py-1.5 border-b border-gray-100 dark:border-dark-border text-[11px] font-semibold uppercase tracking-wider text-charcoal/60 dark:text-dark-muted flex items-center justify-between">
            <span>{t('theme.theme', 'Theme')}</span>
            <span className="text-[10px] text-secondary font-bold capitalize">
              {resolvedTheme}
            </span>
          </div>

          <div className="p-1 space-y-0.5">
            {options.map((opt) => {
              const Icon = opt.icon;
              const isSelected = theme === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTheme(opt.value);
                    setDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg transition-colors text-left ${
                    isSelected
                      ? 'bg-secondary/10 dark:bg-secondary/20 text-secondary font-bold'
                      : 'text-charcoal/80 dark:text-dark-text hover:bg-charcoal/5 dark:hover:bg-dark-elevated'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon
                      className={`w-4 h-4 ${
                        isSelected ? 'text-secondary' : 'text-charcoal/50 dark:text-dark-muted'
                      }`}
                    />
                    <span>{opt.desc}</span>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-secondary" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
