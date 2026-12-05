import React, { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { getApiUrl } from '../../services/api';
import { SupportedLanguage } from '../../types';
import {
  X,
  Download,
  Printer,
  Share2,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
  Award,
  Calendar,
  Building2,
  MapPin,
  Utensils,
  Check,
} from 'lucide-react';

export interface CertificateData {
  id: string;
  certificate_number: string;
  donation_id: string;
  donor_id: string;
  donor_display_name: string;
  donor_organization_name?: string;
  food_items: string;
  food_quantity_kg: number;
  estimated_meals: number;
  ngo_name: string;
  district: string;
  state: string;
  completion_date: string;
  issue_date: string;
  verification_token: string;
  status: 'valid' | 'revoked';
  revoked_reason?: string;
}

interface CertificateModalProps {
  certificate: CertificateData;
  onClose: () => void;
}

const CERT_TEXTS: Record<SupportedLanguage, {
  header: string;
  subheading: string;
  presentedTo: string;
  recognitionText: string;
  foodItems: string;
  quantityRescued: string;
  mealsContributed: string;
  partnerNgo: string;
  thankYou: string;
  verifiedDoc: string;
}> = {
  en: {
    header: 'Certificate of Appreciation',
    subheading: 'Digital Food Donation Recognition',
    presentedTo: 'This certificate is proudly presented to',
    recognitionText: 'In recognition of your valuable contribution to food redistribution and your commitment to reducing food waste and supporting communities in need.',
    foodItems: 'Food Items',
    quantityRescued: 'Quantity Rescued',
    mealsContributed: 'Meals Contributed',
    partnerNgo: 'Beneficiary NGO',
    thankYou: '“Your contribution makes a difference. Together, we turn surplus food into hope.”',
    verifiedDoc: 'OFFICIALLY VERIFIED',
  },
  kn: {
    header: 'ಪ್ರಶಂಸಾ ಪತ್ರ (Certificate of Appreciation)',
    subheading: 'ಡಿಜಿಟಲ್ ಆಹಾರ ದಾನ ಮಾನ್ಯತೆ',
    presentedTo: 'ಈ ಗೌರವ ಪ್ರಮಾಣಪತ್ರವನ್ನು ಹೆಮ್ಮೆಯಿಂದ ಅರ್ಪಿಸಲಾಗಿದೆ',
    recognitionText: 'ಆಹಾರ ಮರುಹಂಚಿಕೆಯಲ್ಲಿ ನಿಮ್ಮ ಅಮೂಲ್ಯ ಕೊಡುಗೆ ಮತ್ತು ಆಹಾರ ವ್ಯರ್ಥವಾಗುವುದನ್ನು ತಡೆಗಟ್ಟುವ ಹಾಗೂ ಅಗತ್ಯವಿರುವ ಸಮುದಾಯಗಳಿಗೆ ನೆರವಾಗುವ ನಿಮ್ಮ ಬದ್ಧತೆಯನ್ನು ಶ್ಲಾಘಿಸಿ.',
    foodItems: 'ಆಹಾರದ ವಿವರ',
    quantityRescued: 'ರಕ್ಷಿಸಲಾದ ಆಹಾರ',
    mealsContributed: 'ಊಟಗಳ ಸಂಖ್ಯೆ',
    partnerNgo: 'ಫಲಾನುಭವಿ NGO',
    thankYou: '“ನಿಮ್ಮ ಕೊಡುಗೆ ಸಮಾಜದಲ್ಲಿ ಸಕಾರಾತ್ಮಕ ಬದಲಾವಣೆ ತರುತ್ತದೆ. ಜೊತೆಯಾಗಿ, ನಾವು ಹೆಚ್ಚುವರಿ ಆಹಾರವನ್ನು ಭರವಸೆಯನ್ನಾಗಿ ಮಾಡುತ್ತೇವೆ.”',
    verifiedDoc: 'ಅಧಿಕೃತವಾಗಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ',
  },
  hi: {
    header: 'प्रशंसा पत्र (Certificate of Appreciation)',
    subheading: 'डिजिटल खाद्य दान सम्मान',
    presentedTo: 'यह प्रमाणपत्र गर्वपूर्वक प्रदान किया जाता है',
    recognitionText: 'खाद्य पुनर्वितरण में आपके बहुमूल्य योगदान और भोजन की बर्बादी को कम करने तथा जरूरतमंद समुदायों की सहायता के प्रति आपकी प्रतिबद्धता की सराहना में।',
    foodItems: 'भोजन सामग्री',
    quantityRescued: 'बचाया गया भोजन',
    mealsContributed: 'अनुमानित भोजन',
    partnerNgo: 'लाभार्थी एनजीओ',
    thankYou: '“आपका योगदान एक बड़ा बदलाव लाता है। साथ मिलकर, हम अतिरिक्त भोजन को उम्मीद में बदलते हैं।”',
    verifiedDoc: 'आधिकारिक रूप से सत्यापित',
  },
};

export const CertificateModal: React.FC<CertificateModalProps> = ({ certificate, onClose }) => {
  const { language, t } = useLanguage();
  const [certLang, setCertLang] = useState<SupportedLanguage>(language || 'en');
  const [copied, setCopied] = useState(false);

  const cText = CERT_TEXTS[certLang] || CERT_TEXTS.en;

  const verificationUrl = `${window.location.origin}/verify-certificate?id=${certificate.certificate_number}`;

  // Copy Verification Link
  const handleShare = () => {
    navigator.clipboard.writeText(verificationUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // Trigger Print
  const handlePrint = () => {
    window.print();
  };

  // Direct Download PDF
  const handleDownloadPdf = () => {
    const downloadUrl = getApiUrl(`/certificates/${certificate.id}/pdf?lang=${certLang}`);
    window.open(downloadUrl, '_blank');
  };

  const formattedDate = new Date(certificate.completion_date).toLocaleDateString(certLang === 'kn' ? 'kn-IN' : certLang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const formattedIssueDate = new Date(certificate.issue_date).toLocaleDateString(certLang === 'kn' ? 'kn-IN' : certLang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 print:p-0 print:bg-white print:fixed print:inset-0">
      <div className="bg-white dark:bg-dark-card rounded-3xl max-w-4xl w-full shadow-2xl dark:shadow-dark-elevated overflow-hidden border border-gray-100 dark:border-dark-border flex flex-col my-auto print:shadow-none print:border-none print:max-w-none print:w-full print:rounded-none">
        {/* Top Controls Bar (Hidden during print) */}
        <div className="p-4 bg-gray-50 dark:bg-dark-surface border-b border-gray-100 dark:border-dark-border flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-orange-100 dark:bg-secondary/20 text-[#F47745] rounded-xl">
              <Award className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-bold text-sm text-[#17243A] dark:text-dark-text">
                Digital Food Donation Impact Certificate
              </h3>
              <p className="text-xs text-gray-500 dark:text-dark-muted font-mono">
                ID: {certificate.certificate_number}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Language Selector */}
            <div className="flex items-center bg-gray-200/70 dark:bg-dark-elevated p-0.5 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setCertLang('en')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  certLang === 'en'
                    ? 'bg-[#17243A] dark:bg-secondary text-white shadow-xs'
                    : 'text-gray-600 dark:text-dark-muted hover:text-black dark:hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setCertLang('kn')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  certLang === 'kn'
                    ? 'bg-[#17243A] dark:bg-secondary text-white shadow-xs'
                    : 'text-gray-600 dark:text-dark-muted hover:text-black dark:hover:text-white'
                }`}
              >
                ಕನ್ನಡ
              </button>
              <button
                type="button"
                onClick={() => setCertLang('hi')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  certLang === 'hi'
                    ? 'bg-[#17243A] dark:bg-secondary text-white shadow-xs'
                    : 'text-gray-600 dark:text-dark-muted hover:text-black dark:hover:text-white'
                }`}
              >
                हिन्दी
              </button>
            </div>

            {/* Share Link */}
            <button
              onClick={handleShare}
              className="px-3 py-1.5 bg-white dark:bg-dark-elevated border border-gray-200 dark:border-dark-border hover:bg-gray-100 dark:hover:bg-dark-card text-gray-700 dark:text-dark-text rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-xs"
              title="Copy public verification link"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-400">Link Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </>
              )}
            </button>

            {/* Print */}
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 bg-white dark:bg-dark-elevated border border-gray-200 dark:border-dark-border hover:bg-gray-100 dark:hover:bg-dark-card text-gray-700 dark:text-dark-text rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-xs"
              title="Print Certificate"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>

            {/* Download PDF */}
            <button
              onClick={handleDownloadPdf}
              className="px-3.5 py-1.5 bg-[#F47745] hover:bg-[#F47745]/90 text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-xs"
              title="Download Vector PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>

            {/* Close */}
            <button
              onClick={onClose}
              className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-xl hover:bg-gray-200 dark:hover:bg-dark-elevated transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Certificate Landscape Printable Canvas Area */}
        <div className="p-4 sm:p-8 bg-[#F5F5F0]/60 dark:bg-dark-bg/80 flex items-center justify-center overflow-x-auto">
          <div
            id="certificate-print-area"
            className="w-full max-w-[840px] aspect-[1.414/1] bg-[#FFFDF9] border-[6px] border-[#17243A] rounded-2xl p-6 sm:p-10 relative flex flex-col justify-between shadow-lg print:shadow-none print:border-[6px] print:w-full print:max-w-none print:h-screen print:rounded-none"
            style={{
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.05), inset 0 0 0 2px #D4AF37',
            }}
          >
            {/* Subtle Golden Inner Border */}
            <div className="absolute inset-2 sm:inset-3 border border-[#D4AF37]/50 rounded-xl pointer-events-none" />

            {/* 4 Corner Ornaments */}
            <div className="absolute top-4 left-4 w-6 h-6 border-t-2 border-l-2 border-[#F47745]" />
            <div className="absolute top-4 right-4 w-6 h-6 border-t-2 border-r-2 border-[#F47745]" />
            <div className="absolute bottom-4 left-4 w-6 h-6 border-b-2 border-l-2 border-[#F47745]" />
            <div className="absolute bottom-4 right-4 w-6 h-6 border-b-2 border-r-2 border-[#F47745]" />

            {/* Header: Logo & Subheading */}
            <div className="text-center pt-2 relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-[#F47745] font-extrabold text-[11px] sm:text-xs tracking-widest uppercase mb-1">
                <span>ANNASETU • FOODRESCUE</span>
              </div>
              <p className="text-[10px] text-gray-500 tracking-wider">
                Karnataka Smart Surplus Food Redistribution Grid
              </p>

              <h1 className="text-xl sm:text-2xl font-extrabold text-[#17243A] tracking-wider mt-3 font-serif uppercase">
                {cText.header}
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-[#D4AF37] tracking-widest uppercase mt-0.5">
                {cText.subheading}
              </p>
            </div>

            {/* Main Presentation Body */}
            <div className="text-center my-auto py-4 relative z-10 space-y-2">
              <p className="text-xs sm:text-sm text-gray-600 italic">
                {cText.presentedTo}
              </p>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#17243A] tracking-tight">
                {certificate.donor_display_name}
              </h2>

              <div className="w-32 sm:w-48 h-0.5 bg-[#F47745] mx-auto my-2" />

              <p className="text-xs sm:text-sm text-gray-700 max-w-xl mx-auto leading-relaxed">
                {cText.recognitionText}
              </p>
            </div>

            {/* Donation Details Grid */}
            <div className="bg-[#F7F5F0] rounded-xl p-3 sm:p-4 border border-gray-200/80 relative z-10 my-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="p-1">
                  <span className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                    {cText.foodItems}
                  </span>
                  <span className="text-xs font-bold text-[#17243A] truncate block mt-0.5">
                    {certificate.food_items}
                  </span>
                </div>
                <div className="p-1 border-l border-gray-200">
                  <span className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                    {cText.quantityRescued}
                  </span>
                  <span className="text-xs font-bold text-[#F47745] block mt-0.5">
                    {certificate.food_quantity_kg} kg
                  </span>
                </div>
                <div className="p-1 border-l border-gray-200">
                  <span className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                    {cText.mealsContributed}
                  </span>
                  <span className="text-xs font-bold text-emerald-700 block mt-0.5">
                    ~{certificate.estimated_meals}
                  </span>
                </div>
                <div className="p-1 border-l border-gray-200">
                  <span className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                    {cText.partnerNgo}
                  </span>
                  <span className="text-xs font-bold text-[#17243A] truncate block mt-0.5">
                    {certificate.ngo_name}
                  </span>
                </div>
              </div>
            </div>

            {/* Thank you quote */}
            <p className="text-center text-xs font-semibold text-[#F47745] italic relative z-10">
              {cText.thankYou}
            </p>

            {/* Footer Section: Authority, Dates, QR & Verification */}
            <div className="pt-4 border-t border-gray-200/80 flex flex-wrap items-end justify-between gap-3 text-xs relative z-10">
              {/* Left: Authorized Signatory */}
              <div className="space-y-0.5 text-left">
                <p className="font-bold text-[#17243A]">State Redistribution Directorate</p>
                <p className="text-[11px] text-gray-500">Authorized FoodRescue Representative</p>
                <p className="text-[10px] text-gray-400">
                  Region: {certificate.district}, {certificate.state}
                </p>
              </div>

              {/* Center: Completion & Issue Dates */}
              <div className="text-center space-y-0.5">
                <p className="text-[11px] text-gray-600">
                  Completed: <span className="font-semibold text-gray-900">{formattedDate}</span>
                </p>
                <p className="text-[10px] text-gray-500">
                  Issued: <span className="font-semibold text-gray-800">{formattedIssueDate}</span>
                </p>
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    certificate.status === 'valid'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" />
                  {certificate.status === 'valid' ? 'Verified Certificate' : 'Revoked Certificate'}
                </span>
              </div>

              {/* Right: Certificate ID & QR Simulation */}
              <div className="text-right flex items-center gap-2.5">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-mono font-bold text-[#17243A]">
                    {certificate.certificate_number}
                  </p>
                  <a
                    href={verificationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-[#F47745] hover:underline flex items-center justify-end gap-0.5"
                  >
                    <span>Verify Online</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                {/* Visual QR Code Box */}
                <div
                  className="w-12 h-12 bg-white border border-gray-300 rounded p-1 flex items-center justify-center shrink-0 cursor-pointer shadow-xs"
                  onClick={handleShare}
                  title="Click to copy verification URL"
                >
                  <div className="w-full h-full bg-gradient-to-br from-[#17243A] via-[#F47745] to-[#17243A] rounded-xs flex items-center justify-center text-white text-[8px] font-bold">
                    QR
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
