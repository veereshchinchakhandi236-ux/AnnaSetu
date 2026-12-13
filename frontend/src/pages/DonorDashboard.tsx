import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useNotifications } from '../contexts/NotificationContext';
import { api, getApiUrl, getAssetUrl } from '../services/api';
import { Donation, NGOProfile, MatchScoreResult, FoodQualityAssessment } from '../types';
import { StatusBadge, UrgencyBadge, VegIndicator } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { TrackingModal } from '../components/qr/TrackingModal';
import { DeliveryStatusChip, DeliveryTimelineModal } from '../components/backup/DeliveryStatusTimeline';
import { CertificateModal, CertificateData } from '../components/certificate/CertificateModal';
import {
  Utensils,
  PlusCircle,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Phone,
  Building2,
  Calendar,
  Layers,
  ArrowRight,
  TrendingUp,
  Heart,
  Loader2,
  Search,
  Award,
  Download,
  Printer,
  Share2,
  ExternalLink,
  ShieldCheck,
  Check,
  Eye,
  HelpCircle,
  AlertOctagon,
  UploadCloud,
  Camera,
  FileCheck2,
  QrCode,
  Navigation,
} from 'lucide-react';

export const DonorDashboard: React.FC = () => {
  const { user, profile } = useAuth();
  const { t, formatDate, formatNumber } = useLanguage();
  const { lastBackupUpdate } = useNotifications();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'certificates' ? 'certificates' : 'donations';
  const [activeTab, setActiveTab] = useState<'donations' | 'certificates'>(initialTab);

  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Certificate State
  const [certificates, setCertificates] = useState<CertificateData[]>([]);
  const [certificateStats, setCertificateStats] = useState<any>(null);
  const [selectedCertificate, setSelectedCertificate] = useState<CertificateData | null>(null);
  const [copiedCertId, setCopiedCertId] = useState<string | null>(null);
  const [trackingDonationId, setTrackingDonationId] = useState<string | null>(null);
  const [deliveryTimelineDonation, setDeliveryTimelineDonation] = useState<{ id: string; name: string } | null>(null);

  // New Donation Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [postSuccess, setPostSuccess] = useState<string | null>(null);

  // Form State
  const [foodName, setFoodName] = useState('');
  const [foodCategory, setFoodCategory] = useState('cooked_meals');
  const [quantityKg, setQuantityKg] = useState('25');
  const [mealsCount, setMealsCount] = useState('60');
  const [isVegetarian, setIsVegetarian] = useState(true);
  const [prepTime, setPrepTime] = useState(new Date().toISOString().slice(0, 16));
  const [pickupDeadline, setPickupDeadline] = useState(
    new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 16)
  );
  const [expiryTime, setExpiryTime] = useState(
    new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 16)
  );
  const [pickupAddress, setPickupAddress] = useState(
    profile && 'address' in profile ? (profile as any).address : 'Navanagar Sector 25, Bagalkote'
  );
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);

  // FreshCheck AI State
  const [freshCheckAssessment, setFreshCheckAssessment] = useState<FoodQualityAssessment | null>(null);
  const [analyzingFood, setAnalyzingFood] = useState(false);
  const [warningConfirmed, setWarningConfirmed] = useState(false);
  const [viewingQualityModal, setViewingQualityModal] = useState<FoodQualityAssessment | null>(null);

  // Smart Matches Modal for a donation
  const [matchesModalOpen, setMatchesModalOpen] = useState(false);
  const [activeMatches, setActiveMatches] = useState<MatchScoreResult[]>([]);
  const [selectedDonationForMatch, setSelectedDonationForMatch] = useState<Donation | null>(null);
  const [sendingRequest, setSendingRequest] = useState<string | null>(null);

  // Nearby NGOs modal
  const [nearbyNGOsModalOpen, setNearbyNGOsModalOpen] = useState(false);

  const fetchDashboard = async () => {
    try {
      const [data, certRes] = await Promise.all([
        api.getDonorDashboard(),
        api.getMyCertificates().catch(() => ({ certificates: [], stats: {} })),
      ]);
      setDashboardData(data);
      if (certRes) {
        setCertificates(certRes.certificates || []);
        setCertificateStats(certRes.stats || null);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load donor dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();

    // Check for prefilled donation from FreshCheck AI page
    const prefilled = sessionStorage.getItem('prefilled_food_donation');
    if (prefilled) {
      try {
        const parsed = JSON.parse(prefilled);
        sessionStorage.removeItem('prefilled_food_donation');
        setIsModalOpen(true);
        if (parsed.category) setFoodCategory(parsed.category);
        if (parsed.image_url) setImagePreviewUrl(getAssetUrl(parsed.image_url));
        if (parsed.assessment_id) {
          api
            .getFoodAssessmentById(parsed.assessment_id)
            .then((ass) => {
              setFreshCheckAssessment(ass);
              if (ass.detected_food_category) {
                const catLower = ass.detected_food_category.toLowerCase();
                if (catLower.includes('rice')) setFoodCategory('cooked_meals');
                else if (catLower.includes('bakery')) setFoodCategory('bakery');
                else if (catLower.includes('fruit') || catLower.includes('veg')) setFoodCategory('raw_produce');
                else if (catLower.includes('dairy')) setFoodCategory('dairy');
                else if (catLower.includes('pack')) setFoodCategory('packaged_food');
              }
            })
            .catch(() => {});
        }
      } catch {}
    }
  }, []);

  const handleRunFreshCheck = async () => {
    if (!imageFile) {
      alert('Please select a food photograph first.');
      return;
    }

    setAnalyzingFood(true);
    try {
      const formData = new FormData();
      formData.append('image', imageFile);

      const res = await api.analyzeFoodQuality(formData);
      setFreshCheckAssessment(res.assessment);

      // Auto-suggest category if available
      if (res.assessment.detected_food_category) {
        const catLower = res.assessment.detected_food_category.toLowerCase();
        if (catLower.includes('rice')) setFoodCategory('cooked_meals');
        else if (catLower.includes('bakery')) setFoodCategory('bakery');
        else if (catLower.includes('fruit') || catLower.includes('veg')) setFoodCategory('raw_produce');
        else if (catLower.includes('dairy')) setFoodCategory('dairy');
        else if (catLower.includes('pack')) setFoodCategory('packaged_food');
      }
    } catch (err: any) {
      alert(err.message || 'Failed to analyze food photograph.');
    } finally {
      setAnalyzingFood(false);
    }
  };

  const handlePostDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foodName || !quantityKg || !mealsCount || !pickupDeadline) {
      alert('Please fill in required fields.');
      return;
    }

    // Safety constraint: If spoilage signs are detected, require explicit human confirmation
    if (
      freshCheckAssessment &&
      freshCheckAssessment.visual_assessment === 'Possible Visible Spoilage Signs' &&
      !warningConfirmed
    ) {
      alert(
        'FreshCheck AI identified possible visible spoilage signs. Please acknowledge that you have physically inspected this food item and verified it meets safety standards before posting.'
      );
      return;
    }

    setSubmitting(true);
    setPostSuccess(null);

    try {
      const formData = new FormData();
      formData.append('food_name', foodName);
      formData.append('food_category', foodCategory);
      formData.append('quantity_kg', quantityKg);
      formData.append('meals_count', mealsCount);
      formData.append('is_vegetarian', String(isVegetarian));
      formData.append('preparation_time', new Date(prepTime).toISOString());
      formData.append('pickup_deadline', new Date(pickupDeadline).toISOString());
      formData.append('expiry_time', new Date(expiryTime).toISOString());
      formData.append('pickup_address', pickupAddress);
      formData.append('special_instructions', specialInstructions);
      if (imageFile) {
        formData.append('image', imageFile);
      }
      if (freshCheckAssessment) {
        formData.append('quality_assessment_id', freshCheckAssessment.id);
      }

      const res = await api.createDonation(formData);
      const qrNote = res.qr_tracking?.qr_code_id ? ` Unique QR ID: ${res.qr_tracking.qr_code_id}.` : '';
      setPostSuccess(`Surplus food posted! Our smart engine has notified matching nearby NGOs.${qrNote}`);
      setIsModalOpen(false);

      // Reset form
      setFoodName('');
      setSpecialInstructions('');
      setImageFile(null);
      setImagePreviewUrl(null);
      setFreshCheckAssessment(null);
      setWarningConfirmed(false);

      // Refresh dashboard
      await fetchDashboard();

      // If matches were returned, show them
      if (res.matches && res.matches.length > 0) {
        setSelectedDonationForMatch(res.donation);
        setActiveMatches(res.matches);
        setMatchesModalOpen(true);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to submit donation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewMatches = async (donation: Donation) => {
    try {
      setSelectedDonationForMatch(donation);
      const res = await api.getDonationMatches(donation.id);
      setActiveMatches(res.matches || []);
      setMatchesModalOpen(true);
    } catch (err: any) {
      alert(err.message || 'Failed to fetch matching NGOs.');
    }
  };

  const handleSendDirectRequest = async (ngoId: string) => {
    if (!selectedDonationForMatch) return;
    setSendingRequest(ngoId);
    try {
      await api.sendRequestToNGO(selectedDonationForMatch.id, ngoId);
      alert('Request sent directly to NGO successfully!');
      setMatchesModalOpen(false);
      await fetchDashboard();
    } catch (err: any) {
      alert(err.message || 'Could not send request.');
    } finally {
      setSendingRequest(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-secondary" />
      </div>
    );
  }

  const donorProfile = dashboardData?.profile || profile;
  const stats = dashboardData?.stats || {
    total_donations: 0,
    active_donations_count: 0,
    total_meals_donated: 0,
    total_food_rescued_kg: 0,
  };
  const activeDonations: Donation[] = dashboardData?.active_donations || [];
  const recentDonations: Donation[] = dashboardData?.recent_donations || [];
  const nearbyNGOs: NGOProfile[] = dashboardData?.nearby_ngos || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* 1. Header Banner */}
      <div className="bg-primary dark:bg-dark-surface rounded-3xl p-6 sm:p-8 text-white shadow-elevated relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border border-transparent dark:border-dark-border">
        <div className="space-y-2 z-10">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider bg-secondary px-2.5 py-0.5 rounded text-white">
              Food Donor Portal
            </span>
            <span className="text-xs text-gray-300">
              {donorProfile?.city || 'Bagalkote'}, Karnataka
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-serif">
            {donorProfile?.organization_name || user?.name}
          </h1>
          <p className="text-sm text-gray-300 max-w-xl">
            Manage surplus food postings, review AI match recommendations, and track volunteer pickups.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3 z-10">
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="px-5 py-3 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-sm shadow-coral transition-all flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t('donor.postFoodButton', 'Post Surplus Food')}</span>
          </button>

          <button
            type="button"
            onClick={() => setNearbyNGOsModalOpen(true)}
            className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm transition-all flex items-center gap-2"
          >
            <Building2 className="w-4 h-4 text-emerald-light" />
            <span>Find Nearby NGOs</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/map')}
            className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm transition-all flex items-center gap-2"
          >
            <MapPin className="w-4 h-4 text-accent" />
            <span>{t('nav.karnatakaMap', 'Karnataka Map')}</span>
          </button>
        </div>
      </div>

      {/* Dashboard Section Tabs */}
      <div className="flex items-center gap-3 border-b border-gray-200 dark:border-dark-border">
        <button
          type="button"
          onClick={() => setActiveTab('donations')}
          className={`pb-3 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'donations'
              ? 'border-secondary text-secondary'
              : 'border-transparent text-gray-500 dark:text-dark-muted hover:text-gray-900 dark:hover:text-dark-text'
          }`}
        >
          <Utensils className="w-4 h-4" />
          <span>{t('donor.tabDonations', 'Donations & Postings')}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('certificates')}
          className={`pb-3 text-sm font-bold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'certificates'
              ? 'border-secondary text-secondary'
              : 'border-transparent text-gray-500 dark:text-dark-muted hover:text-gray-900 dark:hover:text-dark-text'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>{t('donor.tabCertificates', 'My Impact Certificates')}</span>
          {certificates.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-secondary text-xs font-extrabold">
              {certificates.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'certificates' ? (
        <div className="space-y-6">
          {/* Certificate Impact KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
              <div className="flex items-center justify-between text-charcoal/60 dark:text-dark-muted mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Certificates Earned</span>
                <Award className="w-4 h-4 text-secondary" />
              </div>
              <div className="text-3xl font-extrabold text-primary dark:text-dark-text font-serif">
                {certificates.length}
              </div>
              <p className="text-[11px] text-emerald-dark dark:text-emerald-400 font-medium mt-1">Officially verified</p>
            </div>

            <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
              <div className="flex items-center justify-between text-charcoal/60 dark:text-dark-muted mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Completed Deliveries</span>
                <CheckCircle2 className="w-4 h-4 text-emerald" />
              </div>
              <div className="text-3xl font-extrabold text-primary dark:text-dark-text font-serif">
                {certificates.filter((c) => c.status === 'valid').length}
              </div>
              <p className="text-[11px] text-charcoal/60 dark:text-dark-muted font-medium mt-1">Confirmed by NGOs</p>
            </div>

            <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
              <div className="flex items-center justify-between text-charcoal/60 dark:text-dark-muted mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Certified Rescued</span>
                <TrendingUp className="w-4 h-4 text-accent" />
              </div>
              <div className="text-3xl font-extrabold text-secondary font-serif">
                {certificateStats?.total_food_rescued_kg || 0} kg
              </div>
              <p className="text-[11px] text-charcoal/60 dark:text-dark-muted font-medium mt-1">Zero edible waste</p>
            </div>

            <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
              <div className="flex items-center justify-between text-charcoal/60 dark:text-dark-muted mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Meals Provided</span>
                <Heart className="w-4 h-4 text-primary dark:text-dark-text" />
              </div>
              <div className="text-3xl font-extrabold text-primary dark:text-dark-text font-serif">
                ~{certificateStats?.estimated_meals_contributed || 0}
              </div>
              <p className="text-[11px] text-charcoal/60 dark:text-dark-muted font-medium mt-1">Community impact</p>
            </div>
          </div>

          {/* Certificate Cards Grid */}
          <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 border border-charcoal/5 dark:border-dark-border shadow-soft space-y-6 transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 dark:border-dark-border pb-4">
              <div>
                <h2 className="text-xl font-bold text-primary dark:text-dark-text font-serif">
                  FoodRescue Digital Impact Certificates
                </h2>
                <p className="text-xs text-charcoal/60 dark:text-dark-muted">
                  Recognizing your commitment to reducing surplus food waste and feeding communities in Karnataka
                </p>
              </div>

              <span className="text-xs text-gray-500 dark:text-dark-muted font-mono">
                {certificates.length} Verified Document{certificates.length === 1 ? '' : 's'}
              </span>
            </div>

            {certificates.length === 0 ? (
              <div className="text-center py-12 px-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-dashed border-gray-200 dark:border-dark-border space-y-3">
                <Award className="w-12 h-12 text-gray-400 dark:text-gray-600 mx-auto opacity-50" />
                <h4 className="text-sm font-bold text-charcoal dark:text-dark-text">No Impact Certificates Earned Yet</h4>
                <p className="text-xs text-charcoal/60 dark:text-dark-muted max-w-md mx-auto leading-relaxed">
                  Certificates are automatically generated when an NGO confirms the successful receipt and delivery of your surplus food donations.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('donations');
                    setIsModalOpen(true);
                  }}
                  className="px-4 py-2 bg-secondary text-white rounded-xl text-xs font-semibold hover:bg-secondary-dark shadow-xs inline-flex items-center gap-1.5"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Post Food Donation</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="p-5 rounded-2xl border-2 border-gray-100 dark:border-dark-border hover:border-secondary/40 hover:shadow-soft transition-all bg-[#FFFDF9] dark:bg-dark-elevated flex flex-col justify-between space-y-4"
                  >
                    <div>
                      {/* Top ID & Badge */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-mono font-bold text-primary dark:text-dark-text bg-surface dark:bg-dark-card px-2.5 py-1 rounded-lg border border-gray-200 dark:border-dark-border">
                          {cert.certificate_number}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            cert.status === 'valid'
                              ? 'bg-emerald/10 text-emerald-dark dark:text-emerald-400'
                              : 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-400'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" />
                          {cert.status === 'valid' ? 'Verified' : 'Revoked'}
                        </span>
                      </div>

                      <h3 className="font-bold text-sm text-primary dark:text-dark-text">{cert.food_items}</h3>
                      <p className="text-xs text-charcoal/60 dark:text-dark-muted flex items-center gap-1 mt-0.5">
                        <Building2 className="w-3.5 h-3.5 text-secondary" />
                        <span>Recipient: {cert.ngo_name}</span>
                      </p>

                      <div className="grid grid-cols-2 gap-2 mt-3 p-2.5 rounded-xl bg-surface dark:bg-dark-card text-xs border border-gray-100 dark:border-dark-border">
                        <div>
                          <span className="text-[10px] text-charcoal/50 dark:text-dark-muted block">Quantity</span>
                          <span className="font-bold text-secondary">{cert.food_quantity_kg} kg</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-charcoal/50 dark:text-dark-muted block">Impact</span>
                          <span className="font-bold text-emerald-dark dark:text-emerald-400">~{cert.estimated_meals} Meals</span>
                        </div>
                      </div>

                      <p className="text-[11px] text-charcoal/50 dark:text-dark-muted mt-2 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>Completed on {new Date(cert.completion_date).toLocaleDateString('en-IN')}</span>
                      </p>
                    </div>

                    {/* 5 Functional Action Buttons */}
                    <div className="pt-3 border-t border-gray-100 dark:border-dark-border flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedCertificate(cert)}
                        className="px-2.5 py-1.5 bg-primary hover:bg-primary/90 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
                        title="View interactive certificate"
                      >
                        <Award className="w-3 h-3" />
                        <span>View</span>
                      </button>

                      <a
                        href={getApiUrl(`/certificates/${cert.id}/pdf`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 bg-secondary hover:bg-secondary-dark text-white rounded-lg text-xs font-semibold flex items-center gap-1"
                        title="Download Vector PDF"
                      >
                        <Download className="w-3 h-3" />
                        <span>PDF</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCertificate(cert);
                          setTimeout(() => window.print(), 300);
                        }}
                        className="px-2.5 py-1.5 bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border hover:bg-gray-100 dark:hover:bg-dark-surface text-charcoal dark:text-dark-text rounded-lg text-xs font-semibold flex items-center gap-1"
                        title="Print Certificate"
                      >
                        <Printer className="w-3 h-3" />
                        <span>Print</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            `${window.location.origin}/verify-certificate?id=${cert.certificate_number}`
                          );
                          setCopiedCertId(cert.id);
                          setTimeout(() => setCopiedCertId(null), 2000);
                        }}
                        className="px-2.5 py-1.5 bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border hover:bg-gray-100 dark:hover:bg-dark-surface text-charcoal dark:text-dark-text rounded-lg text-xs font-semibold flex items-center gap-1"
                        title="Copy Verification Link"
                      >
                        {copiedCertId === cert.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald" />
                            <span className="text-emerald-dark dark:text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Share2 className="w-3 h-3" />
                            <span>Share</span>
                          </>
                        )}
                      </button>

                      <a
                        href={`/verify-certificate?id=${cert.certificate_number}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border hover:bg-gray-100 dark:hover:bg-dark-surface text-charcoal dark:text-dark-text rounded-lg text-xs font-semibold flex items-center gap-1 ml-auto"
                        title="Open verification registry"
                      >
                        <ExternalLink className="w-3 h-3 text-secondary" />
                        <span>Verify</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Success Notification */}
      {postSuccess && (
        <div className="p-4 rounded-2xl bg-emerald/10 border border-emerald/30 text-emerald-dark dark:text-emerald-400 flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald" />
            <span>{postSuccess}</span>
          </div>
          <button
            onClick={() => setPostSuccess(null)}
            className="text-xs font-bold underline ml-4 hover:opacity-80"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Key Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
          <div className="flex items-center justify-between text-charcoal/60 dark:text-dark-muted mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Meals Rescued</span>
            <Heart className="w-4 h-4 text-secondary" />
          </div>
          <div className="text-3xl font-extrabold text-primary dark:text-dark-text font-serif">
            {stats.total_meals_donated.toLocaleString()}
          </div>
          <p className="text-[11px] text-emerald-dark dark:text-emerald-400 font-medium mt-1">Directly fed local people</p>
        </div>

        <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
          <div className="flex items-center justify-between text-charcoal/60 dark:text-dark-muted mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Weight (kg)</span>
            <TrendingUp className="w-4 h-4 text-emerald" />
          </div>
          <div className="text-3xl font-extrabold text-primary dark:text-dark-text font-serif">
            {stats.total_food_rescued_kg.toLocaleString()} kg
          </div>
          <p className="text-[11px] text-charcoal/60 dark:text-dark-muted font-medium mt-1">Saved from landfill waste</p>
        </div>

        <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
          <div className="flex items-center justify-between text-charcoal/60 dark:text-dark-muted mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Postings</span>
            <Utensils className="w-4 h-4 text-accent" />
          </div>
          <div className="text-3xl font-extrabold text-secondary font-serif">
            {stats.active_donations_count}
          </div>
          <p className="text-[11px] text-charcoal/60 dark:text-dark-muted font-medium mt-1">In matching or transit</p>
        </div>

        <div className="bg-white dark:bg-dark-card p-5 rounded-2xl border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
          <div className="flex items-center justify-between text-charcoal/60 dark:text-dark-muted mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Donations</span>
            <Layers className="w-4 h-4 text-primary dark:text-dark-text" />
          </div>
          <div className="text-3xl font-extrabold text-primary dark:text-dark-text font-serif">
            {stats.total_donations}
          </div>
          <p className="text-[11px] text-charcoal/60 dark:text-dark-muted font-medium mt-1">Lifetime rescue count</p>
        </div>
      </div>

      {/* 3. Active Surplus Food Listings */}
      <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-primary dark:text-dark-text font-serif">
              Active Surplus Food Postings
            </h2>
            <p className="text-xs text-charcoal/60 dark:text-dark-muted">
              Surplus food currently awaiting NGO acceptance or volunteer pickup
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="text-xs font-bold text-secondary hover:underline flex items-center gap-1"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Post New Food</span>
          </button>
        </div>

        {activeDonations.length === 0 ? (
          <div className="text-center py-12 px-4 rounded-2xl border-2 border-dashed border-gray-200 dark:border-dark-border">
            <Utensils className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <h4 className="text-base font-bold text-primary dark:text-dark-text font-serif">No Active Surplus Food</h4>
            <p className="text-xs text-charcoal/60 dark:text-dark-muted mt-1 max-w-sm mx-auto">
              You have no active food donations at the moment. When your kitchen or event has extra meals, click below to post.
            </p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="mt-4 px-4 py-2 rounded-xl bg-secondary text-white text-xs font-bold shadow-soft"
            >
              Post Food Now
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeDonations.map(donation => (
              <div
                key={donation.id}
                className="rounded-2xl border border-gray-200 dark:border-dark-border bg-surface/50 dark:bg-dark-elevated hover:bg-white dark:hover:bg-dark-card hover:shadow-elevated transition-all p-5 flex flex-col justify-between"
              >
                <div>
                  {donation.image_url && (
                    <div className="h-36 rounded-xl overflow-hidden mb-3 bg-gray-100 dark:bg-dark-surface">
                      <img
                        src={getAssetUrl(donation.image_url)}
                        alt={donation.food_name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={donation.status} />
                      <DeliveryStatusChip status={donation.delivery_status} backupMode={donation.backup_mode} />
                      {donation.urgency_level && (
                        <UrgencyBadge urgency={donation.urgency_level} remainingMinutes={donation.remaining_minutes} />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {donation.quality_assessment && (
                        <button
                          type="button"
                          onClick={() => setViewingQualityModal(donation.quality_assessment!)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-secondary/10 text-secondary hover:bg-secondary/20 transition-colors"
                          title="View FreshCheck AI Assessment"
                        >
                          <Sparkles className="w-3 h-3 text-secondary" />
                          <span>FreshCheck</span>
                        </button>
                      )}
                      <VegIndicator isVegetarian={donation.is_vegetarian} />
                    </div>
                  </div>

                  <h3 className="font-bold text-base text-primary dark:text-dark-text mb-1 line-clamp-1">
                    {donation.food_name}
                  </h3>

                  <div className="flex items-center gap-3 text-xs text-charcoal/70 dark:text-dark-muted mb-3">
                    <span className="font-semibold text-secondary">
                      {donation.quantity_kg} kg
                    </span>
                    <span>•</span>
                    <span>~{donation.meals_count} meals</span>
                    <span>•</span>
                    <span className="capitalize">{donation.food_category.replace('_', ' ')}</span>
                  </div>

                  <div className="space-y-1.5 text-xs text-charcoal/70 dark:text-dark-muted bg-white dark:bg-dark-card p-3 rounded-xl border border-gray-100 dark:border-dark-border mb-4">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-secondary flex-shrink-0" />
                      <span>
                        Pickup Deadline:{' '}
                        <strong className="text-charcoal dark:text-dark-text">
                          {new Date(donation.pickup_deadline).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-primary dark:text-dark-text flex-shrink-0" />
                      <span className="truncate">{donation.pickup_address}</span>
                    </div>
                    {donation.accepted_ngo_name && (
                      <div className="flex items-center gap-1.5 text-emerald-dark dark:text-emerald-400 font-medium pt-1 border-t border-gray-100 dark:border-dark-border">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>Accepted by: {donation.accepted_ngo_name}</span>
                      </div>
                    )}
                    {donation.assigned_volunteer_name && (
                      <div className="flex items-center gap-1.5 text-secondary font-medium">
                        <Utensils className="w-3.5 h-3.5" />
                        <span>Volunteer: {donation.assigned_volunteer_name}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-gray-200 dark:border-dark-border">
                  <button
                    type="button"
                    onClick={() => handleViewMatches(donation)}
                    className="flex-1 py-2 px-3 rounded-xl bg-primary hover:bg-primary-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-accent" />
                    <span>View Matches</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTrackingDonationId(donation.id)}
                    className="py-2 px-3 rounded-xl bg-secondary hover:bg-secondary-dark text-white text-xs font-bold transition-colors flex items-center gap-1"
                    title="View QR Code & Timeline"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryTimelineDonation({ id: donation.id, name: donation.food_name })}
                    className="py-2 px-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-bold transition-colors"
                    title="View Delivery & Backup Timeline"
                  >
                    Delivery
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate(`/map?lat=${donation.pickup_latitude}&lon=${donation.pickup_longitude}`)}
                    className="py-2 px-3 rounded-xl bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border text-charcoal dark:text-dark-text hover:bg-surface dark:hover:bg-dark-elevated text-xs font-semibold transition-colors"
                    title="View on Map"
                  >
                    <MapPin className="w-3.5 h-3.5 text-secondary" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Donation History Table */}
      <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 border border-charcoal/5 dark:border-dark-border shadow-soft transition-colors">
        <h2 className="text-xl font-bold text-primary dark:text-dark-text font-serif mb-4">Donation History</h2>
        {recentDonations.length === 0 ? (
          <p className="text-xs text-charcoal/60 dark:text-dark-muted">No past donations recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface dark:bg-dark-elevated text-charcoal/70 dark:text-dark-muted uppercase tracking-wider font-semibold border-b border-gray-100 dark:border-dark-border">
                <tr>
                  <th className="px-4 py-3 rounded-l-xl">Food Item</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Weight / Meals</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Posted Date</th>
                  <th className="px-4 py-3 rounded-r-xl">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
                {recentDonations.map(donation => (
                  <tr key={donation.id} className="hover:bg-surface/40 dark:hover:bg-dark-elevated/40 transition-colors">
                    <td className="px-4 py-3 font-semibold text-primary dark:text-dark-text">
                      {donation.food_name}
                    </td>
                    <td className="px-4 py-3 capitalize text-charcoal dark:text-dark-text">
                      {donation.food_category.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-charcoal dark:text-dark-text">
                      <strong>{donation.quantity_kg} kg</strong> ({donation.meals_count} meals)
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={donation.status} />
                    </td>
                    <td className="px-4 py-3 text-charcoal/60 dark:text-dark-muted">
                      {new Date(donation.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleViewMatches(donation)}
                          className="text-secondary font-bold hover:underline"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => setTrackingDonationId(donation.id)}
                          className="text-primary dark:text-accent font-bold hover:underline inline-flex items-center gap-1"
                        >
                          <QrCode className="w-3 h-3" />
                          <span>QR</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </>
      )}

      {/* Interactive Certificate View Modal */}
      {selectedCertificate && (
        <CertificateModal
          certificate={selectedCertificate}
          onClose={() => setSelectedCertificate(null)}
        />
      )}

      {/* ================= MODAL: Post Surplus Food ================= */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Post Surplus Food Donation"
        maxWidth="2xl"
      >
        <form onSubmit={handlePostDonation} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
              Food Item Name & Details *
            </label>
            <input
              type="text"
              value={foodName}
              onChange={e => setFoodName(e.target.value)}
              placeholder="e.g. Fresh Steamed Rice, Sambar, Mix Veg Curry & Chapati"
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                Category *
              </label>
              <select
                value={foodCategory}
                onChange={e => setFoodCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary bg-white dark:bg-dark-elevated text-charcoal dark:text-dark-text transition-colors"
              >
                <option value="cooked_meals">Cooked Meals</option>
                <option value="bakery">Bakery & Breads</option>
                <option value="raw_produce">Fresh Produce / Veggies</option>
                <option value="dairy">Dairy & Milk Products</option>
                <option value="packaged_food">Packaged / Dry Foods</option>
                <option value="beverages">Beverages</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                Quantity (kg) *
              </label>
              <input
                type="number"
                value={quantityKg}
                onChange={e => setQuantityKg(e.target.value)}
                min="1"
                step="0.5"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                Estimated Meals *
              </label>
              <input
                type="number"
                value={mealsCount}
                onChange={e => setMealsCount(e.target.value)}
                min="1"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary transition-colors"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 py-1">
            <span className="text-xs font-semibold text-charcoal dark:text-dark-text">Dietary Type:</span>
            <label className="flex items-center gap-1.5 cursor-pointer text-xs">
              <input
                type="radio"
                name="dietary"
                checked={isVegetarian}
                onChange={() => setIsVegetarian(true)}
                className="text-emerald focus:ring-emerald"
              />
              <span className="font-bold text-green-700 dark:text-emerald-400">100% Vegetarian</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-xs">
              <input
                type="radio"
                name="dietary"
                checked={!isVegetarian}
                onChange={() => setIsVegetarian(false)}
                className="text-red-600 focus:ring-red-600"
              />
              <span className="font-bold text-red-700 dark:text-red-400">Non-Vegetarian</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                Pickup Deadline *
              </label>
              <input
                type="datetime-local"
                value={pickupDeadline}
                onChange={e => setPickupDeadline(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated text-charcoal dark:text-dark-text text-xs focus:outline-none focus:ring-2 focus:ring-secondary/40 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                Expiry Time *
              </label>
              <input
                type="datetime-local"
                value={expiryTime}
                onChange={e => setExpiryTime(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated text-charcoal dark:text-dark-text text-xs focus:outline-none focus:ring-2 focus:ring-secondary/40 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
              Pickup Address *
            </label>
            <input
              type="text"
              value={pickupAddress}
              onChange={e => setPickupAddress(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
              Special Handling Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={specialInstructions}
              onChange={e => setSpecialInstructions(e.target.value)}
              placeholder="e.g. Packed in stainless steel hot containers; enter through kitchen rear gate."
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-elevated text-charcoal dark:text-dark-text text-xs focus:outline-none focus:ring-2 focus:ring-secondary/40 transition-colors"
            />
          </div>

          {/* FreshCheck AI Section */}
          <div className="p-4 rounded-2xl bg-surface dark:bg-dark-elevated border border-secondary/20 dark:border-secondary/30 space-y-3 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-secondary/10 dark:bg-secondary/20 flex items-center justify-center text-secondary">
                  <Sparkles className="w-4 h-4 text-secondary" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#17243A] dark:text-dark-text">
                    AI Food Condition Check – Powered by FreshCheck AI
                  </h4>
                  <p className="text-[11px] text-charcoal/60 dark:text-dark-muted">
                    Upload a food photograph to identify visible condition signs before donating
                  </p>
                </div>
              </div>

              {freshCheckAssessment && (
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    freshCheckAssessment.visual_assessment === 'No Obvious Visible Warning Signs'
                      ? 'bg-emerald/10 text-emerald-dark dark:text-emerald-400'
                      : freshCheckAssessment.visual_assessment === 'Possible Visible Spoilage Signs'
                      ? 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-400'
                      : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-400'
                  }`}
                >
                  {freshCheckAssessment.visual_assessment === 'No Obvious Visible Warning Signs'
                    ? 'No Warning Signs'
                    : freshCheckAssessment.visual_assessment === 'Possible Visible Spoilage Signs'
                    ? 'Possible Spoilage'
                    : 'Manual Check'}
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/jpg"
                onChange={(e) => {
                  const file = e.target.files ? e.target.files[0] : null;
                  setImageFile(file);
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = () => setImagePreviewUrl(reader.result as string);
                    reader.readAsDataURL(file);
                    setFreshCheckAssessment(null);
                    setWarningConfirmed(false);
                  }
                }}
                className="w-full text-xs text-charcoal dark:text-dark-muted file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-white hover:file:bg-primary-700 cursor-pointer"
              />

              {imageFile && !freshCheckAssessment && (
                <button
                  type="button"
                  disabled={analyzingFood}
                  onClick={handleRunFreshCheck}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-secondary hover:bg-secondary-dark text-white text-xs font-bold shrink-0 shadow-xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
                >
                  {analyzingFood ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Scanning...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Analyze with FreshCheck AI</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Assessment Result Inside Modal */}
            {freshCheckAssessment && (
              <div className="p-3.5 rounded-xl bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border space-y-2 text-xs transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <span className="font-bold text-[#17243A] dark:text-dark-text block">
                      {freshCheckAssessment.visual_assessment}
                    </span>
                    <span className="text-[11px] text-charcoal/60 dark:text-dark-muted">
                      Detected: <strong>{freshCheckAssessment.detected_food_category}</strong> (Confidence: {freshCheckAssessment.confidence_label})
                    </span>
                  </div>
                  {imagePreviewUrl && (
                    <img
                      src={imagePreviewUrl}
                      alt="Preview"
                      className="w-12 h-12 rounded-lg object-cover border border-gray-200 dark:border-dark-border shrink-0"
                    />
                  )}
                </div>

                {freshCheckAssessment.visible_observations.length > 0 && (
                  <ul className="text-[11px] text-charcoal/70 dark:text-dark-muted space-y-0.5 list-disc list-inside">
                    {freshCheckAssessment.visible_observations.slice(0, 2).map((obs, idx) => (
                      <li key={idx}>{obs}</li>
                    ))}
                  </ul>
                )}

                {/* Spoilage Warning Alert & Acknowledgment */}
                {freshCheckAssessment.visual_assessment === 'Possible Visible Spoilage Signs' && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-red-700 dark:text-red-400">
                      <AlertOctagon className="w-4 h-4 shrink-0" />
                      <span>Possible Spoilage Signs Detected</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      Do not donate this food if it has spoiled. If you are confident this is an imaging artifact, perform a sensory inspection (smell, touch, packaging integrity) and confirm below.
                    </p>
                    <label className="flex items-start gap-2 cursor-pointer pt-1 border-t border-red-200 dark:border-red-800">
                      <input
                        type="checkbox"
                        checked={warningConfirmed}
                        onChange={(e) => setWarningConfirmed(e.target.checked)}
                        className="mt-0.5 rounded text-red-600 focus:ring-red-500"
                      />
                      <span className="text-[11px] font-semibold text-red-900 dark:text-red-300">
                        I confirm that I have physically inspected this food, verified no spoilage, and accept responsibility under FSSAI food safety norms.
                      </span>
                    </label>
                  </div>
                )}

                <p className="text-[10px] text-charcoal/50 dark:text-dark-muted leading-tight">
                  <strong className="font-medium">Note:</strong> AI visual scan is a preliminary check. Final safety requires donor verification and NGO inspection.
                </p>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-gray-100 dark:border-dark-border flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border text-xs font-semibold text-charcoal dark:text-dark-text hover:bg-surface dark:hover:bg-dark-surface transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-secondary hover:bg-secondary-dark text-white text-xs font-bold shadow-soft flex items-center gap-1.5"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Submit & Trigger Smart Match</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* ================= MODAL: Smart Matching Engine Recommendations ================= */}
      <Modal
        isOpen={matchesModalOpen}
        onClose={() => setMatchesModalOpen(false)}
        title="Smart Matching Engine Recommendations"
        maxWidth="2xl"
      >
        <div className="space-y-4">
          {selectedDonationForMatch && (
            <div className="bg-surface dark:bg-dark-elevated p-3.5 rounded-2xl border border-gray-200 dark:border-dark-border flex items-center justify-between transition-colors">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal/60 dark:text-dark-muted">
                  Target Donation
                </span>
                <h4 className="text-sm font-bold text-primary dark:text-dark-text">
                  {selectedDonationForMatch.food_name}
                </h4>
                <p className="text-xs text-charcoal/70 dark:text-dark-muted">
                  {selectedDonationForMatch.quantity_kg} kg • ~{selectedDonationForMatch.meals_count} meals
                </p>
              </div>
              <StatusBadge status={selectedDonationForMatch.status} />
            </div>
          )}

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-charcoal/70 dark:text-dark-muted">
              Ranked Matching NGOs ({activeMatches.length} Found)
            </h4>

            {activeMatches.length === 0 ? (
              <div className="p-6 text-center text-xs text-charcoal/60 dark:text-dark-muted">
                No verified NGOs currently have capacity within radius.
              </div>
            ) : (
              activeMatches.map((match, idx) => (
                <div
                  key={match.ngo.id}
                  className="p-4 rounded-2xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card hover:border-secondary transition-all shadow-sm space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center">
                          #{idx + 1}
                        </span>
                        <h5 className="font-bold text-sm text-primary dark:text-dark-text">
                          {match.ngo.ngo_name}
                        </h5>
                        {match.ngo.has_cold_storage && (
                          <span className="text-[10px] bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 font-semibold px-2 py-0.5 rounded border border-blue-200 dark:border-blue-900">
                            Cold Storage
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-charcoal/60 dark:text-dark-muted mt-0.5">
                        {match.ngo.address || match.ngo.city} • Capacity: {match.ngo.available_capacity_kg} kg free
                      </p>
                    </div>

                    {/* Match Score Badge */}
                    <div className="text-right flex-shrink-0">
                      <div className="text-lg font-extrabold text-secondary font-serif">
                        {match.match_score}%
                      </div>
                      <div className="text-[10px] font-bold text-charcoal/50 dark:text-dark-muted uppercase">Match Score</div>
                    </div>
                  </div>

                  {/* Reasons Breakdown */}
                  <div className="bg-surface/70 dark:bg-dark-elevated p-2.5 rounded-xl space-y-1 text-[11px] text-charcoal/80 dark:text-dark-muted">
                    {match.reasons.map((r, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        <span className="text-emerald font-bold">✓</span>
                        <span>{r}</span>
                      </div>
                    ))}
                  </div>

                  {/* Directions & Request Buttons */}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMatchesModalOpen(false);
                        navigate(
                          `/map?destLat=${match.ngo.latitude}&destLng=${match.ngo.longitude}&destName=${encodeURIComponent(
                            match.ngo.ngo_name
                          )}&destType=ngo&destAddress=${encodeURIComponent(match.ngo.address || match.ngo.city || '')}`
                        );
                      }}
                      className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card text-xs font-bold text-primary dark:text-dark-text hover:bg-surface dark:hover:bg-dark-elevated flex items-center gap-1"
                    >
                      <Navigation className="w-3.5 h-3.5 text-blue-600" />
                      <span>Directions</span>
                    </button>
                    <button
                      type="button"
                      disabled={sendingRequest === match.ngo.id}
                      onClick={() => handleSendDirectRequest(match.ngo.id)}
                      className="px-4 py-1.5 rounded-xl bg-primary hover:bg-primary-700 text-white text-xs font-bold transition-all flex items-center gap-1.5"
                    >
                      {sendingRequest === match.ngo.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <>
                          <span>Send Direct Donation Request</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* ================= MODAL: Nearby NGOs Directory ================= */}
      <Modal
        isOpen={nearbyNGOsModalOpen}
        onClose={() => setNearbyNGOsModalOpen(false)}
        title="Registered NGOs in Bagalkote District"
        maxWidth="2xl"
      >
        <div className="space-y-4">
          <p className="text-xs text-charcoal/70 dark:text-dark-muted">
            Registered charitable institutions and distribution centers capable of accepting food donations.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto">
            {nearbyNGOs.map(ngo => (
              <div
                key={ngo.id}
                className="p-3.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-card hover:shadow-soft transition-all space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <h5 className="font-bold text-xs text-primary dark:text-dark-text truncate max-w-[170px]">
                    {ngo.ngo_name}
                  </h5>
                  <span className="text-[10px] font-bold text-secondary">
                    {ngo.distance_km ? `${ngo.distance_km} km` : 'Local'}
                  </span>
                </div>
                <p className="text-[11px] text-charcoal/60 dark:text-dark-muted truncate">{ngo.address}</p>
                <div className="text-[11px] flex justify-between text-charcoal/70 dark:text-dark-muted pt-1 border-t border-gray-100 dark:border-dark-border">
                  <span>Free Storage: <strong>{ngo.available_capacity_kg} kg</strong></span>
                  <span>Max: {ngo.storage_capacity_kg} kg</span>
                </div>
                <div className="text-[11px] text-emerald-dark dark:text-emerald-400 font-medium flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  <span>{ngo.contact_phone}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => {
                setNearbyNGOsModalOpen(false);
                navigate('/map');
              }}
              className="text-xs font-bold text-secondary hover:underline"
            >
              Open Full Interactive Map View →
            </button>
          </div>
        </div>
      </Modal>

      {/* ================= MODAL: FreshCheck Quality Assessment Details ================= */}
      <Modal
        isOpen={!!viewingQualityModal}
        onClose={() => setViewingQualityModal(null)}
        title="FreshCheck AI Quality Assessment"
        maxWidth="lg"
      >
        {viewingQualityModal && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden aspect-video bg-black/5 border border-gray-200 dark:border-dark-border">
              <img
                src={getAssetUrl(viewingQualityModal.image_url)}
                alt={viewingQualityModal.detected_food_category}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-3 right-3">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-sm ${
                    viewingQualityModal.visual_assessment === 'No Obvious Visible Warning Signs'
                      ? 'bg-emerald text-white'
                      : viewingQualityModal.visual_assessment === 'Possible Visible Spoilage Signs'
                      ? 'bg-red-600 text-white'
                      : 'bg-amber-500 text-white'
                  }`}
                >
                  {viewingQualityModal.visual_assessment}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-surface dark:bg-dark-elevated border border-gray-100 dark:border-dark-border">
                <span className="text-[10px] text-charcoal/50 dark:text-dark-muted block">Detected Category</span>
                <span className="font-bold text-[#17243A] dark:text-dark-text">{viewingQualityModal.detected_food_category}</span>
              </div>
              <div className="p-3 rounded-xl bg-surface dark:bg-dark-elevated border border-gray-100 dark:border-dark-border">
                <span className="text-[10px] text-charcoal/50 dark:text-dark-muted block">AI Confidence</span>
                <span className="font-bold text-[#17243A] dark:text-dark-text">{viewingQualityModal.confidence_label}</span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <span className="font-bold text-[#17243A] dark:text-dark-text block">Visual Observations:</span>
              <ul className="list-disc list-inside space-y-1 text-charcoal/70 dark:text-dark-muted bg-surface dark:bg-dark-elevated p-3 rounded-xl border border-gray-100 dark:border-dark-border">
                {viewingQualityModal.visible_observations.map((obs, i) => (
                  <li key={i}>{obs}</li>
                ))}
              </ul>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[11px] leading-relaxed">
              <strong>Mandatory Safety Disclaimer: </strong>
              {viewingQualityModal.disclaimer}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setViewingQualityModal(null)}
                className="px-4 py-2 bg-primary dark:bg-secondary text-white rounded-xl text-xs font-semibold hover:bg-primary/90 dark:hover:bg-secondary-dark"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      <TrackingModal
        isOpen={Boolean(trackingDonationId)}
        onClose={() => setTrackingDonationId(null)}
        donationId={trackingDonationId}
      />

      <DeliveryTimelineModal
        isOpen={Boolean(deliveryTimelineDonation)}
        onClose={() => setDeliveryTimelineDonation(null)}
        donationId={deliveryTimelineDonation?.id || null}
        foodName={deliveryTimelineDonation?.name}
      />
    </div>
  );
};
