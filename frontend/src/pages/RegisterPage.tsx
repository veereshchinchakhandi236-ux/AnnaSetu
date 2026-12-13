import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { LanguageSelector } from '../components/common/LanguageSelector';
import {
  Utensils,
  Building2,
  Truck,
  HeartHandshake,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LocateFixed,
} from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Selected role tab: donor, ngo, volunteer, or delivery_partner
  const initialRoleParam = searchParams.get('role');
  const initialRole =
    initialRoleParam === 'ngo' || initialRoleParam === 'volunteer' || initialRoleParam === 'delivery_partner'
      ? initialRoleParam
      : 'donor';
  const [role, setRole] = useState<'donor' | 'ngo' | 'volunteer' | 'delivery_partner'>(initialRole);

  // Common Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Bagalkote');
  const [district, setDistrict] = useState('Bagalkote');
  const [latitude, setLatitude] = useState('16.1817');
  const [longitude, setLongitude] = useState('75.6958');
  const [locationDetecting, setLocationDetecting] = useState(false);

  // Donor-specific
  const [donorType, setDonorType] = useState('restaurant');
  const [fssaiLicense, setFssaiLicense] = useState('');

  // NGO-specific
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [storageCapacityKg, setStorageCapacityKg] = useState('150');
  const [hasColdStorage, setHasColdStorage] = useState(false);
  const [serviceArea, setServiceArea] = useState('Bagalkote City & Navanagar');
  const [acceptedCategories, setAcceptedCategories] = useState<string[]>([
    'cooked_meals',
    'bakery',
    'raw_produce',
    'packaged_food',
  ]);

  // Volunteer-specific
  const [vehicleType, setVehicleType] = useState('bike');
  const [emergencyContact, setEmergencyContact] = useState('');

  // Delivery Partner-specific
  const [dpOwnerName, setDpOwnerName] = useState('');
  const [dpVehicleType, setDpVehicleType] = useState('van');
  const [dpRegistrationNumber, setDpRegistrationNumber] = useState('');
  const [dpDriverName, setDpDriverName] = useState('');
  const [dpDriverContact, setDpDriverContact] = useState('');
  const [dpCapacityKg, setDpCapacityKg] = useState('250');
  const [dpServiceLocations, setDpServiceLocations] = useState('Bagalkote, Jamkhandi, Mudhol, Ilkal');
  const [dpVerificationDocs, setDpVerificationDocs] = useState('RC-KA29-VERIFIED-2026');

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const roleParam = searchParams.get('role');
    if (
      roleParam === 'donor' ||
      roleParam === 'ngo' ||
      roleParam === 'volunteer' ||
      roleParam === 'delivery_partner'
    ) {
      setRole(roleParam);
    }
  }, [searchParams]);

  // Towns in Bagalkote
  const bagalkoteTowns = [
    { name: 'Bagalkote (City & Navanagar)', lat: '16.1817', lon: '75.6958' },
    { name: 'Jamkhandi', lat: '16.5050', lon: '75.2970' },
    { name: 'Mudhol', lat: '16.3389', lon: '75.2831' },
    { name: 'Badami', lat: '15.9189', lon: '75.6792' },
    { name: 'Ilkal', lat: '15.9610', lon: '76.1284' },
    { name: 'Guledagudda', lat: '16.0500', lon: '75.7667' },
    { name: 'Hungund', lat: '16.0610', lon: '76.0560' },
    { name: 'Bilagi', lat: '16.3470', lon: '75.6200' },
    { name: 'Rabkavi-Banhatti', lat: '16.4800', lon: '75.1200' },
    { name: 'Mahalingpur', lat: '16.3880', lon: '75.1180' },
  ];

  const handleTownChange = (selectedTownName: string) => {
    setCity(selectedTownName);
    const found = bagalkoteTowns.find(t => t.name === selectedTownName);
    if (found) {
      setLatitude(found.lat);
      setLongitude(found.lon);
    }
  };

  // Device Geolocation Detection
  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    setLocationDetecting(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLatitude(pos.coords.latitude.toFixed(4));
        setLongitude(pos.coords.longitude.toFixed(4));
        setLocationDetecting(false);
      },
      err => {
        console.warn('Geolocation failed or denied, using town default:', err.message);
        setLocationDetecting(false);
      },
      { timeout: 8000 }
    );
  };

  const handleCategoryToggle = (category: string) => {
    if (acceptedCategories.includes(category)) {
      setAcceptedCategories(acceptedCategories.filter(c => c !== category));
    } else {
      setAcceptedCategories([...acceptedCategories, category]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name || !email || !password || !phone) {
      setError('Please fill in all required account fields.');
      return;
    }

    setLoading(true);

    try {
      const payload: any = {
        name,
        email,
        password,
        phone,
        role,
        preferred_language: language,
        address: address || `${city}, Bagalkote`,
        city,
        district: 'Bagalkote',
        state: 'Karnataka',
        latitude,
        longitude,
      };

      if (role === 'donor') {
        payload.organization_name = name;
        payload.donor_type = donorType;
        payload.fssai_license = fssaiLicense;
      } else if (role === 'ngo') {
        payload.organization_name = name;
        payload.registration_number = registrationNumber || `KAR-BGK-${Math.floor(1000 + Math.random() * 9000)}`;
        payload.storage_capacity_kg = storageCapacityKg;
        payload.has_cold_storage = hasColdStorage;
        payload.service_area = serviceArea;
        payload.accepted_categories = acceptedCategories;
      } else if (role === 'volunteer') {
        payload.vehicle_type = vehicleType;
        payload.emergency_contact = emergencyContact;
      } else if (role === 'delivery_partner') {
        payload.organization_name = name;
        payload.owner_name = dpOwnerName || name;
        payload.vehicle_type = dpVehicleType;
        payload.registration_number = dpRegistrationNumber || `KA29DP${Math.floor(1000 + Math.random() * 9000)}`;
        payload.driver_name = dpDriverName || dpOwnerName || name;
        payload.driver_contact = dpDriverContact || phone;
        payload.capacity_kg = Number(dpCapacityKg) || 250;
        payload.service_locations = dpServiceLocations
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
        payload.verification_documents = dpVerificationDocs
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
      }

      await register(payload);

      // Redirect directly to dashboard
      if (role === 'donor') navigate('/donor/dashboard');
      else if (role === 'ngo') navigate('/ngo/dashboard');
      else if (role === 'volunteer') navigate('/volunteer/dashboard');
      else if (role === 'delivery_partner') navigate('/delivery-partner/dashboard');
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 bg-surface dark:bg-dark-bg text-charcoal dark:text-dark-text transition-colors duration-200">
      <div className="max-w-2xl mx-auto bg-white dark:bg-dark-card p-8 sm:p-10 rounded-3xl shadow-elevated dark:shadow-dark-elevated border border-charcoal/5 dark:border-dark-border">
        {/* Language Selection Header */}
        <div className="flex items-center justify-between pb-4 mb-6 border-b border-gray-100 dark:border-dark-border">
          <span className="text-xs text-charcoal/60 dark:text-dark-muted font-medium">{t('auth.preferredLanguage', 'Preferred Language')}:</span>
          <LanguageSelector variant="compact" />
        </div>

        {/* Header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-3">
            <div className="w-11 h-11 rounded-xl bg-primary dark:bg-dark-elevated flex items-center justify-center text-white shadow-md border border-transparent dark:border-dark-border">
              <HeartHandshake className="w-6 h-6 text-secondary" />
            </div>
            <span className="font-serif font-extrabold text-2xl text-primary dark:text-dark-text">
              Anna<span className="text-secondary">Setu</span>
            </span>
          </Link>
          <h2 className="text-3xl font-extrabold text-primary dark:text-dark-text font-serif">
            {t('auth.registerTitle', 'Join AnnaSetu Karnataka')}
          </h2>
          <p className="mt-1 text-sm text-charcoal/60 dark:text-dark-muted">
            {t('auth.registerSubtitle', 'Start rescuing surplus food and helping communities today')}
          </p>
        </div>

        {/* 4 Main Role Selector Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-8 bg-surface dark:bg-dark-elevated p-1.5 rounded-2xl border border-charcoal/10 dark:border-dark-border">
          <button
            type="button"
            onClick={() => setRole('donor')}
            className={`py-3 px-2 rounded-xl text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all ${
              role === 'donor'
                ? 'bg-primary dark:bg-secondary text-white shadow-md'
                : 'text-charcoal/70 dark:text-dark-muted hover:bg-white/80 dark:hover:bg-dark-card'
            }`}
          >
            <Utensils className={`w-4 h-4 ${role === 'donor' ? 'text-accent dark:text-white' : ''}`} />
            <span>Donor</span>
          </button>

          <button
            type="button"
            onClick={() => setRole('ngo')}
            className={`py-3 px-2 rounded-xl text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all ${
              role === 'ngo'
                ? 'bg-emerald text-white shadow-md'
                : 'text-charcoal/70 dark:text-dark-muted hover:bg-white/80 dark:hover:bg-dark-card'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>NGO</span>
          </button>

          <button
            type="button"
            onClick={() => setRole('volunteer')}
            className={`py-3 px-2 rounded-xl text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all ${
              role === 'volunteer'
                ? 'bg-secondary text-white shadow-md'
                : 'text-charcoal/70 dark:text-dark-muted hover:bg-white/80 dark:hover:bg-dark-card'
            }`}
          >
            <Truck className="w-4 h-4" />
            <span>Volunteer</span>
          </button>

          <button
            type="button"
            onClick={() => setRole('delivery_partner')}
            className={`py-3 px-2 rounded-xl text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all ${
              role === 'delivery_partner'
                ? 'bg-amber-600 text-white shadow-md'
                : 'text-charcoal/70 dark:text-dark-muted hover:bg-white/80 dark:hover:bg-dark-card'
            }`}
          >
            <Truck className="w-4 h-4" />
            <span>{t('backup.deliveryPartnerTab', 'Delivery Partner')}</span>
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/40 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section: Basic Account Info */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-primary dark:text-dark-text font-serif uppercase tracking-wider border-b dark:border-dark-border pb-1">
              Account Credentials
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                  {role === 'donor'
                    ? 'Restaurant / Organization / Name *'
                    : role === 'ngo'
                    ? 'NGO / Trust Name *'
                    : role === 'delivery_partner'
                    ? 'Logistics Business / Partner Name *'
                    : 'Full Name *'}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder={
                    role === 'donor'
                      ? 'e.g. Grand Heritage Canteen'
                      : role === 'ngo'
                      ? 'e.g. Annapoorna Seva Trust'
                      : role === 'delivery_partner'
                      ? 'e.g. Bagalkote Green Fleet Logistics'
                      : 'e.g. Basavaraj Patil'
                  }
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="contact@organization.in"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                  Mobile / Phone Number *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="+91 94801 00000"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  required
                  minLength={6}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                />
              </div>
            </div>
          </div>

          {/* Section: Location in Karnataka & Bagalkote */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b dark:border-dark-border pb-1">
              <h4 className="text-sm font-bold text-primary dark:text-dark-text font-serif uppercase tracking-wider">
                Location & GPS (Bagalkote District)
              </h4>
              <button
                type="button"
                onClick={handleDetectGPS}
                disabled={locationDetecting}
                className="text-xs text-secondary font-semibold hover:underline flex items-center gap-1"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                {locationDetecting ? 'Detecting GPS...' : 'Use Current Device GPS'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                  Bagalkote Town / Taluk
                </label>
                <select
                  value={city}
                  onChange={e => handleTownChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                >
                  {bagalkoteTowns.map(t => (
                    <option key={t.name} value={t.name}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                  Address / Landmark
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="e.g. Navanagar Sector 25, Station Road"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">Latitude</label>
                <input
                  type="text"
                  value={latitude}
                  onChange={e => setLatitude(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border text-xs bg-gray-50 dark:bg-dark-elevated text-gray-700 dark:text-dark-text font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">Longitude</label>
                <input
                  type="text"
                  value={longitude}
                  onChange={e => setLongitude(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-dark-border text-xs bg-gray-50 dark:bg-dark-elevated text-gray-700 dark:text-dark-text font-mono"
                />
              </div>
            </div>
          </div>

          {/* Section: Role-Specific Details */}
          {role === 'donor' && (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-primary dark:text-dark-text font-serif uppercase tracking-wider border-b dark:border-dark-border pb-1">
                Donor Profile Details
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Donor Establishment Type
                  </label>
                  <select
                    value={donorType}
                    onChange={e => setDonorType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                  >
                    <option value="restaurant">Restaurant</option>
                    <option value="hotel">Hotel & Banquets</option>
                    <option value="bakery">Bakery & Confectionery</option>
                    <option value="event_organizer">Wedding / Event Caterer</option>
                    <option value="individual">Individual Donor</option>
                    <option value="corporate">Corporate / Institution Canteen</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    FSSAI License Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={fssaiLicense}
                    onChange={e => setFssaiLicense(e.target.value)}
                    placeholder="e.g. 21223001884491"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                  />
                </div>
              </div>
            </div>
          )}

          {role === 'ngo' && (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-primary dark:text-dark-text font-serif uppercase tracking-wider border-b dark:border-dark-border pb-1">
                NGO Verification & Storage Specifications
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    NGO Registration Number
                  </label>
                  <input
                    type="text"
                    value={registrationNumber}
                    onChange={e => setRegistrationNumber(e.target.value)}
                    placeholder="e.g. KAR-BGK-REG-2022-1044"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Food Storage Capacity (kg)
                  </label>
                  <input
                    type="number"
                    value={storageCapacityKg}
                    onChange={e => setStorageCapacityKg(e.target.value)}
                    min={10}
                    max={2000}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Service Area / Neighborhoods
                  </label>
                  <input
                    type="text"
                    value={serviceArea}
                    onChange={e => setServiceArea(e.target.value)}
                    placeholder="e.g. Bagalkote Navanagar & surrounding rural wards"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                  />
                </div>

                <div className="flex items-center pt-6">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-charcoal dark:text-dark-text">
                    <input
                      type="checkbox"
                      checked={hasColdStorage}
                      onChange={e => setHasColdStorage(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald focus:ring-emerald border-gray-300 dark:border-dark-border"
                    />
                    <span>Equipped with Cold Storage / Refrigerators</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-2">
                  Accepted Food Categories
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'cooked_meals', label: 'Cooked Meals' },
                    { id: 'bakery', label: 'Bakery & Bread' },
                    { id: 'raw_produce', label: 'Raw Vegetables' },
                    { id: 'dairy', label: 'Dairy & Milk' },
                    { id: 'packaged_food', label: 'Packaged Goods' },
                    { id: 'beverages', label: 'Beverages' },
                  ].map(cat => (
                    <button
                      type="button"
                      key={cat.id}
                      onClick={() => handleCategoryToggle(cat.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-medium text-left transition-all border ${
                        acceptedCategories.includes(cat.id)
                          ? 'bg-emerald/10 dark:bg-emerald/20 border-emerald text-emerald-dark dark:text-emerald-light font-semibold'
                          : 'bg-white dark:bg-dark-bg border-gray-200 dark:border-dark-border text-charcoal/70 dark:text-dark-muted'
                      }`}
                    >
                      {acceptedCategories.includes(cat.id) ? '✓ ' : '+ '}
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {role === 'volunteer' && (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-primary dark:text-dark-text font-serif uppercase tracking-wider border-b dark:border-dark-border pb-1">
                Volunteer Mobility Details
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Vehicle Type
                  </label>
                  <select
                    value={vehicleType}
                    onChange={e => setVehicleType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                  >
                    <option value="bike">Motorcycle / Bike</option>
                    <option value="scooter">Scooter</option>
                    <option value="car">Car / Hatchback</option>
                    <option value="van">Van / Small Pickup</option>
                    <option value="walking">Walking / Local Area</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Emergency Contact (Optional)
                  </label>
                  <input
                    type="text"
                    value={emergencyContact}
                    onChange={e => setEmergencyContact(e.target.value)}
                    placeholder="e.g. +91 94802 11111 (Father)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
                  />
                </div>
              </div>
            </div>
          )}

          {role === 'delivery_partner' && (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-primary dark:text-dark-text font-serif uppercase tracking-wider border-b dark:border-dark-border pb-1">
                Verified Delivery Partner &amp; Vehicle Details
              </h4>
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-xl border border-amber-200 dark:border-amber-800">
                New Delivery Partners start in Pending Verification status. Admin approval is required before receiving backup pickup assignments.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Owner / Coordinator Name *
                  </label>
                  <input
                    type="text"
                    value={dpOwnerName}
                    onChange={e => setDpOwnerName(e.target.value)}
                    placeholder="e.g. Mahesh Kulkarni"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Vehicle Type *
                  </label>
                  <select
                    value={dpVehicleType}
                    onChange={e => setDpVehicleType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm"
                  >
                    <option value="van">Cargo Van / Tempo</option>
                    <option value="mini_truck">Mini Truck / Pickup</option>
                    <option value="refrigerated_van">Insulated / Refrigerated Van</option>
                    <option value="car">Car / SUV</option>
                    <option value="three_wheeler">Cargo Auto / E-Cart</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Vehicle Registration Number *
                  </label>
                  <input
                    type="text"
                    value={dpRegistrationNumber}
                    onChange={e => setDpRegistrationNumber(e.target.value)}
                    placeholder="e.g. KA29-A-4821"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Capacity (kg) *
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={5000}
                    value={dpCapacityKg}
                    onChange={e => setDpCapacityKg(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Driver Name *
                  </label>
                  <input
                    type="text"
                    value={dpDriverName}
                    onChange={e => setDpDriverName(e.target.value)}
                    placeholder="Driver full name"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Driver Contact Number *
                  </label>
                  <input
                    type="tel"
                    value={dpDriverContact}
                    onChange={e => setDpDriverContact(e.target.value)}
                    placeholder="+91 98450 00000"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Service Towns / Corridors (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={dpServiceLocations}
                    onChange={e => setDpServiceLocations(e.target.value)}
                    placeholder="Bagalkote, Jamkhandi, Mudhol, Ilkal"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal dark:text-dark-text mb-1">
                    Verification Document / Permit IDs
                  </label>
                  <input
                    type="text"
                    value={dpVerificationDocs}
                    onChange={e => setDpVerificationDocs(e.target.value)}
                    placeholder="RC-Number, Permit-ID, FSSAI-Transporter"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-charcoal dark:text-dark-text text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-3.5 rounded-xl text-white font-bold text-sm shadow-soft hover:shadow-elevated transition-all flex items-center justify-center gap-2 ${
              role === 'ngo'
                ? 'bg-emerald hover:bg-emerald-dark'
                : role === 'volunteer'
                ? 'bg-secondary hover:bg-secondary-dark'
                : role === 'delivery_partner'
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-primary hover:bg-primary-700'
            }`}
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <span>Complete {role.replace('_', ' ').toUpperCase()} Registration & Enter Portal</span>
            )}
          </button>
        </form>

        <div className="text-center pt-6 mt-6 border-t border-gray-100">
          <p className="text-xs text-charcoal/60">
            Already registered?{' '}
            <Link to="/login" className="font-bold text-secondary hover:underline">
              Sign In Here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
