import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { api } from '../services/api';
import {
  Utensils,
  Heart,
  Truck,
  ShieldCheck,
  MapPin,
  ArrowRight,
  Sparkles,
  Users,
  CheckCircle2,
  Clock,
  Compass,
  Building2,
  PhoneCall,
  Flame,
  Award,
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const { t, formatNumber } = useLanguage();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    total_food_rescued_kg: 0,
    meals_delivered: 0,
    active_donors: 0,
    partner_ngos: 0,
    active_volunteers: 0,
  });
  const [bagalkoteTownCounts, setBagalkoteTownCounts] = useState<Array<{ town: string; ngos: number }>>([]);

  useEffect(() => {
    api
      .getLandingStats()
      .then(data => {
        if (data) setStats(data);
      })
      .catch(() => {
        // Fallback stats already in state
      });

    api
      .getMapData({ type: 'ngo' })
      .then(data => {
        const markers: any[] = data?.markers || [];
        const towns = ['Bagalkote', 'Jamkhandi', 'Badami', 'Ilkal'];
        const counts = towns.map((town) => ({
          town,
          ngos: markers.filter((m) =>
            `${m.city || ''} ${m.address || ''}`.toLowerCase().includes(town.toLowerCase())
          ).length,
        }));
        setBagalkoteTownCounts(counts);
      })
      .catch(() => {});
  }, []);

  const handleDonateFoodClick = () => {
    if (user) {
      if (user.role === 'donor') navigate('/donor/dashboard');
      else navigate(`/${user.role}/dashboard`);
    } else {
      navigate('/register?role=donor');
    }
  };

  const handleJoinVolunteerClick = () => {
    if (user) {
      if (user.role === 'volunteer') navigate('/volunteer/dashboard');
      else navigate(`/${user.role}/dashboard`);
    } else {
      navigate('/register?role=volunteer');
    }
  };

  return (
    <div className="min-h-screen bg-surface dark:bg-dark-bg text-charcoal dark:text-dark-text transition-colors duration-200">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden pt-8 pb-20 md:pt-16 md:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Column: Headlines & CTA */}
            <div className="lg:col-span-7 space-y-6 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/10 dark:bg-secondary/20 border border-secondary/20 dark:border-secondary/30 text-secondary font-semibold tracking-wide text-xs">
                <Sparkles className="w-3.5 h-3.5 text-secondary" />
                <span>{t('landing.networkBadge', 'Karnataka’s Smart Food Redistribution Network')}</span>
              </div>

              <h1 className="font-serif font-extrabold text-4xl sm:text-5xl lg:text-6xl text-primary dark:text-dark-text leading-[1.1] tracking-tight">
                {t('landing.heroTitle1', 'Good Food Deserves a')}{' '}
                <span className="text-secondary italic">{t('landing.heroTitle2', 'Second Chance.')}</span>
              </h1>

              <p className="text-lg sm:text-xl text-charcoal/80 dark:text-dark-muted font-normal leading-relaxed max-w-2xl">
                {t('landing.heroSubtitle', 'Connecting surplus food with communities in need through smart technology, local NGOs, and dedicated volunteers across Bagalkote and Karnataka.')}
              </p>

              {/* CTAs */}
              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={handleDonateFoodClick}
                  className="px-6 py-3.5 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-sm shadow-coral hover:shadow-elevated transition-all flex items-center justify-center gap-2 group"
                >
                  <Utensils className="w-4 h-4 text-accent-light" />
                  <span>{t('landing.donateFood', 'Donate Food')}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>

                <Link
                  to="/freshcheck"
                  className="px-5 py-3.5 rounded-xl bg-white dark:bg-dark-card border border-secondary/30 hover:border-secondary hover:bg-surface dark:hover:bg-dark-elevated text-primary dark:text-dark-text font-bold text-sm shadow-soft transition-all flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-secondary animate-pulse" />
                  <span>{t('landing.freshcheckAi', 'FreshCheck AI')}</span>
                </Link>

                <button
                  type="button"
                  onClick={handleJoinVolunteerClick}
                  className="px-6 py-3.5 rounded-xl bg-primary hover:bg-primary-700 dark:bg-dark-elevated dark:hover:bg-primary text-white font-bold text-sm shadow-soft hover:shadow-elevated transition-all flex items-center justify-center gap-2 border border-transparent dark:border-dark-border"
                >
                  <Truck className="w-4 h-4 text-secondary" />
                  <span>{t('landing.joinVolunteer', 'Join as Volunteer')}</span>
                </button>
              </div>

              {/* Focus Badge */}
              <div className="pt-4 flex items-center gap-3 text-xs text-charcoal/70 dark:text-dark-muted">
                <div className="flex -space-x-2">
                  <span className="w-7 h-7 rounded-full bg-emerald text-white flex items-center justify-center font-bold text-[10px] border-2 border-surface dark:border-dark-bg">
                    BGK
                  </span>
                  <span className="w-7 h-7 rounded-full bg-secondary text-white flex items-center justify-center font-bold text-[10px] border-2 border-surface dark:border-dark-bg">
                    JMK
                  </span>
                  <span className="w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center font-bold text-[10px] border-2 border-surface dark:border-dark-bg">
                    BDM
                  </span>
                </div>
                <span>
                  {t('landing.activeCluster', 'Active cluster in')}{' '}
                  <strong className="text-charcoal dark:text-dark-text">{t('landing.taluksList', 'Bagalkote, Jamkhandi, Badami, Mudhol, Ilkal & surrounding taluks')}</strong>
                </span>
              </div>
            </div>

            {/* Right Column: Hero Graphic with Floating Cards */}
            <div className="lg:col-span-5 relative">
              <div className="relative mx-auto max-w-md lg:max-w-none">
                {/* Main Image with rounded border */}
                <div className="overflow-hidden rounded-3xl border-4 border-white dark:border-dark-border shadow-2xl relative aspect-[4/3] bg-primary">
                  <img
                    src="https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=800&auto=format&fit=crop&q=80"
                    alt="Food Donation and Community Care"
                    className="w-full h-full object-cover transform hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/80 via-transparent to-transparent"></div>
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    <span className="text-[11px] font-semibold bg-white/20 backdrop-blur-md px-2.5 py-1 rounded-full uppercase tracking-wider">
                      Zero Hunger Mission
                    </span>
                    <p className="text-sm font-medium mt-1 text-white/90">
                      Bagalkote District Community Outreach Program
                    </p>
                  </div>
                </div>

                {/* Floating Card 1: Meals Delivered */}
                <div className="absolute -top-6 -left-6 bg-white/95 dark:bg-dark-card/95 backdrop-blur-md p-4 rounded-2xl shadow-elevated dark:shadow-dark-elevated border border-gray-100 dark:border-dark-border flex items-center gap-3.5 animate-in slide-in-from-left duration-300">
                  <div className="w-12 h-12 rounded-xl bg-secondary/15 flex items-center justify-center text-secondary">
                    <Heart className="w-6 h-6 fill-secondary" />
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-primary dark:text-dark-text font-serif">
                      {formatNumber(stats.meals_delivered)}+
                    </div>
                    <div className="text-xs font-medium text-charcoal/60 dark:text-dark-muted">{t('landing.statMealsDelivered', 'Meals Delivered')}</div>
                  </div>
                </div>

                {/* Floating Card 2: Food Rescued */}
                <div className="absolute -bottom-6 -right-6 bg-white/95 dark:bg-dark-card/95 backdrop-blur-md p-4 rounded-2xl shadow-elevated dark:shadow-dark-elevated border border-gray-100 dark:border-dark-border flex items-center gap-3.5 animate-in slide-in-from-right duration-300">
                  <div className="w-12 h-12 rounded-xl bg-emerald/15 flex items-center justify-center text-emerald">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-primary dark:text-dark-text font-serif">
                      {formatNumber(stats.total_food_rescued_kg)} {t('common.kg', 'kg')}
                    </div>
                    <div className="text-xs font-medium text-charcoal/60 dark:text-dark-muted">{t('landing.statFoodRescued', 'Food Rescued Safely')}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Key Metrics Bar */}
          <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 bg-white dark:bg-dark-card rounded-2xl p-6 sm:p-8 shadow-soft dark:shadow-dark-soft border border-charcoal/5 dark:border-dark-border">
            <div className="text-center sm:text-left sm:border-r border-charcoal/10 dark:border-dark-border pr-4">
              <p className="text-3xl sm:text-4xl font-extrabold text-primary dark:text-dark-text font-serif">
                {formatNumber(stats.total_food_rescued_kg)} {t('common.kg', 'kg')}
              </p>
              <p className="text-xs sm:text-sm text-charcoal/70 dark:text-dark-muted font-medium mt-1">
                {t('landing.statFoodRescued', 'Total Food Rescued')}
              </p>
            </div>
            <div className="text-center sm:text-left sm:border-r border-charcoal/10 dark:border-dark-border pr-4">
              <p className="text-3xl sm:text-4xl font-extrabold text-secondary font-serif">
                {formatNumber(stats.meals_delivered)}+
              </p>
              <p className="text-xs sm:text-sm text-charcoal/70 dark:text-dark-muted font-medium mt-1">
                {t('landing.statMealsDelivered', 'Meals Delivered')}
              </p>
            </div>
            <div className="text-center sm:text-left sm:border-r border-charcoal/10 dark:border-dark-border pr-4">
              <p className="text-3xl sm:text-4xl font-extrabold text-primary dark:text-dark-text font-serif">
                {formatNumber(stats.active_donors)}
              </p>
              <p className="text-xs sm:text-sm text-charcoal/70 dark:text-dark-muted font-medium mt-1">
                {t('landing.statActiveDonors', 'Active Food Donors')}
              </p>
            </div>
            <div className="text-center sm:text-left">
              <p className="text-3xl sm:text-4xl font-extrabold text-emerald font-serif">
                {formatNumber(stats.partner_ngos)}
              </p>
              <p className="text-xs sm:text-sm text-charcoal/70 dark:text-dark-muted font-medium mt-1">
                {t('landing.statPartnerNgos', 'Partner Registered NGOs')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. THREE MAIN USER REGISTRATION CARDS */}
      <section className="py-16 bg-white dark:bg-dark-bg border-y border-charcoal/5 dark:border-dark-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-secondary bg-secondary/10 dark:bg-secondary/20 px-3 py-1 rounded-full">
              Get Started with AnnaSetu
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-primary dark:text-dark-text font-serif mt-3">
              {t('landing.portalsTitle', 'Choose Your Role in the Rescue Mission')}
            </h2>
            <p className="text-base text-charcoal/70 dark:text-dark-muted mt-2">
              {t('landing.portalsSubtitle', 'Every meal diverted from landfills feeds a hungry family. Join our statewide food redistribution network today.')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Card A: DONOR PORTAL */}
            <div className="relative rounded-2xl bg-surface dark:bg-dark-card border-2 border-primary/10 dark:border-dark-border hover:border-primary dark:hover:border-secondary hover:shadow-elevated transition-all duration-300 p-8 flex flex-col justify-between group">
              <div>
                <div className="w-14 h-14 rounded-2xl bg-primary dark:bg-dark-elevated text-white flex items-center justify-center mb-6 shadow-md group-hover:scale-105 transition-transform border border-transparent dark:border-dark-border">
                  <Utensils className="w-7 h-7 text-accent" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-primary dark:text-secondary bg-primary/10 dark:bg-secondary/20 px-2.5 py-1 rounded-md">
                  Food Donors
                </span>
                <h3 className="text-2xl font-bold text-primary dark:text-dark-text font-serif mt-3 mb-2">
                  {t('landing.donorPortalTitle', 'Donor Portal')}
                </h3>
                <p className="text-sm text-charcoal/70 dark:text-dark-muted leading-relaxed mb-6">
                  {t('landing.donorPortalDesc', 'For restaurants, hotels, bakeries, caterers, and wedding halls with surplus fresh food.')}
                </p>

                <ul className="space-y-2.5 text-xs text-charcoal/80 dark:text-dark-text mb-8">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>{t('landing.donorFeature1', 'Post surplus meals with quantity, photo & expiry deadline')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>{t('landing.donorFeature2', 'Instant smart matching with verified nearby NGOs')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>{t('landing.donorFeature3', 'Real-time volunteer pickup tracking & impact certificates')}</span>
                  </li>
                </ul>
              </div>

              <Link
                to="/register?role=donor"
                className="w-full py-3.5 px-4 rounded-xl bg-primary hover:bg-primary-700 dark:bg-secondary dark:hover:bg-secondary-dark text-white font-bold text-sm text-center shadow-soft hover:shadow-elevated transition-all flex items-center justify-center gap-2"
              >
                <span>{t('landing.continueAsDonor', 'Continue as Donor')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Card B: NGO PORTAL */}
            <div className="relative rounded-2xl bg-surface dark:bg-dark-card border-2 border-emerald/30 dark:border-emerald/40 hover:border-emerald hover:shadow-elevated transition-all duration-300 p-8 flex flex-col justify-between group">
              <div className="absolute -top-3 right-6 bg-emerald text-white text-[11px] font-bold px-3 py-0.5 rounded-full uppercase tracking-wider shadow">
                Direct Distribution
              </div>
              <div>
                <div className="w-14 h-14 rounded-2xl bg-emerald text-white flex items-center justify-center mb-6 shadow-md group-hover:scale-105 transition-transform">
                  <Building2 className="w-7 h-7" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-dark dark:text-emerald-light bg-emerald/10 dark:bg-emerald/20 px-2.5 py-1 rounded-md">
                  Community NGOs
                </span>
                <h3 className="text-2xl font-bold text-primary dark:text-dark-text font-serif mt-3 mb-2">
                  {t('landing.ngoPortalTitle', 'NGO Portal')}
                </h3>
                <p className="text-sm text-charcoal/70 dark:text-dark-muted leading-relaxed mb-6">
                  {t('landing.ngoPortalDesc', 'For registered charitable trusts, orphanages, old age homes, and destitute relief shelters.')}
                </p>

                <ul className="space-y-2.5 text-xs text-charcoal/80 dark:text-dark-text mb-8">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>{t('landing.ngoFeature1', 'Automated donation match alerts matching capacity & dietary scope')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>{t('landing.ngoFeature2', 'Integrated FreshCheck AI visual inspection review')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>{t('landing.ngoFeature3', 'Live volunteer transit ETA tracking & inventory logs')}</span>
                  </li>
                </ul>
              </div>

              <Link
                to="/register?role=ngo"
                className="w-full py-3.5 px-4 rounded-xl bg-emerald hover:bg-emerald-dark text-white font-bold text-sm text-center shadow-soft hover:shadow-elevated transition-all flex items-center justify-center gap-2"
              >
                <span>{t('landing.registerNgo', 'Register Your NGO')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Card C: VOLUNTEER PORTAL */}
            <div className="relative rounded-2xl bg-surface dark:bg-dark-card border-2 border-secondary/30 dark:border-secondary/40 hover:border-secondary hover:shadow-elevated transition-all duration-300 p-8 flex flex-col justify-between group">
              <div>
                <div className="w-14 h-14 rounded-2xl bg-secondary text-white flex items-center justify-center mb-6 shadow-md group-hover:scale-105 transition-transform">
                  <Truck className="w-7 h-7" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-secondary bg-secondary/10 dark:bg-secondary/20 px-2.5 py-1 rounded-md">
                  Rescue Volunteers
                </span>
                <h3 className="text-2xl font-bold text-primary dark:text-dark-text font-serif mt-3 mb-2">
                  {t('landing.volunteerPortalTitle', 'Volunteer Portal')}
                </h3>
                <p className="text-sm text-charcoal/70 dark:text-dark-muted leading-relaxed mb-6">
                  {t('landing.volunteerPortalDesc', 'For civic-minded individuals, college students, and riders ready to transport surplus meals.')}
                </p>

                <ul className="space-y-2.5 text-xs text-charcoal/80 dark:text-dark-text mb-8">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>{t('landing.volunteerFeature1', 'Accept local food rescue pickup and delivery tasks')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>{t('landing.volunteerFeature2', 'Optimized GPS routing between donors and shelter homes')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>{t('landing.volunteerFeature3', 'Secure QR code & PIN delivery verification workflow')}</span>
                  </li>
                </ul>
              </div>

              <Link
                to="/register?role=volunteer"
                className="w-full py-3.5 px-4 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-sm text-center shadow-coral hover:shadow-elevated transition-all flex items-center justify-center gap-2"
              >
                <span>{t('landing.becomeVolunteer', 'Become a Volunteer')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS IN THREE STEPS */}
      <section id="how-it-works" className="py-20 bg-surface dark:bg-dark-bg transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-secondary bg-secondary/10 dark:bg-secondary/20 px-3 py-1 rounded-full">
              Seamless Rescue Protocol
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-primary dark:text-dark-text font-serif mt-3">
              {t('landing.howItWorksTitle', 'How AnnaSetu Works')}
            </h2>
            <p className="text-base text-charcoal/70 dark:text-dark-muted mt-2">
              {t('landing.howItWorksSubtitle', 'A fast, transparent 4-step pipeline turning surplus into sustenance.')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {/* Step 1 */}
            <div className="bg-white dark:bg-dark-card p-8 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft dark:shadow-dark-soft relative">
              <div className="w-12 h-12 rounded-xl bg-primary dark:bg-secondary text-white flex items-center justify-center font-bold text-xl font-serif mb-6">
                1
              </div>
              <h3 className="text-xl font-bold text-primary dark:text-dark-text font-serif mb-3">
                {t('landing.step1Title', '1. Post Surplus Food')}
              </h3>
              <p className="text-sm text-charcoal/70 dark:text-dark-muted leading-relaxed">
                {t('landing.step1Desc', 'Donors enter surplus food quantity, location, and run FreshCheck AI visual screening.')}
              </p>
              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-dark-border flex items-center gap-2 text-xs font-semibold text-primary dark:text-secondary">
                <Clock className="w-4 h-4 text-secondary" />
                <span>Takes less than 60 seconds</span>
              </div>
            </div>

            {/* Step 2 */}
            <div className="bg-white dark:bg-dark-card p-8 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft dark:shadow-dark-soft relative">
              <div className="w-12 h-12 rounded-xl bg-secondary text-white flex items-center justify-center font-bold text-xl font-serif mb-6">
                2
              </div>
              <h3 className="text-xl font-bold text-primary dark:text-dark-text font-serif mb-3">
                {t('landing.step2Title', '2. Smart NGO Matching')}
              </h3>
              <p className="text-sm text-charcoal/70 dark:text-dark-muted leading-relaxed">
                {t('landing.step2Desc', 'Our algorithm matches local NGOs based on proximity, cold storage, and daily capacity.')}
              </p>
              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-dark-border flex items-center gap-2 text-xs font-semibold text-secondary">
                <Sparkles className="w-4 h-4" />
                <span>Weighted GIS Scoring</span>
              </div>
            </div>

            {/* Step 3 */}
            <div className="bg-white dark:bg-dark-card p-8 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft dark:shadow-dark-soft relative">
              <div className="w-12 h-12 rounded-xl bg-emerald text-white flex items-center justify-center font-bold text-xl font-serif mb-6">
                3
              </div>
              <h3 className="text-xl font-bold text-primary dark:text-dark-text font-serif mb-3">
                {t('landing.step3Title', '3. Volunteer Dispatch')}
              </h3>
              <p className="text-sm text-charcoal/70 dark:text-dark-muted leading-relaxed">
                {t('landing.step3Desc', 'Nearby volunteers receive turn-by-turn routing to collect packed meals safely.')}
              </p>
              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-dark-border flex items-center gap-2 text-xs font-semibold text-emerald">
                <ShieldCheck className="w-4 h-4" />
                <span>Verified Delivery</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. INTERACTIVE KARNATAKA MAP CALLOUT */}
      <section className="py-16 bg-primary dark:bg-dark-surface text-white overflow-hidden relative transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-accent bg-accent/15 px-3 py-1 rounded-full border border-accent/20">
                Interactive GIS Locator
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold font-serif">
                Explore Registered NGOs Across Karnataka & Bagalkote
              </h2>
              <p className="text-sm sm:text-base text-gray-300 dark:text-dark-muted leading-relaxed">
                Our live interactive map gives complete visibility into verified food rescue centers,
                cold storage facilities, donors, and available volunteers in Bagalkote, Jamkhandi, Badami,
                Mudhol, Ilkal, and across Karnataka.
              </p>
              <div className="pt-2 flex flex-wrap gap-4">
                <Link
                  to="/map"
                  className="px-6 py-3 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-sm shadow-coral transition-all flex items-center gap-2"
                >
                  <MapPin className="w-4 h-4" />
                  <span>Open Full Karnataka Map</span>
                </Link>
                <Link
                  to="/explore-ngos"
                  className="px-6 py-3 rounded-xl bg-white/10 dark:bg-dark-card hover:bg-white/20 dark:hover:bg-dark-elevated text-white font-bold text-sm transition-all border border-transparent dark:border-dark-border"
                >
                  <span>Browse NGO Directory</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white/5 dark:bg-dark-card/60 p-6 rounded-3xl border border-white/10 dark:border-dark-border backdrop-blur-md">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-gray-300 border-b border-white/10 dark:border-dark-border pb-2">
                  <span className="font-semibold text-white">Bagalkote Focus Zone</span>
                  <span className="text-emerald">Live Database</span>
                </div>
                <div className="space-y-2 text-xs">
                  {(bagalkoteTownCounts.length > 0
                    ? bagalkoteTownCounts
                    : [
                        { town: 'Bagalkote', ngos: 0 },
                        { town: 'Jamkhandi', ngos: 0 },
                        { town: 'Badami', ngos: 0 },
                        { town: 'Ilkal', ngos: 0 },
                      ]
                  ).map((item) => (
                    <div
                      key={item.town}
                      className="flex justify-between p-2 rounded-lg bg-white/5 dark:bg-dark-elevated"
                    >
                      <span className="font-medium text-gray-200">{item.town} Hub</span>
                      <span className="text-accent">
                        {item.ngos} {item.ngos === 1 ? 'Verified NGO' : 'Verified NGOs'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. ABOUT & CONTACT SECTIONS */}
      <section id="about" className="py-20 bg-white dark:bg-dark-bg transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-secondary bg-secondary/10 dark:bg-secondary/20 px-3 py-1 rounded-full">
                Our Purpose
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-primary dark:text-dark-text font-serif mt-3 mb-4">
                Pioneering Zero Food Waste in Karnataka
              </h2>
              <p className="text-charcoal/80 dark:text-dark-muted leading-relaxed text-sm sm:text-base mb-4">
                Every single day, thousands of kilograms of wholesome, freshly prepared food from weddings,
                restaurants, and banquets is discarded, while vulnerable families and children in nearby slums
                face hunger.
              </p>
              <p className="text-charcoal/80 dark:text-dark-muted leading-relaxed text-sm sm:text-base mb-6">
                AnnaSetu bridges this critical logistical gap with a purpose-built smart platform that pairs
                surplus meals with verified community NGOs, calculating routes and mobilizing local volunteers
                within minutes.
              </p>
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-surface dark:bg-dark-card border border-gray-100 dark:border-dark-border">
                  <div className="text-2xl font-bold text-primary dark:text-dark-text font-serif">100%</div>
                  <div className="text-xs text-charcoal/60 dark:text-dark-muted mt-0.5">Verified NGO network</div>
                </div>
                <div className="p-4 rounded-xl bg-surface dark:bg-dark-card border border-gray-100 dark:border-dark-border">
                  <div className="text-2xl font-bold text-secondary font-serif">&lt; 90 min</div>
                  <div className="text-xs text-charcoal/60 dark:text-dark-muted mt-0.5">Average rescue speed</div>
                </div>
              </div>
            </div>

            <div id="contact" className="bg-surface dark:bg-dark-card p-8 sm:p-10 rounded-3xl border border-charcoal/10 dark:border-dark-border shadow-soft dark:shadow-dark-soft">
              <h3 className="text-2xl font-bold text-primary dark:text-dark-text font-serif mb-2">
                Have Surplus Food Right Now?
              </h3>
              <p className="text-sm text-charcoal/70 dark:text-dark-muted mb-6">
                Contact our district rapid food rescue coordination cell or post directly on the portal.
              </p>

              <div className="space-y-4 text-sm">
                <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white dark:bg-dark-elevated border border-gray-100 dark:border-dark-border">
                  <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center text-secondary">
                    <PhoneCall className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs text-charcoal/60 dark:text-dark-muted font-medium">Bagalkote Control Desk</div>
                    <div className="font-bold text-primary dark:text-dark-text">+91 8354 220011</div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white dark:bg-dark-elevated border border-gray-100 dark:border-dark-border">
                  <div className="w-10 h-10 rounded-lg bg-emerald/10 flex items-center justify-center text-emerald">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs text-charcoal/60 dark:text-dark-muted font-medium">Head Office</div>
                    <div className="font-bold text-primary dark:text-dark-text">Navanagar Sector 25, Bagalkote, Karnataka - 587103</div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-gray-200 dark:border-dark-border">
                <button
                  type="button"
                  onClick={handleDonateFoodClick}
                  className="w-full py-3.5 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-sm shadow-coral transition-all"
                >
                  Post Food Donation Now
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
