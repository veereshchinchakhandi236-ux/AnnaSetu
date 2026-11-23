import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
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
      case 'admin':
        return '/admin/dashboard';
      default:
        return '/';
    }
  };

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'FreshCheck AI', path: '/freshcheck', isAi: true },
    { name: 'How It Works', path: '/how-it-works' },
    { name: 'Explore NGOs', path: '/explore-ngos' },
    { name: 'Live Donations', path: '/live-donations' },
    { name: 'Karnataka Map', path: '/map', highlight: true },
  ];

  return (
    <header className="sticky top-0 z-40 bg-surface/90 backdrop-blur-md border-b border-charcoal/10 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-xl bg-primary flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform duration-200">
              <HeartHandshake className="w-6 h-6 text-secondary" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-serif font-extrabold text-2xl tracking-tight text-primary">
                  Anna<span className="text-secondary">Setu</span>
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-accent/40 text-charcoal px-1.5 py-0.5 rounded">
                  Karnataka
                </span>
              </div>
              <p className="text-[11px] font-medium text-charcoal/60 leading-none">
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
                  key={link.name}
                  to={link.path}
                  className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors duration-150 ${
                    link.isAi
                      ? 'bg-gradient-to-r from-secondary/15 to-accent/20 text-[#17243A] font-bold hover:from-secondary/25 hover:to-accent/30 flex items-center gap-1.5 border border-secondary/20 shadow-xs'
                      : link.highlight
                      ? 'bg-secondary/10 text-secondary font-semibold hover:bg-secondary/20 flex items-center gap-1.5'
                      : isActive
                      ? 'text-secondary font-semibold bg-white/70 shadow-sm'
                      : 'text-charcoal/80 hover:text-primary hover:bg-black/5'
                  }`}
                >
                  {link.isAi && <Sparkles className="w-4 h-4 text-secondary animate-pulse" />}
                  {link.highlight && <MapPin className="w-4 h-4 text-secondary" />}
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* User Auth / Action Buttons */}
          <div className="hidden lg:flex items-center gap-3">
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white border border-gray-200/80 shadow-soft hover:border-gray-300 transition-all text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                    {user.name.charAt(0)}
                  </div>
                  <div className="text-xs">
                    <p className="font-semibold text-primary truncate max-w-[130px]">
                      {user.name}
                    </p>
                    <p className="text-secondary uppercase font-bold text-[10px] tracking-wider">
                      {user.role} Portal
                    </p>
                  </div>
                  <ChevronDown className="w-4 h-4 text-charcoal/50 ml-1" />
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white shadow-elevated border border-gray-100 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                    <div className="px-4 py-2 border-b border-gray-100">
                      <p className="text-xs text-charcoal/60">Signed in as</p>
                      <p className="text-sm font-bold text-primary truncate">{user.email}</p>
                    </div>

                    <Link
                      to={getDashboardPath()}
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-charcoal hover:bg-surface transition-colors font-medium"
                    >
                      <LayoutDashboard className="w-4 h-4 text-secondary" />
                      Dashboard
                    </Link>

                    {user.role === 'admin' && (
                      <Link
                        to="/admin/dashboard"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-charcoal hover:bg-surface transition-colors font-medium"
                      >
                        <ShieldAlert className="w-4 h-4 text-emerald" />
                        Admin Controls
                      </Link>
                    )}

                    <div className="border-t border-gray-100 my-1"></div>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex items-center gap-2.5 w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors font-medium"
                    >
                      <LogOut className="w-4 h-4" />
                      Log out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  to="/login"
                  className="px-4 py-2.5 text-sm font-semibold text-primary hover:text-secondary transition-colors"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-primary hover:bg-primary-700 rounded-xl shadow-soft hover:shadow-elevated transition-all flex items-center gap-1.5"
                >
                  <span>Get Started</span>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-primary hover:bg-black/5"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-charcoal/10 bg-surface px-4 pt-3 pb-6 space-y-2 animate-in slide-in-from-top-2 duration-150">
          {navLinks.map(link => (
            <Link
              key={link.name}
              to={link.path}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex items-center gap-2 px-3.5 py-2 text-base font-medium rounded-lg transition-colors ${
                link.isAi
                  ? 'bg-secondary/10 text-secondary font-bold'
                  : 'text-charcoal hover:bg-white'
              }`}
            >
              {link.isAi && <Sparkles className="w-4 h-4 text-secondary" />}
              {link.highlight && <MapPin className="w-4 h-4 text-secondary" />}
              <span>{link.name}</span>
            </Link>
          ))}

          <div className="border-t border-charcoal/10 pt-4 mt-2 space-y-2">
            {user ? (
              <>
                <Link
                  to={getDashboardPath()}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary text-white font-semibold text-sm"
                >
                  <LayoutDashboard className="w-4 h-4 text-secondary" />
                  My Dashboard ({user.role.toUpperCase()})
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-600 font-semibold text-sm hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4" />
                  Log out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center px-4 py-3 rounded-xl border border-gray-300 font-semibold text-sm text-primary hover:bg-white"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center px-4 py-3 rounded-xl bg-secondary text-white font-semibold text-sm shadow-coral hover:bg-secondary-dark"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
