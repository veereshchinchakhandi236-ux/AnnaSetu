import React, { useState, useEffect } from 'react';
import { useSearchParams, useParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  XCircle,
  HelpCircle,
  Search,
  Award,
  Calendar,
  Building2,
  MapPin,
  Utensils,
  Download,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { api, getApiUrl } from '../services/api';
import { useLanguage } from '../contexts/LanguageContext';

export const CertificateVerificationPage: React.FC = () => {
  const { t, formatDate } = useLanguage();
  const [searchParams] = useSearchParams();
  const { certNumber: routeCertNumber } = useParams<{ certNumber?: string }>();

  const initialCertId = searchParams.get('id') || routeCertNumber || '';
  const [certQuery, setCertQuery] = useState(initialCertId);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const performVerification = async (idToVerify: string) => {
    const trimmed = idToVerify.trim();
    if (!trimmed) return;

    setLoading(true);
    setHasSearched(true);
    try {
      const data = await api.verifyCertificate(trimmed);
      setResult(data);
    } catch (err: any) {
      console.warn('Verification failed:', err);
      setResult({
        found: false,
        status: 'not_found',
        message: 'Certificate not found in official registry.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCertId) {
      performVerification(initialCertId);
    }
  }, [initialCertId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performVerification(certQuery);
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] dark:bg-dark-bg text-[#263247] dark:text-dark-text pt-24 pb-16 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Back Link */}
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#17243A] dark:text-dark-muted dark:hover:text-dark-text transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to FoodRescue Home</span>
          </Link>
        </div>

        {/* Verification Hero Card */}
        <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 dark:border-dark-border space-y-4 transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900/50 text-[#F47745] flex items-center justify-center shrink-0 shadow-xs">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-semibold text-[11px] uppercase tracking-wider mb-1">
                <Sparkles className="w-3 h-3" />
                Official Trust & Verification Registry
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#17243A] dark:text-dark-text tracking-tight">
                {t('certificate.verifyTitle', 'FoodRescue Digital Certificate Verification')}
              </h1>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-dark-muted mt-0.5">
                Verify the authenticity and impact metrics of digital surplus food donation certificates issued in Karnataka.
              </p>
            </div>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSubmit} className="pt-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 dark:text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={certQuery}
                  onChange={(e) => setCertQuery(e.target.value)}
                  placeholder="Enter Certificate ID (e.g. FR-KA-2026-000001)..."
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-dark-elevated border border-gray-200 dark:border-dark-border text-charcoal dark:text-dark-text placeholder-gray-400 dark:placeholder-gray-500 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#F47745]/30 focus:border-[#F47745] font-mono transition-all"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading || !certQuery.trim()}
                className="px-5 py-2.5 bg-[#17243A] hover:bg-[#17243A]/90 dark:bg-secondary dark:hover:bg-secondary-dark disabled:bg-gray-300 dark:disabled:bg-gray-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-xs"
              >
                {loading ? 'Verifying...' : 'Verify Certificate'}
              </button>
            </div>
          </form>
        </div>

        {/* Verification Result Card */}
        {hasSearched && (
          <div className="bg-white dark:bg-dark-card rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 dark:border-dark-border space-y-6 animate-in fade-in duration-200 transition-colors">
            {/* Status 1: Valid */}
            {result?.found && result?.status === 'valid' && (
              <div className="space-y-6">
                {/* Verified Header Banner */}
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3 text-emerald-900 dark:text-emerald-200">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-base text-emerald-900 dark:text-emerald-300">
                      Valid & Officially Verified Certificate
                    </h3>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5 leading-relaxed">
                      This certificate ID exists in the FoodRescue official Karnataka registry and confirms
                      a verified, delivered food redistribution donation.
                    </p>
                  </div>
                </div>

                {/* Impact Details Card */}
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-100 dark:border-dark-border gap-2">
                    <div>
                      <span className="text-[11px] font-bold text-gray-400 dark:text-dark-muted uppercase tracking-wider">
                        Certificate Number
                      </span>
                      <p className="text-lg font-mono font-bold text-[#17243A] dark:text-dark-text">
                        {result.certificate_number}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={getApiUrl(`/certificates/${result.certificate_number}/pdf`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-1.5 bg-[#F47745] hover:bg-[#F47745]/90 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-all"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Official PDF</span>
                      </a>
                    </div>
                  </div>

                  {/* Detailed Specs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                    <div className="p-3.5 bg-gray-50 dark:bg-dark-elevated rounded-2xl space-y-1 border border-gray-100 dark:border-dark-border">
                      <span className="text-gray-500 dark:text-dark-muted font-medium">Honored Food Donor</span>
                      <p className="font-bold text-base text-[#17243A] dark:text-dark-text">
                        {result.donor_display_name}
                      </p>
                      {result.donor_organization_name && (
                        <p className="text-xs text-gray-500 dark:text-dark-muted">{result.donor_organization_name}</p>
                      )}
                    </div>

                    <div className="p-3.5 bg-gray-50 dark:bg-dark-elevated rounded-2xl space-y-1 border border-gray-100 dark:border-dark-border">
                      <span className="text-gray-500 dark:text-dark-muted font-medium">Beneficiary NGO Organization</span>
                      <p className="font-bold text-base text-[#17243A] dark:text-dark-text flex items-center gap-1">
                        <Building2 className="w-4 h-4 text-[#F47745]" />
                        {result.ngo_name}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-dark-muted">
                        {result.district}, {result.state}
                      </p>
                    </div>

                    <div className="p-3.5 bg-orange-50/50 dark:bg-orange-950/20 rounded-2xl space-y-1 border border-orange-100 dark:border-orange-900/40">
                      <span className="text-orange-700 dark:text-orange-400 font-medium text-xs">Food Items & Quantity</span>
                      <p className="font-bold text-base text-[#17243A] dark:text-dark-text flex items-center gap-1">
                        <Utensils className="w-4 h-4 text-[#F47745]" />
                        {result.food_quantity_kg} kg Rescued
                      </p>
                      <p className="text-xs text-gray-600 dark:text-dark-muted">{result.food_items}</p>
                    </div>

                    <div className="p-3.5 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-2xl space-y-1 border border-emerald-100 dark:border-emerald-900/40">
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium text-xs">Meals Contributed</span>
                      <p className="font-bold text-base text-emerald-800 dark:text-emerald-400">
                        ~{result.estimated_meals} Wholesome Meals
                      </p>
                      <p className="text-xs text-gray-600 dark:text-dark-muted">
                        Completed on {new Date(result.completion_date).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Verification Meta */}
                <div className="pt-2 text-[11px] text-gray-400 dark:text-dark-muted flex items-center justify-between border-t border-gray-100 dark:border-dark-border">
                  <span>Issued Date: {new Date(result.issue_date).toLocaleDateString('en-IN')}</span>
                  <span>Verified at: {new Date(result.verified_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
            )}

            {/* Status 2: Revoked */}
            {result?.found && result?.status === 'revoked' && (
              <div className="p-5 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200 space-y-3">
                <div className="flex items-start gap-3">
                  <XCircle className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-base text-red-900 dark:text-red-300">
                      Revoked Certificate
                    </h3>
                    <p className="text-xs text-red-700 dark:text-red-400 mt-1 leading-relaxed">
                      Certificate ID <span className="font-mono font-bold">{result.certificate_number}</span> was revoked by platform administrators and is no longer valid.
                    </p>
                    {result.revoked_reason && (
                      <p className="text-xs font-semibold text-red-800 dark:text-red-300 mt-2 bg-red-100/60 dark:bg-red-900/40 p-2 rounded-lg">
                        Reason for Revocation: {result.revoked_reason}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Status 3: Not Found */}
            {(!result?.found || result?.status === 'not_found') && (
              <div className="py-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                  <HelpCircle className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-base text-gray-800 dark:text-dark-text">
                  Certificate Not Found
                </h3>
                <p className="text-xs text-gray-500 dark:text-dark-muted max-w-md mx-auto leading-relaxed">
                  We could not find any official certificate registered with ID &quot;{certQuery}&quot;. Please verify the certificate number printed on the document or scan the original QR code.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
export default CertificateVerificationPage;
