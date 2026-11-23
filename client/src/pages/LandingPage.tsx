import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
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
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    total_food_rescued_kg: 0,
    meals_delivered: 0,
    active_donors: 0,
    partner_ngos: 0,
    active_volunteers: 0,
  });

  useEffect(() => {
    api
      .getLandingStats()
      .then(data => {
        if (data) setStats(data);
      })
      .catch(() => {
        // Fallback stats already in state
      });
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
    <div className="min-h-screen bg-surface">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden pt-8 pb-20 md:pt-16 md:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Column: Headlines & CTA */}
            <div className="lg:col-span-7 space-y-6 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/10 border border-secondary/20 text-secondary text-xs font-semibold tracking-wide">
                <Sparkles className="w-3.5 h-3.5 text-secondary" />
                <span>Karnataka’s Smart Food Redistribution Network</span>
              </div>

              <h1 className="font-serif font-extrabold text-4xl sm:text-5xl lg:text-6xl text-primary leading-[1.1] tracking-tight">
                Good Food Deserves a <span className="text-secondary italic">Second Chance.</span>
              </h1>

              <p className="text-lg sm:text-xl text-charcoal/80 font-normal leading-relaxed max-w-2xl">
                Connecting surplus food with communities in need through smart technology,
                local NGOs, and dedicated volunteers across Bagalkote and Karnataka.
              </p>

              {/* CTAs */}
              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={handleDonateFoodClick}
                  className="px-6 py-3.5 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-sm shadow-coral hover:shadow-elevated transition-all flex items-center justify-center gap-2 group"
                >
                  <Utensils className="w-4 h-4 text-accent-light" />
                  <span>Donate Food</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>

                <Link
                  to="/freshcheck"
                  className="px-5 py-3.5 rounded-xl bg-white border border-secondary/30 hover:border-secondary hover:bg-surface text-primary font-bold text-sm shadow-soft transition-all flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-secondary animate-pulse" />
                  <span>FreshCheck AI</span>
                </Link>

                <button
                  type="button"
                  onClick={handleJoinVolunteerClick}
                  className="px-6 py-3.5 rounded-xl bg-primary hover:bg-primary-700 text-white font-bold text-sm shadow-soft hover:shadow-elevated transition-all flex items-center justify-center gap-2"
                >
                  <Truck className="w-4 h-4 text-secondary" />
                  <span>Join as Volunteer</span>
                </button>
              </div>

              {/* Focus Badge */}
              <div className="pt-4 flex items-center gap-3 text-xs text-charcoal/70">
                <div className="flex -space-x-2">
                  <span className="w-7 h-7 rounded-full bg-emerald text-white flex items-center justify-center font-bold text-[10px] border-2 border-surface">
                    BGK
                  </span>
                  <span className="w-7 h-7 rounded-full bg-secondary text-white flex items-center justify-center font-bold text-[10px] border-2 border-surface">
                    JMK
                  </span>
                  <span className="w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center font-bold text-[10px] border-2 border-surface">
                    BDM
                  </span>
                </div>
                <span>
                  Active cluster in <strong>Bagalkote, Jamkhandi, Badami, Mudhol, Ilkal</strong> & surrounding taluks
                </span>
              </div>
            </div>

            {/* Right Column: Hero Graphic with Floating Cards */}
            <div className="lg:col-span-5 relative">
              <div className="relative mx-auto max-w-md lg:max-w-none">
                {/* Main Image with rounded border */}
                <div className="overflow-hidden rounded-3xl border-4 border-white shadow-2xl relative aspect-[4/3] bg-primary">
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
                <div className="absolute -top-6 -left-6 bg-white/95 backdrop-blur-md p-4 rounded-2xl shadow-elevated border border-gray-100 flex items-center gap-3.5 animate-in slide-in-from-left duration-300">
                  <div className="w-12 h-12 rounded-xl bg-secondary/15 flex items-center justify-center text-secondary">
                    <Heart className="w-6 h-6 fill-secondary" />
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-primary font-serif">
                      {stats.meals_delivered.toLocaleString()}+
                    </div>
                    <div className="text-xs font-medium text-charcoal/60">Meals Delivered</div>
                  </div>
                </div>

                {/* Floating Card 2: Food Rescued */}
                <div className="absolute -bottom-6 -right-6 bg-white/95 backdrop-blur-md p-4 rounded-2xl shadow-elevated border border-gray-100 flex items-center gap-3.5 animate-in slide-in-from-right duration-300">
                  <div className="w-12 h-12 rounded-xl bg-emerald/15 flex items-center justify-center text-emerald">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-2xl font-extrabold text-primary font-serif">
                      {stats.total_food_rescued_kg.toLocaleString()} kg
                    </div>
                    <div className="text-xs font-medium text-charcoal/60">Food Rescued Safely</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Key Metrics Bar */}
          <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 bg-white rounded-2xl p-6 sm:p-8 shadow-soft border border-charcoal/5">
            <div className="text-center sm:text-left sm:border-r border-charcoal/10 pr-4">
              <p className="text-3xl sm:text-4xl font-extrabold text-primary font-serif">
                {stats.total_food_rescued_kg.toLocaleString()} kg
              </p>
              <p className="text-xs sm:text-sm text-charcoal/70 font-medium mt-1">
                Total Food Rescued
              </p>
            </div>
            <div className="text-center sm:text-left sm:border-r border-charcoal/10 pr-4">
              <p className="text-3xl sm:text-4xl font-extrabold text-secondary font-serif">
                {stats.meals_delivered.toLocaleString()}+
              </p>
              <p className="text-xs sm:text-sm text-charcoal/70 font-medium mt-1">
                Meals Delivered
              </p>
            </div>
            <div className="text-center sm:text-left sm:border-r border-charcoal/10 pr-4">
              <p className="text-3xl sm:text-4xl font-extrabold text-primary font-serif">
                {stats.active_donors}
              </p>
              <p className="text-xs sm:text-sm text-charcoal/70 font-medium mt-1">
                Active Food Donors
              </p>
            </div>
            <div className="text-center sm:text-left">
              <p className="text-3xl sm:text-4xl font-extrabold text-emerald font-serif">
                {stats.partner_ngos}
              </p>
              <p className="text-xs sm:text-sm text-charcoal/70 font-medium mt-1">
                Partner Registered NGOs
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. THREE MAIN USER REGISTRATION CARDS */}
      <section className="py-16 bg-white border-y border-charcoal/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-secondary bg-secondary/10 px-3 py-1 rounded-full">
              Get Started with AnnaSetu
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-primary font-serif mt-3">
              Choose Your Role & Join the Movement
            </h2>
            <p className="text-base text-charcoal/70 mt-2">
              Select your organization or personal profile to enter your dedicated management portal.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Card A: DONOR PORTAL */}
            <div className="relative rounded-2xl bg-surface border-2 border-primary/10 hover:border-primary hover:shadow-elevated transition-all duration-300 p-8 flex flex-col justify-between group">
              <div>
                <div className="w-14 h-14 rounded-2xl bg-primary text-white flex items-center justify-center mb-6 shadow-md group-hover:scale-105 transition-transform">
                  <Utensils className="w-7 h-7 text-accent" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-primary bg-primary/10 px-2.5 py-1 rounded-md">
                  Food Donors
                </span>
                <h3 className="text-2xl font-bold text-primary font-serif mt-3 mb-2">
                  Donor Portal
                </h3>
                <p className="text-sm text-charcoal/70 leading-relaxed mb-6">
                  For restaurants, hotels, bakeries, caterers, and wedding halls with surplus fresh food.
                </p>

                <ul className="space-y-2.5 text-xs text-charcoal/80 mb-8">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>Post surplus meals with quantity, photo & expiry deadline</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>Instant smart matching with verified nearby NGOs</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>Real-time volunteer pickup tracking & impact history</span>
                  </li>
                </ul>
              </div>

              <Link
                to="/register?role=donor"
                className="w-full py-3.5 px-4 rounded-xl bg-primary hover:bg-primary-700 text-white font-bold text-sm text-center shadow-soft hover:shadow-elevated transition-all flex items-center justify-center gap-2 group-hover:bg-primary-900"
              >
                <span>Continue as Donor</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Card B: NGO PORTAL */}
            <div className="relative rounded-2xl bg-surface border-2 border-emerald/30 hover:border-emerald hover:shadow-elevated transition-all duration-300 p-8 flex flex-col justify-between group">
              <div className="absolute -top-3 right-6 bg-emerald text-white text-[11px] font-bold px-3 py-0.5 rounded-full uppercase tracking-wider shadow">
                Direct Distribution
              </div>
              <div>
                <div className="w-14 h-14 rounded-2xl bg-emerald text-white flex items-center justify-center mb-6 shadow-md group-hover:scale-105 transition-transform">
                  <Building2 className="w-7 h-7" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-dark bg-emerald/10 px-2.5 py-1 rounded-md">
                  Community NGOs
                </span>
                <h3 className="text-2xl font-bold text-primary font-serif mt-3 mb-2">
                  NGO Portal
                </h3>
                <p className="text-sm text-charcoal/70 leading-relaxed mb-6">
                  For registered charitable trusts, orphanages, old age homes, and destitute relief shelters.
                </p>

                <ul className="space-y-2.5 text-xs text-charcoal/80 mb-8">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>Set food storage capacity and refrigeration preferences</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>Receive and accept smart matched surplus food requests</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>Automatic volunteer assignment and verification receipt</span>
                  </li>
                </ul>
              </div>

              <Link
                to="/register?role=ngo"
                className="w-full py-3.5 px-4 rounded-xl bg-emerald hover:bg-emerald-dark text-white font-bold text-sm text-center shadow-soft hover:shadow-elevated transition-all flex items-center justify-center gap-2"
              >
                <span>Continue as NGO</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Card C: VOLUNTEER PORTAL */}
            <div className="relative rounded-2xl bg-surface border-2 border-secondary/30 hover:border-secondary hover:shadow-elevated transition-all duration-300 p-8 flex flex-col justify-between group">
              <div>
                <div className="w-14 h-14 rounded-2xl bg-secondary text-white flex items-center justify-center mb-6 shadow-md group-hover:scale-105 transition-transform">
                  <Truck className="w-7 h-7" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-secondary bg-secondary/10 px-2.5 py-1 rounded-md">
                  Rescue Volunteers
                </span>
                <h3 className="text-2xl font-bold text-primary font-serif mt-3 mb-2">
                  Volunteer Portal
                </h3>
                <p className="text-sm text-charcoal/70 leading-relaxed mb-6">
                  For community youth, students, and citizens willing to transport food safely.
                </p>

                <ul className="space-y-2.5 text-xs text-charcoal/80 mb-8">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>View nearby pickup tasks with interactive route map & time</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>Single-tap task acceptance & device GPS navigation</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-0.5" />
                    <span>Earn ratings, volunteer certificates & delivery track record</span>
                  </li>
                </ul>
              </div>

              <Link
                to="/register?role=volunteer"
                className="w-full py-3.5 px-4 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-sm text-center shadow-coral hover:shadow-elevated transition-all flex items-center justify-center gap-2"
              >
                <span>Continue as Volunteer</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS IN THREE STEPS */}
      <section id="how-it-works" className="py-20 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-secondary bg-secondary/10 px-3 py-1 rounded-full">
              Seamless Rescue Protocol
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-primary font-serif mt-3">
              How AnnaSetu Works in 3 Steps
            </h2>
            <p className="text-base text-charcoal/70 mt-2">
              From surplus kitchen pots to hungry plates in under 90 minutes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {/* Step 1 */}
            <div className="bg-white p-8 rounded-2xl border border-charcoal/5 shadow-soft relative">
              <div className="w-12 h-12 rounded-xl bg-primary text-white flex items-center justify-center font-bold text-xl font-serif mb-6">
                1
              </div>
              <h3 className="text-xl font-bold text-primary font-serif mb-3">
                Donor Posts Surplus Food
              </h3>
              <p className="text-sm text-charcoal/70 leading-relaxed">
                Restaurants, caterers, or event hosts log in and list surplus cooked or packaged meals
                specifying quantity, preparation time, expiry deadline, and pickup location.
              </p>
              <div className="mt-4 pt-4 border-t border-gray-100 flex items-center gap-2 text-xs font-semibold text-primary">
                <Clock className="w-4 h-4 text-secondary" />
                <span>Takes less than 60 seconds</span>
              </div>
            </div>

            {/* Step 2 */}
            <div className="bg-white p-8 rounded-2xl border border-charcoal/5 shadow-soft relative">
              <div className="w-12 h-12 rounded-xl bg-secondary text-white flex items-center justify-center font-bold text-xl font-serif mb-6">
                2
              </div>
              <h3 className="text-xl font-bold text-primary font-serif mb-3">
                Smart Algorithm Matches NGO
              </h3>
              <p className="text-sm text-charcoal/70 leading-relaxed">
                Our weighted matching engine calculates distance, NGO storage capacity, food category,
                and expiry urgency, automatically routing requests to the nearest suitable NGO.
              </p>
              <div className="mt-4 pt-4 border-t border-gray-100 flex items-center gap-2 text-xs font-semibold text-secondary">
                <Sparkles className="w-4 h-4" />
                <span>Weighted GIS Scoring</span>
              </div>
            </div>

            {/* Step 3 */}
            <div className="bg-white p-8 rounded-2xl border border-charcoal/5 shadow-soft relative">
              <div className="w-12 h-12 rounded-xl bg-emerald text-white flex items-center justify-center font-bold text-xl font-serif mb-6">
                3
              </div>
              <h3 className="text-xl font-bold text-primary font-serif mb-3">
                Volunteer Picks Up & Delivers
              </h3>
              <p className="text-sm text-charcoal/70 leading-relaxed">
                When the NGO accepts, nearby active volunteers receive the task with turn-by-turn OSRM
                routes, inspect the food condition, and transport it safely to the community shelter.
              </p>
              <div className="mt-4 pt-4 border-t border-gray-100 flex items-center gap-2 text-xs font-semibold text-emerald">
                <ShieldCheck className="w-4 h-4" />
                <span>Verified OTP Delivery</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. INTERACTIVE KARNATAKA MAP CALLOUT */}
      <section className="py-16 bg-primary text-white overflow-hidden relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-accent bg-accent/15 px-3 py-1 rounded-full border border-accent/20">
                Interactive GIS Locator
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold font-serif">
                Explore Registered NGOs Across Karnataka & Bagalkote
              </h2>
              <p className="text-sm sm:text-base text-gray-300 leading-relaxed">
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
                  className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm transition-all"
                >
                  <span>Browse NGO Directory</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white/5 p-6 rounded-3xl border border-white/10 backdrop-blur-md">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-gray-300 border-b border-white/10 pb-2">
                  <span className="font-semibold text-white">Bagalkote Focus Zone</span>
                  <span className="text-emerald">Live Database</span>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between p-2 rounded-lg bg-white/5">
                    <span className="font-medium text-gray-200">Bagalkote City & Navanagar</span>
                    <span className="text-accent">2 Active NGOs</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-white/5">
                    <span className="font-medium text-gray-200">Badami Chalukya Belt</span>
                    <span className="text-accent">1 Active NGO</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-white/5">
                    <span className="font-medium text-gray-200">Jamkhandi Rural Network</span>
                    <span className="text-accent">1 Active NGO</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-white/5">
                    <span className="font-medium text-gray-200">Ilkal Weavers Outreach</span>
                    <span className="text-accent">1 Active NGO</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. ABOUT & CONTACT SECTIONS */}
      <section id="about" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-secondary bg-secondary/10 px-3 py-1 rounded-full">
                Our Purpose
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-primary font-serif mt-3 mb-4">
                Pioneering Zero Food Waste in Karnataka
              </h2>
              <p className="text-charcoal/80 leading-relaxed text-sm sm:text-base mb-4">
                Every single day, thousands of kilograms of wholesome, freshly prepared food from weddings,
                restaurants, and banquets is discarded, while vulnerable families and children in nearby slums
                face hunger.
              </p>
              <p className="text-charcoal/80 leading-relaxed text-sm sm:text-base mb-6">
                AnnaSetu bridges this critical logistical gap with a purpose-built smart platform that pairs
                surplus meals with verified community NGOs, calculating routes and mobilizing local volunteers
                within minutes.
              </p>
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-surface border border-gray-100">
                  <div className="text-2xl font-bold text-primary font-serif">100%</div>
                  <div className="text-xs text-charcoal/60 mt-0.5">Verified NGO network</div>
                </div>
                <div className="p-4 rounded-xl bg-surface border border-gray-100">
                  <div className="text-2xl font-bold text-secondary font-serif">&lt; 90 min</div>
                  <div className="text-xs text-charcoal/60 mt-0.5">Average rescue speed</div>
                </div>
              </div>
            </div>

            <div id="contact" className="bg-surface p-8 sm:p-10 rounded-3xl border border-charcoal/10 shadow-soft">
              <h3 className="text-2xl font-bold text-primary font-serif mb-2">
                Have Surplus Food Right Now?
              </h3>
              <p className="text-sm text-charcoal/70 mb-6">
                Contact our district rapid food rescue coordination cell or post directly on the portal.
              </p>

              <div className="space-y-4 text-sm">
                <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-gray-100">
                  <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center text-secondary">
                    <PhoneCall className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs text-charcoal/60 font-medium">Bagalkote Control Desk</div>
                    <div className="font-bold text-primary">+91 8354 220011</div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white border border-gray-100">
                  <div className="w-10 h-10 rounded-lg bg-emerald/10 flex items-center justify-center text-emerald">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs text-charcoal/60 font-medium">Head Office</div>
                    <div className="font-bold text-primary">Navanagar Sector 25, Bagalkote, Karnataka - 587103</div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-gray-200">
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
