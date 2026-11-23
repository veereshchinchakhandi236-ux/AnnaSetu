import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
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
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-surface">
      <div className="max-w-md w-full space-y-8 bg-white p-8 sm:p-10 rounded-3xl shadow-elevated border border-charcoal/5">
        {/* Header */}
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2 mb-4 group">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-white shadow-md">
              <HeartHandshake className="w-6 h-6 text-secondary" />
            </div>
            <span className="font-serif font-extrabold text-2xl text-primary">
              Anna<span className="text-secondary">Setu</span>
            </span>
          </Link>
          <h2 className="text-2xl font-extrabold text-primary font-serif">Welcome Back</h2>
          <p className="mt-1 text-xs sm:text-sm text-charcoal/60">
            Sign in to access your donation, NGO, or volunteer command center
          </p>
        </div>

        {/* 1-Click Demo Logins Box */}
        <div className="bg-surface rounded-2xl p-4 border border-charcoal/10">
          <p className="text-[11px] font-bold uppercase tracking-wider text-charcoal/70 mb-2.5 text-center">
            ⚡ 1-Click Quick Demo Access
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickDemoLogin('donor@annasetu.in', 'Password123!')}
              className="p-2.5 rounded-xl bg-white hover:bg-primary hover:text-white border border-gray-200 transition-all font-semibold flex items-center gap-1.5 shadow-sm text-primary text-left"
            >
              <Utensils className="w-4 h-4 text-secondary flex-shrink-0" />
              <span className="truncate">Donor Demo</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickDemoLogin('ngo@annasetu.in', 'Password123!')}
              className="p-2.5 rounded-xl bg-white hover:bg-emerald hover:text-white border border-gray-200 transition-all font-semibold flex items-center gap-1.5 shadow-sm text-emerald-dark text-left"
            >
              <Building2 className="w-4 h-4 text-emerald flex-shrink-0" />
              <span className="truncate">NGO Demo</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickDemoLogin('volunteer@annasetu.in', 'Password123!')}
              className="p-2.5 rounded-xl bg-white hover:bg-secondary hover:text-white border border-gray-200 transition-all font-semibold flex items-center gap-1.5 shadow-sm text-secondary text-left"
            >
              <Truck className="w-4 h-4 text-secondary flex-shrink-0" />
              <span className="truncate">Volunteer Demo</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickDemoLogin('admin@annasetu.in', 'Admin123!')}
              className="p-2.5 rounded-xl bg-white hover:bg-primary-900 hover:text-white border border-gray-200 transition-all font-semibold flex items-center gap-1.5 shadow-sm text-primary text-left"
            >
              <ShieldAlert className="w-4 h-4 text-emerald flex-shrink-0" />
              <span className="truncate">Admin Demo</span>
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Regular Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-charcoal/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="e.g. donor@annasetu.in"
                required
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-secondary transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-charcoal/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-secondary transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-primary hover:bg-primary-700 text-white font-bold text-sm shadow-soft hover:shadow-elevated transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-white" />
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Register Link */}
        <div className="text-center pt-2 border-t border-gray-100">
          <p className="text-xs text-charcoal/60">
            Don't have an account yet?{' '}
            <Link to="/register" className="font-bold text-secondary hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
