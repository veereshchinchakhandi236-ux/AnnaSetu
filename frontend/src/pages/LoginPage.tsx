import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { LanguageSelector } from '../components/common/LanguageSelector';
import {
  HeartHandshake,
  Mail,
  Lock,
  ArrowRight,
  AlertCircle,
  Utensils,
  Building2,
  Truck,
  ShieldAlert,
  Loader2,
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const loggedInUser = await login(email, password);
      redirectByRole(loggedInUser.role);
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const redirectByRole = (role: string) => {
    switch (role) {
      case 'donor':
        navigate('/donor/dashboard');
        break;
      case 'ngo':
        navigate('/ngo/dashboard');
        break;
      case 'volunteer':
        navigate('/volunteer/dashboard');
        break;
      case 'delivery_partner':
        navigate('/delivery-partner/dashboard');
        break;
      case 'admin':
        navigate('/admin/dashboard');
        break;
      default:
        navigate('/');
    }
  };

  // 1-Click Fast Demo Logins
  const handleQuickDemoLogin = async (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
    setLoading(true);

    try {
      const loggedInUser = await login(demoEmail, demoPass);
      redirectByRole(loggedInUser.role);
    } catch (err: any) {
      setError(err.message || 'Quick demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-surface dark:bg-dark-bg text-charcoal dark:text-dark-text transition-colors duration-200">
      <div className="max-w-md w-full space-y-6 bg-white dark:bg-dark-card p-8 sm:p-10 rounded-3xl shadow-elevated dark:shadow-dark-elevated border border-charcoal/5 dark:border-dark-border">
        {/* Language Switcher Bar */}
        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-dark-border">
          <span className="text-xs text-charcoal/60 dark:text-dark-muted font-medium">{t('nav.language', 'Language')}</span>
          <LanguageSelector variant="compact" />
        </div>

        {/* Header */}
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2 mb-4 group">
            <div className="w-12 h-12 rounded-xl bg-primary dark:bg-dark-elevated flex items-center justify-center text-white shadow-md border border-transparent dark:border-dark-border">
              <HeartHandshake className="w-6 h-6 text-secondary" />
            </div>
            <span className="font-serif font-extrabold text-2xl text-primary dark:text-dark-text">
              Anna<span className="text-secondary">Setu</span>
            </span>
          </Link>
          <h2 className="text-2xl font-extrabold text-primary dark:text-dark-text font-serif">
            {t('auth.loginTitle', 'Welcome Back')}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-charcoal/60 dark:text-dark-muted">
            {t('auth.loginSubtitle', 'Sign in to access your donation, NGO, or volunteer command center')}
          </p>
        </div>

        {/* 1-Click Demo Logins Box */}
        <div className="bg-surface dark:bg-dark-elevated rounded-2xl p-4 border border-charcoal/10 dark:border-dark-border">
          <p className="text-[11px] font-bold uppercase tracking-wider text-charcoal/70 dark:text-dark-muted mb-2.5 text-center">
            ⚡ 1-Click Quick Demo Access
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickDemoLogin('donor@annasetu.in', 'Password123!')}
              className="p-2.5 rounded-xl bg-white dark:bg-dark-card hover:bg-primary dark:hover:bg-primary hover:text-white border border-gray-200 dark:border-dark-border transition-all font-semibold flex items-center gap-1.5 shadow-sm text-primary dark:text-dark-text text-left"
            >
              <Utensils className="w-4 h-4 text-secondary flex-shrink-0" />
              <span className="truncate">Donor Demo</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickDemoLogin('ngo@annasetu.in', 'Password123!')}
              className="p-2.5 rounded-xl bg-white dark:bg-dark-card hover:bg-emerald hover:text-white border border-gray-200 dark:border-dark-border transition-all font-semibold flex items-center gap-1.5 shadow-sm text-emerald-dark dark:text-emerald-light text-left"
            >
              <Building2 className="w-4 h-4 text-emerald flex-shrink-0" />
              <span className="truncate">NGO Demo</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickDemoLogin('volunteer@annasetu.in', 'Password123!')}
              className="p-2.5 rounded-xl bg-white dark:bg-dark-card hover:bg-secondary hover:text-white border border-gray-200 dark:border-dark-border transition-all font-semibold flex items-center gap-1.5 shadow-sm text-secondary text-left"
            >
              <Truck className="w-4 h-4 text-secondary flex-shrink-0" />
              <span className="truncate">Volunteer Demo</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickDemoLogin('admin@annasetu.in', 'Admin123!')}
              className="p-2.5 rounded-xl bg-white dark:bg-dark-card hover:bg-primary-900 hover:text-white border border-gray-200 dark:border-dark-border transition-all font-semibold flex items-center gap-1.5 shadow-sm text-primary dark:text-dark-text text-left"
            >
              <ShieldAlert className="w-4 h-4 text-emerald flex-shrink-0" />
              <span className="truncate">Admin Demo</span>
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/40 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Regular Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
              {t('auth.emailLabel', 'Email Address')}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-charcoal/40 dark:text-dark-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="e.g. donor@annasetu.in"
                required
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-secondary transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
              {t('auth.passwordLabel', 'Password')}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-charcoal/40 dark:text-dark-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-secondary transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-primary hover:bg-primary-700 dark:bg-secondary dark:hover:bg-secondary-dark text-white font-bold text-sm shadow-soft hover:shadow-elevated transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-white" />
            ) : (
              <>
                <span>{t('auth.loginButton', 'Sign In to Portal')}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Register Link */}
        <div className="text-center pt-2 border-t border-gray-100 dark:border-dark-border">
          <p className="text-xs text-charcoal/60 dark:text-dark-muted">
            {t('auth.dontHaveAccount', "Don't have an account yet?")}{' '}
            <Link to="/register" className="font-bold text-secondary hover:underline">
              {t('auth.registerButton', 'Create Account')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
export default LoginPage;
