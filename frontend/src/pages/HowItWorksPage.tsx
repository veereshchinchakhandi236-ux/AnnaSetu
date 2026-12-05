import React from 'react';
import { Link } from 'react-router-dom';
import {
  Utensils,
  Building2,
  Truck,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  MapPin,
  Clock,
  ArrowRight,
  Flame,
  Award,
} from 'lucide-react';

export const HowItWorksPage: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      {/* 1. Header */}
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <span className="text-xs font-bold uppercase tracking-wider text-secondary bg-secondary/10 dark:bg-secondary/20 px-3 py-1 rounded-full">
          The AnnaSetu Protocol
        </span>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-primary dark:text-dark-text font-serif">
          How AnnaSetu Mobilizes Surplus Food
        </h1>
        <p className="text-base sm:text-lg text-charcoal/70 dark:text-dark-muted">
          A step-by-step technical and operational overview of how our platform connects surplus kitchens with vulnerable communities across Karnataka.
        </p>
      </div>

      {/* 2. Three Pillars Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-white dark:bg-dark-card p-8 rounded-3xl border border-charcoal/10 dark:border-dark-border shadow-soft dark:shadow-dark-soft space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-primary dark:bg-dark-elevated text-white flex items-center justify-center">
            <Utensils className="w-6 h-6 text-accent" />
          </div>
          <h3 className="text-xl font-bold text-primary dark:text-dark-text font-serif">1. The Donors</h3>
          <p className="text-sm text-charcoal/70 dark:text-dark-muted leading-relaxed">
            Hotels, wedding banquets, restaurants, and canteens log surplus food instead of discarding it.
            They set food category, quantity, veg/non-veg status, and the crucial pickup deadline.
          </p>
          <div className="pt-2">
            <Link to="/register?role=donor" className="text-xs font-bold text-secondary hover:underline flex items-center gap-1">
              <span>Register as Donor</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="bg-white dark:bg-dark-card p-8 rounded-3xl border border-charcoal/10 dark:border-dark-border shadow-soft dark:shadow-dark-soft space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald text-white flex items-center justify-center">
            <Building2 className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-bold text-primary dark:text-dark-text font-serif">2. The NGOs</h3>
          <p className="text-sm text-charcoal/70 dark:text-dark-muted leading-relaxed">
            Verified local community trusts, orphanages, and destitute centers declare their storage capacity (kg)
            and cold-storage infrastructure. They receive smart matching alerts and accept batches with 1 click.
          </p>
          <div className="pt-2">
            <Link to="/register?role=ngo" className="text-xs font-bold text-emerald-dark dark:text-emerald-light hover:underline flex items-center gap-1">
              <span>Register as NGO</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="bg-white dark:bg-dark-card p-8 rounded-3xl border border-charcoal/10 dark:border-dark-border shadow-soft dark:shadow-dark-soft space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-secondary text-white flex items-center justify-center">
            <Truck className="w-6 h-6" />
          </div>
          <h3 className="text-xl font-bold text-primary dark:text-dark-text font-serif">3. The Volunteers</h3>
          <p className="text-sm text-charcoal/70 dark:text-dark-muted leading-relaxed">
            Dedicated citizens and students with bikes, scooters, or vans accept pickup tasks, follow OSRM road routes,
            inspect food packaging, and deliver hot meals directly to shelter kitchens.
          </p>
          <div className="pt-2">
            <Link to="/register?role=volunteer" className="text-xs font-bold text-secondary hover:underline flex items-center gap-1">
              <span>Join as Volunteer</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* 3. The Smart Matching Algorithm Explanation */}
      <div className="bg-white dark:bg-dark-card p-8 sm:p-12 rounded-3xl border border-charcoal/10 dark:border-dark-border shadow-soft dark:shadow-dark-soft space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-secondary bg-secondary/10 dark:bg-secondary/20 px-3 py-1 rounded-full">
            Under the Hood
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-primary dark:text-dark-text font-serif">
            Our Multi-Factor Matching Algorithm
          </h2>
          <p className="text-sm text-charcoal/70 dark:text-dark-muted">
            Every donation is scored against verified NGOs in Karnataka using four weighted criteria:
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-5 rounded-2xl bg-surface dark:bg-dark-elevated border border-gray-200 dark:border-dark-border space-y-2">
            <div className="text-3xl font-extrabold text-primary dark:text-dark-text font-serif">40%</div>
            <h4 className="font-bold text-sm text-primary dark:text-dark-text">Proximity & Distance</h4>
            <p className="text-xs text-charcoal/70 dark:text-dark-muted leading-relaxed">
              Calculates Haversine road corridor distance. Organizations within 3 km receive top points to ensure rapid collection.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-surface dark:bg-dark-elevated border border-gray-200 dark:border-dark-border space-y-2">
            <div className="text-3xl font-extrabold text-secondary font-serif">25%</div>
            <h4 className="font-bold text-sm text-primary dark:text-dark-text">Capacity Matching</h4>
            <p className="text-xs text-charcoal/70 dark:text-dark-muted leading-relaxed">
              Ensures the destination NGO has sufficient free kg storage space to safely receive and distribute the batch.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-surface dark:bg-dark-elevated border border-gray-200 dark:border-dark-border space-y-2">
            <div className="text-3xl font-extrabold text-emerald font-serif">20%</div>
            <h4 className="font-bold text-sm text-primary dark:text-dark-text">Category & Cold Chain</h4>
            <p className="text-xs text-charcoal/70 leading-relaxed">
              Verifies if perishable batches (dairy, cooked meals) match the NGO's dietary preferences and refrigeration facility.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-surface border border-gray-200 space-y-2">
            <div className="text-3xl font-extrabold text-accent-dark font-serif">15%</div>
            <h4 className="font-bold text-sm text-primary">Expiry Feasibility</h4>
            <p className="text-xs text-charcoal/70 leading-relaxed">
              Factors in time remaining before pickup deadline against estimated driving transit time.
            </p>
          </div>
        </div>
      </div>

      {/* 4. Food Safety & FSSAI Standards */}
      <div className="bg-primary text-white p-8 sm:p-12 rounded-3xl shadow-elevated space-y-6">
        <div className="flex items-center gap-2 text-accent text-xs font-bold uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4" />
          <span>FSSAI Quality & Hygiene Protocols</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold font-serif">
          Safe Handling at Every Step
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-gray-300 leading-relaxed">
          <div className="space-y-1.5 p-4 rounded-xl bg-white/5 border border-white/10">
            <strong className="text-white text-sm block">1. Clean Packaging</strong>
            Food must be packed in hygienic food-grade stainless steel, aluminum foil, or sealed paper containers.
          </div>
          <div className="space-y-1.5 p-4 rounded-xl bg-white/5 border border-white/10">
            <strong className="text-white text-sm block">2. Strict Time Windows</strong>
            Cooked food is transferred and consumed strictly within 4-6 hours of preparation.
          </div>
          <div className="space-y-1.5 p-4 rounded-xl bg-white/5 border border-white/10">
            <strong className="text-white text-sm block">3. Digital Handover Code</strong>
            Verification OTP ensures authentic receipt by designated NGO staff with delivery proof logging.
          </div>
        </div>
      </div>

      {/* 5. CTA */}
      <div className="text-center space-y-4 py-8">
        <h3 className="text-2xl font-bold text-primary font-serif">Ready to Make a Difference?</h3>
        <div className="flex justify-center gap-4">
          <Link
            to="/register"
            className="px-6 py-3 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-sm shadow-coral transition-all"
          >
            Get Started Now
          </Link>
          <Link
            to="/map"
            className="px-6 py-3 rounded-xl bg-primary hover:bg-primary-700 text-white font-bold text-sm transition-all"
          >
            Explore Karnataka Map
          </Link>
        </div>
      </div>
    </div>
  );
};
