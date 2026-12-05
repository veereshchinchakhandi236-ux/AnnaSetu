import React from 'react';
import { Link } from 'react-router-dom';
import { HeartHandshake, MapPin, Phone, Mail, ShieldCheck, Heart, Sparkles } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-primary dark:bg-dark-surface text-white border-t border-primary-700 dark:border-dark-border pt-16 pb-12 mt-20 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-primary-700/80 dark:border-dark-border/80">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white">
                <HeartHandshake className="w-6 h-6 text-secondary" />
              </div>
              <span className="font-serif font-extrabold text-2xl text-white">
                Anna<span className="text-secondary">Setu</span>
              </span>
            </Link>

            <p className="text-sm text-gray-300 max-w-sm leading-relaxed">
              AnnaSetu – Karnataka’s smart food donation & redistribution platform connecting restaurants, hotels, and banquet halls
              with registered NGOs and compassionate volunteers to eliminate food waste and eradicate hunger.
            </p>

            <div className="pt-2 flex flex-col gap-2 text-xs text-gray-300">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-secondary flex-shrink-0" />
                <span>Specialized Hub: Bagalkote District (10 Taluks & Towns), Karnataka</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-emerald flex-shrink-0" />
                <span>Surplus Rescue Hotline: +91 8354 220011 (Bagalkote Control Cell)</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-accent flex-shrink-0" />
                <span>support@annasetu.karnataka.gov.in (Demo Portal)</span>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-secondary">
              Platform
            </h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li>
                <Link to="/" className="hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-white transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/explore-ngos" className="hover:text-white transition-colors">
                  Explore NGOs
                </Link>
              </li>
              <li>
                <Link to="/live-donations" className="hover:text-white transition-colors">
                  Live Donations
                </Link>
              </li>
              <li>
                <Link to="/map" className="hover:text-white transition-colors flex items-center gap-1.5 text-accent font-medium">
                  <Sparkles className="w-3.5 h-3.5" />
                  Karnataka Map
                </Link>
              </li>
            </ul>
          </div>

          {/* User Portals */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-secondary">
              Portals
            </h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li>
                <Link to="/register?role=donor" className="hover:text-white transition-colors">
                  Continue as Donor
                </Link>
              </li>
              <li>
                <Link to="/register?role=ngo" className="hover:text-white transition-colors">
                  Continue as NGO
                </Link>
              </li>
              <li>
                <Link to="/register?role=volunteer" className="hover:text-white transition-colors">
                  Continue as Volunteer
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-white transition-colors">
                  Portal Login
                </Link>
              </li>
              <li>
                <Link to="/admin/dashboard" className="hover:text-white transition-colors text-xs text-gray-400">
                  Administrator Portal
                </Link>
              </li>
            </ul>
          </div>

          {/* Focus Areas in Bagalkote */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-secondary">
              Bagalkote Hubs
            </h4>
            <div className="flex flex-wrap gap-1.5 text-xs text-gray-300">
              {['Bagalkote City', 'Jamkhandi', 'Mudhol', 'Badami', 'Ilkal', 'Guledagudda', 'Bilagi', 'Hungund', 'Rabkavi', 'Mahalingpur'].map(
                town => (
                  <Link
                    key={town}
                    to={`/map?town=${encodeURIComponent(town)}`}
                    className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 hover:text-white transition-colors"
                  >
                    {town}
                  </Link>
                )
              )}
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-400 gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald" />
            <span>FSSAI Compliant Food Redistribution System • Safe & Hygienic Delivery Protocol</span>
          </div>
          <div className="flex items-center gap-1 text-gray-300">
            <span>Built with care for communities across Karnataka</span>
            <Heart className="w-3.5 h-3.5 text-secondary fill-secondary" />
          </div>
        </div>
      </div>
    </footer>
  );
};
