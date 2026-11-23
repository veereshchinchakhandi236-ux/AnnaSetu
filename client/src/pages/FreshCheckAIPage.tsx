import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { FoodQualityAssessment, VisualAssessmentLabel } from '../types';
import {
  Sparkles,
  UploadCloud,
  Camera,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ShieldCheck,
  ShieldAlert,
  Info,
  Clock,
  ArrowRight,
  RotateCcw,
  Utensils,
  Eye,
  FileCheck2,
  Loader2,
  ChevronRight,
  ExternalLink,
  PlusCircle,
  AlertOctagon,
} from 'lucide-react';

export const FreshCheckAIPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Upload & Scan state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [scanProgress, setScanProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Result state
  const [assessment, setAssessment] = useState<FoodQualityAssessment | null>(null);
  const [recentAssessments, setRecentAssessments] = useState<FoodQualityAssessment[]>([]);
  const [userCategoryOverride, setUserCategoryOverride] = useState<string | null>(null);
  const [isEditingCategory, setIsEditingCategory] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const SCAN_STEPS = [
    'Validating food image structure...',
    'Scanning surface coloration & texture...',
    'Checking for visible mold, mycelium & discoloration...',
    'Evaluating container & packaging condition...',
    'Generating preliminary FSSAI food quality report...',
  ];

  // Fetch recent assessments for user
  useEffect(() => {
    if (user) {
      api
        .getMyFoodAssessments()
        .then((res) => {
          if (Array.isArray(res)) setRecentAssessments(res.slice(0, 6));
        })
        .catch(() => {});
    }
  }, [user, assessment]);

  const handleFileSelect = (file: File) => {
    setError(null);
    setAssessment(null);
    setUserCategoryOverride(null);

    // Validate type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!validTypes.includes(file.type)) {
      setError('Please upload a valid image file (JPG, JPEG, PNG, or WEBP).');
      return;
    }

    // Validate size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      setError('Image file size must be less than 10MB.');
      return;
    }

    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setError('Please select or capture a food photograph first.');
      return;
    }

    if (!user) {
      navigate('/login?redirect=/freshcheck');
      return;
    }

    setError(null);
    setScanning(true);
    setScanStep(0);
    setScanProgress(15);

    // Simulated progress ticks for realistic scanning UX
    const interval = setInterval(() => {
      setScanProgress((prev) => {
        if (prev < 90) {
          const next = prev + 18;
          setScanStep(Math.min(Math.floor((next / 100) * SCAN_STEPS.length), SCAN_STEPS.length - 1));
          return next;
        }
        return prev;
      });
    }, 450);

    try {
      const formData = new FormData();
      formData.append('image', selectedFile);

      const response = await api.analyzeFoodQuality(formData);
      clearInterval(interval);
      setScanProgress(100);
      setScanStep(SCAN_STEPS.length - 1);

      setTimeout(() => {
        setAssessment(response.assessment);
        setScanning(false);
      }, 500);
    } catch (err: any) {
      clearInterval(interval);
      setScanning(false);
      setError(err.message || 'Image analysis failed. Please verify the photograph and try again.');
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setImagePreview(null);
    setAssessment(null);
    setError(null);
    setUserCategoryOverride(null);
    setIsEditingCategory(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleProceedToDonate = () => {
    if (!assessment) return;
    const cat = userCategoryOverride || assessment.detected_food_category;
    // Map human readable category to donor form value
    let formCategory = 'cooked_meals';
    const lower = cat.toLowerCase();
    if (lower.includes('rice')) formCategory = 'cooked_meals';
    else if (lower.includes('bakery')) formCategory = 'bakery';
    else if (lower.includes('fruit') || lower.includes('vegetable')) formCategory = 'raw_produce';
    else if (lower.includes('dairy')) formCategory = 'dairy';
    else if (lower.includes('pack')) formCategory = 'packaged_food';

    sessionStorage.setItem(
      'prefilled_food_donation',
      JSON.stringify({
        assessment_id: assessment.id,
        category: formCategory,
        image_url: assessment.image_url,
        notes: `FreshCheck AI Assessment: ${assessment.visual_assessment}`,
      })
    );

    navigate('/donor/dashboard?action=post_food');
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Hero Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-secondary/10 border border-secondary/20 text-secondary font-bold text-xs uppercase tracking-wider">
            <Sparkles className="w-4 h-4 text-secondary" />
            <span>FreshCheck AI – Smart Food Quality Assistant</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-[#17243A] font-serif tracking-tight">
            Check Your Food Before You Donate
          </h1>
          <p className="max-w-2xl mx-auto text-sm sm:text-base text-charcoal/70">
            Upload a food photograph and let FreshCheck AI identify visible condition concerns and provide preliminary guidance.
          </p>

          {/* Food Safety Banner */}
          <div className="max-w-3xl mx-auto mt-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5 text-left shadow-xs">
            <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="font-semibold">Important Food Safety Rule:</strong> AI image analysis is strictly a preliminary visual aid. It cannot detect harmful microorganisms, toxins, or hidden spoilage. Final food acceptance always requires human physical inspection.
            </p>
          </div>
        </div>

        {/* Main Grid: Upload & Preview / Analysis UI */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Image Uploader & Live Camera (5 Cols) */}
          <div className="lg:col-span-5 bg-white rounded-3xl p-6 sm:p-7 border border-charcoal/5 shadow-soft space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#17243A] font-serif flex items-center gap-2">
                <Camera className="w-5 h-5 text-secondary" />
                <span>Upload Food Photograph</span>
              </h2>
              {imagePreview && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs text-charcoal/60 hover:text-red-600 font-semibold flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            {/* Dropzone / Preview Area */}
            {!imagePreview ? (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[280px] ${
                  isDragging
                    ? 'border-secondary bg-secondary/5 scale-[1.01]'
                    : 'border-gray-200 hover:border-secondary/60 hover:bg-surface/50'
                }`}
              >
                <div className="w-16 h-16 rounded-2xl bg-secondary/10 flex items-center justify-center text-secondary mb-4">
                  <UploadCloud className="w-8 h-8" />
                </div>
                <h3 className="font-bold text-sm text-[#17243A] mb-1">
                  Click to upload or drag & drop
                </h3>
                <p className="text-xs text-charcoal/60 max-w-xs mb-4">
                  JPG, JPEG, PNG, or WEBP up to 10MB. Clear lighting and focused surface work best.
                </p>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-1.5 rounded-xl bg-surface border border-gray-200 text-xs font-semibold text-charcoal">
                    Choose from device
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative rounded-2xl overflow-hidden border border-gray-200 bg-black/5 aspect-4/3 flex items-center justify-center group">
                  <img
                    src={imagePreview}
                    alt="Food Upload Preview"
                    className="w-full h-full object-cover"
                  />

                  {/* Scanning Animation Overlay */}
                  {scanning && (
                    <div className="absolute inset-0 bg-primary/40 backdrop-blur-xs flex flex-col items-center justify-center p-4">
                      {/* Laser Beam Animation */}
                      <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-secondary to-transparent animate-bounce opacity-90 shadow-lg shadow-secondary"></div>
                      <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 max-w-xs w-full text-center space-y-3 shadow-soft border border-white/50">
                        <Loader2 className="w-8 h-8 text-secondary animate-spin mx-auto" />
                        <div>
                          <p className="text-xs font-bold text-[#17243A]">
                            {SCAN_STEPS[scanStep]}
                          </p>
                          <p className="text-[11px] text-charcoal/60 mt-0.5">
                            Processing with Gemini Vision Engine
                          </p>
                        </div>
                        {/* Progress Bar */}
                        <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-secondary h-2 rounded-full transition-all duration-300"
                            style={{ width: `${scanProgress}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs text-charcoal/60 px-1">
                  <span className="truncate max-w-[200px] font-mono">
                    {selectedFile?.name}
                  </span>
                  <span>{selectedFile ? (selectedFile.size / 1024).toFixed(0) : 0} KB</span>
                </div>
              </div>
            )}

            {/* Hidden Inputs */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/jpg"
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
              className="hidden"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
              className="hidden"
            />

            {/* Mobile / Camera Button */}
            {!imagePreview && (
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="w-full py-2.5 rounded-xl border border-gray-200 hover:bg-surface text-charcoal font-semibold text-xs flex items-center justify-center gap-2 transition-all"
              >
                <Camera className="w-4 h-4 text-secondary" />
                <span>Take Photo with Camera</span>
              </button>
            )}

            {/* Error Message */}
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
            )}

            {/* Analyze Action Button */}
            {imagePreview && !assessment && (
              <button
                type="button"
                disabled={scanning}
                onClick={handleAnalyze}
                className="w-full py-3.5 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-sm shadow-coral flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                {scanning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analyzing Food Image...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Analyze Food with FreshCheck AI</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Right Column: AI Analysis Result Dashboard (7 Cols) */}
          <div className="lg:col-span-7 space-y-6">
            {!assessment && !scanning ? (
              <div className="bg-white rounded-3xl p-8 sm:p-10 border border-charcoal/5 shadow-soft text-center space-y-6">
                <div className="w-16 h-16 rounded-3xl bg-secondary/10 flex items-center justify-center text-secondary mx-auto">
                  <ShieldCheck className="w-8 h-8" />
                </div>
                <div className="max-w-md mx-auto space-y-2">
                  <h3 className="text-xl font-bold text-[#17243A] font-serif">
                    Ready for AI Visual Inspection
                  </h3>
                  <p className="text-xs text-charcoal/70 leading-relaxed">
                    Upload a photograph on the left to evaluate visible signs of food condition, check categories, and receive FSSAI-aligned food safety handling advice.
                  </p>
                </div>

                {/* 3 Status Info Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
                  <div className="p-3.5 rounded-2xl bg-emerald/5 border border-emerald/20 space-y-1">
                    <div className="flex items-center gap-1.5 text-emerald-dark font-bold text-xs">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>No Obvious Warning</span>
                    </div>
                    <p className="text-[11px] text-charcoal/60">
                      Standard visual presentation; requires human smell/touch check.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-1">
                    <div className="flex items-center gap-1.5 text-amber-800 font-bold text-xs">
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>Uncertain – Check</span>
                    </div>
                    <p className="text-[11px] text-charcoal/60">
                      Unclear image, non-food photo, or lighting ambiguity.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 space-y-1">
                    <div className="flex items-center gap-1.5 text-red-700 font-bold text-xs">
                      <AlertOctagon className="w-3.5 h-3.5" />
                      <span>Possible Spoilage</span>
                    </div>
                    <p className="text-[11px] text-charcoal/60">
                      Visible discoloration or mold detected. Do NOT donate.
                    </p>
                  </div>
                </div>

                {/* Categories Supported */}
                <div className="pt-4 border-t border-gray-100 text-left">
                  <span className="text-xs font-semibold text-charcoal/80 block mb-2">
                    Recognized Food Categories:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Cooked meals',
                      'Rice dishes',
                      'Fruits',
                      'Vegetables',
                      'Bakery products',
                      'Packaged food',
                      'Dairy products',
                      'Other food',
                    ].map((cat) => (
                      <span
                        key={cat}
                        className="px-2.5 py-1 rounded-lg bg-surface text-charcoal text-[11px] font-medium border border-gray-200"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : assessment ? (
              /* RESULT VIEW */
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-charcoal/5 shadow-soft space-y-6 animate-fade-in">
                {/* Result State Header Banner */}
                {assessment.visual_assessment === 'No Obvious Visible Warning Signs' && (
                  <div className="p-5 rounded-2xl bg-[#329B78]/10 border-2 border-[#329B78]/30 flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#329B78] text-white flex items-center justify-center shrink-0 shadow-sm">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-[#329B78] text-white">
                          Preliminary State A
                        </span>
                        <span className="text-xs text-charcoal/50">
                          {new Date(assessment.assessment_timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-[#17243A]">
                        No obvious visible warning signs detected.
                      </h3>
                      <p className="text-xs text-charcoal/70 leading-relaxed">
                        This does not confirm food safety. Check preparation time, storage temperature, handling history, expiry information and applicable food safety requirements.
                      </p>
                    </div>
                  </div>
                )}

                {assessment.visual_assessment === 'Possible Visible Spoilage Signs' && (
                  <div className="p-5 rounded-2xl bg-[#F47745]/10 border-2 border-[#F47745]/40 flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#F47745] text-white flex items-center justify-center shrink-0 shadow-sm">
                      <AlertOctagon className="w-7 h-7" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-[#F47745] text-white">
                          Action Required
                        </span>
                        <span className="text-xs text-charcoal/50">
                          {new Date(assessment.assessment_timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-[#17243A]">
                        Possible visible spoilage signs detected.
                      </h3>
                      <p className="text-xs text-charcoal/70 leading-relaxed font-medium">
                        Do not distribute or donate this food until it has been assessed by a responsible food safety professional. If spoilage is confirmed, reject it.
                      </p>
                    </div>
                  </div>
                )}

                {assessment.visual_assessment === 'Uncertain – Manual Inspection Required' && (
                  <div className="p-5 rounded-2xl bg-[#F4C96B]/20 border-2 border-[#F4C96B]/60 flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#F4C96B] text-amber-950 flex items-center justify-center shrink-0 shadow-sm">
                      <HelpCircle className="w-7 h-7" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-amber-600 text-white">
                          Inconclusive
                        </span>
                        <span className="text-xs text-charcoal/50">
                          {new Date(assessment.assessment_timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-[#17243A]">
                        Unable to make a reliable visual assessment.
                      </h3>
                      <p className="text-xs text-charcoal/70 leading-relaxed">
                        Please arrange manual inspection. The image may be unclear, incomplete, or unsuitable for assessment.
                      </p>
                    </div>
                  </div>
                )}

                {/* Key Attributes Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-surface border border-gray-100">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal/50 block">
                      Category
                    </span>
                    <span className="font-bold text-xs sm:text-sm text-[#17243A] truncate block mt-0.5">
                      {userCategoryOverride || assessment.detected_food_category}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsEditingCategory(!isEditingCategory)}
                      className="text-[10px] text-secondary font-semibold hover:underline mt-1 block"
                    >
                      {isEditingCategory ? 'Cancel' : 'Change'}
                    </button>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-surface border border-gray-100">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal/50 block">
                      AI Confidence
                    </span>
                    <span className="font-bold text-xs sm:text-sm text-[#17243A] block mt-0.5">
                      {assessment.confidence_label}
                    </span>
                    <span className="text-[10px] text-charcoal/50">Visual Clarity</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-surface border border-gray-100">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal/50 block">
                      Human Check
                    </span>
                    <span className="font-bold text-xs sm:text-sm text-secondary block mt-0.5">
                      Mandatory
                    </span>
                    <span className="text-[10px] text-charcoal/50">FSSAI Standard</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-surface border border-gray-100">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal/50 block">
                      Inspection Status
                    </span>
                    <span
                      className={`font-bold text-xs sm:text-sm block mt-0.5 ${
                        assessment.human_inspection_status === 'inspected_accepted'
                          ? 'text-emerald-dark'
                          : assessment.human_inspection_status === 'inspected_rejected'
                          ? 'text-red-600'
                          : 'text-amber-600'
                      }`}
                    >
                      {assessment.human_inspection_status === 'inspected_accepted'
                        ? 'Passed'
                        : assessment.human_inspection_status === 'inspected_rejected'
                        ? 'Rejected'
                        : 'Pending NGO'}
                    </span>
                    <span className="text-[10px] text-charcoal/50">Physical</span>
                  </div>
                </div>

                {/* Edit Category Override Box */}
                {isEditingCategory && (
                  <div className="p-4 rounded-2xl bg-surface border border-secondary/30 space-y-2">
                    <label className="text-xs font-bold text-[#17243A] block">
                      Select Corrected Food Category:
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        'Cooked meals',
                        'Rice dishes',
                        'Fruits',
                        'Vegetables',
                        'Bakery products',
                        'Packaged food',
                        'Dairy products',
                        'Other food',
                      ].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setUserCategoryOverride(cat);
                            setIsEditingCategory(false);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                            (userCategoryOverride || assessment.detected_food_category) === cat
                              ? 'bg-secondary text-white border-secondary'
                              : 'bg-white text-charcoal border-gray-200 hover:border-secondary/40'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Visible Observations */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-charcoal/70 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-secondary" />
                    <span>AI Visual Observations</span>
                  </h4>
                  <ul className="space-y-1.5 p-4 rounded-2xl bg-surface border border-gray-100 text-xs">
                    {assessment.visible_observations.map((obs, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-charcoal/80">
                        <span className="w-1.5 h-1.5 rounded-full bg-secondary shrink-0 mt-1.5"></span>
                        <span>{obs}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Recommended Next Steps */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-charcoal/70 flex items-center gap-1.5">
                    <FileCheck2 className="w-3.5 h-3.5 text-secondary" />
                    <span>Recommended Next Steps</span>
                  </h4>
                  <div className="p-4 rounded-2xl bg-surface border border-gray-100 text-xs text-charcoal/80 leading-relaxed">
                    {assessment.ai_recommendation}
                  </div>
                </div>

                {/* Storage & FSSAI Guidelines */}
                {assessment.storage_guidance && (
                  <div className="p-4 rounded-2xl bg-secondary/5 border border-secondary/20 space-y-2 text-xs">
                    <div className="font-bold text-[#17243A] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-secondary" />
                      <span>Handling & Storage Guidance for {userCategoryOverride || assessment.detected_food_category}:</span>
                    </div>
                    <p className="text-charcoal/80 leading-relaxed">
                      {assessment.storage_guidance}
                    </p>
                    {assessment.fssai_guidelines && assessment.fssai_guidelines.length > 0 && (
                      <ul className="pt-2 border-t border-secondary/10 space-y-1 text-charcoal/70">
                        {assessment.fssai_guidelines.map((tip, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="text-secondary font-bold">•</span>
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {/* Mandatory Disclaimer Display */}
                <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 text-[11px] text-charcoal/60 leading-relaxed">
                  <strong className="text-charcoal/80 font-semibold">Disclaimer: </strong>
                  {assessment.disclaimer}
                </div>

                {/* Action Buttons */}
                <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-surface text-charcoal text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Scan Another Image</span>
                  </button>

                  {assessment.visual_assessment !== 'Possible Visible Spoilage Signs' ? (
                    <button
                      type="button"
                      onClick={handleProceedToDonate}
                      className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-secondary hover:bg-secondary-dark text-white text-xs font-bold shadow-coral flex items-center justify-center gap-2 transition-all"
                    >
                      <span>Proceed to Donate with this Assessment</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <div className="text-xs text-red-600 font-bold flex items-center gap-1">
                      <AlertOctagon className="w-4 h-4" />
                      <span>Food should not be donated if spoilage is confirmed.</span>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Previous Assessments Section */}
        {recentAssessments.length > 0 && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-charcoal/5 shadow-soft space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-bold text-base text-[#17243A] font-serif">
                Your Recent FreshCheck AI Assessments
              </h3>
              <span className="text-xs text-charcoal/50">
                {recentAssessments.length} scans on record
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentAssessments.map((a) => (
                <div
                  key={a.id}
                  onClick={() => {
                    setAssessment(a);
                    setImagePreview(a.image_url);
                  }}
                  className="p-4 rounded-2xl border border-gray-100 hover:border-secondary/40 hover:shadow-soft cursor-pointer transition-all bg-[#FFFDF9] flex gap-3 items-center"
                >
                  <img
                    src={a.image_url}
                    alt={a.detected_food_category}
                    className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-200"
                  />
                  <div className="min-w-0 flex-1">
                    <span
                      className={`inline-block text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full mb-1 ${
                        a.visual_assessment === 'No Obvious Visible Warning Signs'
                          ? 'bg-[#329B78]/10 text-emerald-dark'
                          : a.visual_assessment === 'Possible Visible Spoilage Signs'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {a.visual_assessment === 'No Obvious Visible Warning Signs'
                        ? 'No Obvious Warning'
                        : a.visual_assessment === 'Possible Visible Spoilage Signs'
                        ? 'Possible Spoilage'
                        : 'Uncertain'}
                    </span>
                    <h5 className="font-bold text-xs text-[#17243A] truncate">
                      {a.detected_food_category}
                    </h5>
                    <p className="text-[10px] text-charcoal/50">
                      {new Date(a.assessment_timestamp).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
