import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { LanguageSelector } from '../common/LanguageSelector';
import { ThemeToggle } from '../common/ThemeToggle';
import { NotificationBell } from '../common/NotificationBell';
import {
  HeartHandshake,
  MapPin,
  Menu,
  X,
  LogOut,
  User as UserIcon,
  LayoutDashboard,
  ShieldAlert,
  ChevronDown,
  Sparkles,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
    setUserDropdownOpen(false);
  };

  const getDashboardPath = () => {
    if (!user) return '/login';
    switch (user.role) {
      case 'donor':
        return '/donor/dashboard';
      case 'ngo':
        return '/ngo/dashboard';
      case 'volunteer':
        return '/volunteer/dashboard';
      case 'delivery_partner':
        return '/delivery-partner/dashboard';
      case 'admin':
        return '/admin/dashboard';
      default:
        return '/';
    }
  };

  const navLinks = [
    { name: t('nav.home', 'Home'), path: '/' },
    { name: t('nav.freshcheck', 'FreshCheck AI'), path: '/freshcheck', isAi: true },
    { name: t('nav.howItWorks', 'How It Works'), path: '/how-it-works' },
    { name: t('nav.liveDonations', 'Live Donations'), path: '/live-donations' },
    { name: t('nav.impact', 'Impact'), path: '/impact' },
    { name: t('nav.karnatakaMap', 'Karnataka Map'), path: '/map', highlight: true },
  ];

  return (
    <header className="sticky top-0 z-40 bg-surface/90 dark:bg-dark-bg/90 backdrop-blur-md border-b border-charcoal/10 dark:border-dark-border transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-xl bg-primary dark:bg-dark-card flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform duration-200 border border-transparent dark:border-dark-border">
              <HeartHandshake className="w-6 h-6 text-secondary" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-serif font-extrabold text-2xl tracking-tight text-primary dark:text-dark-text">
                  Anna<span className="text-secondary">Setu</span>
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-accent/40 dark:bg-accent/20 text-charcoal dark:text-accent px-1.5 py-0.5 rounded">
                  Karnataka
                </span>
              </div>
              <p className="text-[11px] font-medium text-charcoal/60 dark:text-dark-muted leading-none">
                Smart Food Redistribution Platform
              </p>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2">
            {navLinks.map(link => {
              const isActive = location.pathname === link.path;
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors duration-150 ${
                    link.isAi
                      ? 'bg-gradient-to-r from-secondary/15 to-accent/20 dark:from-secondary/25 dark:to-accent/15 text-[#17243A] dark:text-dark-text font-bold hover:from-secondary/25 hover:to-accent/30 flex items-center gap-1.5 border border-secondary/20 dark:border-secondary/40 shadow-xs'
                      : link.highlight
                      ? 'bg-secondary/10 dark:bg-secondary/20 text-secondary font-semibold hover:bg-secondary/20 flex items-center gap-1.5'
                      : isActive
                      ? 'text-secondary font-semibold bg-white/70 dark:bg-dark-card shadow-sm'
                      : 'text-charcoal/80 dark:text-dark-muted hover:text-primary dark:hover:text-dark-text hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  {link.isAi && <Sparkles className="w-4 h-4 text-secondary animate-pulse" />}
                  {link.highlight && <MapPin className="w-4 h-4 text-secondary" />}
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Controls: Theme + Language + Auth */}
          <div className="hidden lg:flex items-center gap-2 xl:gap-2.5">
            {/* Theme Toggle */}
            <ThemeToggle />

            {/* Language Selector */}
            <LanguageSelector />

            {user && <NotificationBell />}

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white dark:bg-dark-card border border-gray-200/80 dark:border-dark-border shadow-soft hover:border-gray-300 dark:hover:border-slate-600 transition-all text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-primary/10 dark:bg-secondary/20 flex items-center justify-center text-primary dark:text-secondary font-bold text-sm">
                    {user.name.charAt(0)}
                  </div>
                  <div className="text-xs">
                    <p className="font-semibold text-primary dark:text-dark-text truncate max-w-[130px]">
                      {user.name}
                    </p>
                    <p className="text-secondary uppercase font-bold text-[10px] tracking-wider">
                      {user.role} Portal
                    </p>
                  </div>
                  <ChevronDown className="w-4 h-4 text-charcoal/50 dark:text-dark-muted ml-1" />
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white dark:bg-dark-card shadow-elevated dark:shadow-dark-elevated border border-gray-100 dark:border-dark-border py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                    <div className="px-4 py-2 border-b border-gray-100 dark:border-dark-border">
                      <p className="text-xs text-charcoal/60 dark:text-dark-muted">Signed in as</p>
                      <p className="text-sm font-bold text-primary dark:text-dark-text truncate">{user.email}</p>
                    </div>

                    <Link
                      to={getDashboardPath()}
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-charcoal dark:text-dark-text hover:bg-surface dark:hover:bg-dark-elevated transition-colors font-medium"
                    >
                      <LayoutDashboard className="w-4 h-4 text-secondary" />
                      {t('nav.myDashboard', 'Dashboard')}
                    </Link>

                    {user.role === 'admin' && (
                      <Link
                        to="/admin/dashboard"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-charcoal dark:text-dark-text hover:bg-surface dark:hover:bg-dark-elevated transition-colors font-medium"
                      >
                        <ShieldAlert className="w-4 h-4 text-emerald" />
                        Admin Controls
                      </Link>
                    )}

                    <div className="border-t border-gray-100 dark:border-dark-border my-1"></div>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex items-center gap-2.5 w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors font-medium"
                    >
                      <LogOut className="w-4 h-4" />
                      {t('nav.logout', 'Log out')}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3.5 py-2 text-sm font-semibold text-primary dark:text-dark-text hover:text-secondary transition-colors"
                >
                  {t('nav.login', 'Log In')}
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-sm font-semibold text-white bg-primary hover:bg-primary-700 dark:bg-secondary dark:hover:bg-secondary-dark rounded-xl shadow-soft hover:shadow-elevated transition-all flex items-center gap-1.5"
                >
                  <span>{t('nav.register', 'Register')}</span>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Right Controls: Theme + Language + Bell + Hamburger */}
          <div className="flex lg:hidden items-center gap-2">
            <ThemeToggle />
            <LanguageSelector variant="navbar" />
            {user && <NotificationBell />}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-primary dark:text-dark-text hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-charcoal/10 dark:border-dark-border bg-surface dark:bg-dark-bg px-4 pt-3 pb-6 space-y-2 animate-in slide-in-from-top-2 duration-150">
          {/* Mobile Theme Segment Switch */}
          <div className="pb-2 pt-1 border-b border-charcoal/10 dark:border-dark-border">
            <p className="text-xs font-semibold text-charcoal/60 dark:text-dark-muted mb-1.5">
              {t('theme.theme', 'Theme')}
            </p>
            <ThemeToggle variant="inline" />
          </div>

          {navLinks.map(link => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex items-center gap-2 px-3.5 py-2 text-base font-medium rounded-lg transition-colors ${
                link.isAi
                  ? 'bg-secondary/10 dark:bg-secondary/20 text-secondary font-bold'
                  : 'text-charcoal dark:text-dark-text hover:bg-white dark:hover:bg-dark-card'
              }`}
            >
              {link.isAi && <Sparkles className="w-4 h-4 text-secondary" />}
              {link.highlight && <MapPin className="w-4 h-4 text-secondary" />}
              <span>{link.name}</span>
            </Link>
          ))}

          <div className="border-t border-charcoal/10 dark:border-dark-border pt-4 mt-2 space-y-2">
            {user ? (
              <>
                <Link
                  to={getDashboardPath()}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary dark:bg-secondary text-white font-semibold text-sm"
                >
                  <LayoutDashboard className="w-4 h-4 text-secondary dark:text-white" />
                  {t('nav.myDashboard', 'My Dashboard')} ({user.role.toUpperCase()})
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 font-semibold text-sm hover:bg-red-50 dark:hover:bg-red-950/20"
                >
                  <LogOut className="w-4 h-4" />
                  {t('nav.logout', 'Log out')}
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center px-4 py-3 rounded-xl border border-gray-300 dark:border-dark-border font-semibold text-sm text-primary dark:text-dark-text hover:bg-white dark:hover:bg-dark-card"
                >
                  {t('nav.login', 'Log In')}
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center px-4 py-3 rounded-xl bg-secondary text-white font-semibold text-sm shadow-coral hover:bg-secondary-dark"
                >
                  {t('nav.register', 'Register')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
