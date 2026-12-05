import { api } from './api';

export type MapViewMode = 'satellite' | 'street';

export type LocationCategory =
  | 'restaurant'
  | 'hotel'
  | 'ngo'
  | 'donation_centre'
  | 'volunteer'
  | 'collection_centre';

export interface LocationCategoryMeta {
  id: LocationCategory;
  label: string;
  pluralLabel: string;
  color: string;
  bgTint: string;
  textColor: string;
}

export const LOCATION_CATEGORY_META: Record<LocationCategory, LocationCategoryMeta> = {
  restaurant: {
    id: 'restaurant',
    label: 'Restaurant',
    pluralLabel: 'Restaurants',
    color: '#F47745',
    bgTint: 'bg-[#F47745]/10 border-[#F47745]',
    textColor: 'text-[#F47745]',
  },
  hotel: {
    id: 'hotel',
    label: 'Hotel',
    pluralLabel: 'Hotels',
    color: '#D97706',
    bgTint: 'bg-amber-500/10 border-amber-600',
    textColor: 'text-amber-600 dark:text-amber-400',
  },
  ngo: {
    id: 'ngo',
    label: 'NGO',
    pluralLabel: 'NGOs',
    color: '#2563EB',
    bgTint: 'bg-blue-600/10 border-blue-600',
    textColor: 'text-blue-600 dark:text-blue-400',
  },
  donation_centre: {
    id: 'donation_centre',
    label: 'Food Donation Centre',
    pluralLabel: 'Food Donation Centres',
    color: '#DC2626',
    bgTint: 'bg-red-600/10 border-red-600',
    textColor: 'text-red-600 dark:text-red-400',
  },
  volunteer: {
    id: 'volunteer',
    label: 'Volunteer',
    pluralLabel: 'Volunteers',
    color: '#8B5CF6',
    bgTint: 'bg-violet-600/10 border-violet-600',
    textColor: 'text-violet-600 dark:text-violet-400',
  },
  collection_centre: {
    id: 'collection_centre',
    label: 'Food Collection Centre',
    pluralLabel: 'Food Collection Centres',
    color: '#0D9488',
    bgTint: 'bg-teal-600/10 border-teal-600',
    textColor: 'text-teal-600 dark:text-teal-400',
  },
};

export interface MapMarkerData {
  id: string;
  type: 'ngo' | 'donor' | 'volunteer' | 'donation';
  locationCategory?: LocationCategory;
  categoryLabel?: string;
  donor_type?: string;
  donor_name?: string;
  name: string;
  latitude: number;
  longitude: number;
  address?: string;
  city?: string;
  district?: string;
  state?: string;
  contact_phone?: string;
  contact_person?: string;
  email?: string;
  available_capacity_kg?: number;
  storage_capacity_kg?: number;
  has_cold_storage?: boolean;
  quantity_kg?: number;
  meals_count?: number;
  total_donations?: number;
  total_meals_donated?: number;
  status?: string;
  urgency_level?: 'normal' | 'attention_required' | 'urgent' | 'expired';
  remaining_minutes?: number;
  expiry_time?: string;
  category?: string;
  vehicle_type?: string;
  rating?: number;
  distance_km?: number;
}

export interface KarnatakaDistrictProperties {
  id: string;
  name: string;
  code: string;
  division: string;
  headquarters: string;
  center: [number, number]; // [latitude, longitude]
  taluks: number;
  description: string;
  isFocus?: boolean;
  fillColor: string;
  strokeColor: string;
  dashArray?: string;
}

export interface KarnatakaDistrictFeature {
  type: 'Feature';
  properties: KarnatakaDistrictProperties;
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: any;
  };
}

export interface KarnatakaDistrictCollection {
  type: 'FeatureCollection';
  name?: string;
  features: KarnatakaDistrictFeature[];
}

export interface UserGeolocation {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

// 10 Key Bagalkote Taluk Locations & Centers for Quick Navigation
export const BAGALKOTE_TALUKS: Record<string, { center: [number, number]; label: string }> = {
  Bagalkote: { center: [16.1817, 75.6958], label: 'Bagalkote (City & HQ)' },
  Jamkhandi: { center: [16.5050, 75.2950], label: 'Jamkhandi' },
  Mudhol: { center: [16.3380, 75.2850], label: 'Mudhol' },
  'Rabkavi-Banhatti': { center: [16.4800, 75.1200], label: 'Rabkavi-Banhatti' },
  Mahalingpur: { center: [16.3880, 75.1100], label: 'Mahalingpur' },
  Badami: { center: [15.9180, 75.6760], label: 'Badami' },
  Guledagudda: { center: [16.0500, 75.7800], label: 'Guledagudda' },
  Bilagi: { center: [16.3450, 75.6200], label: 'Bilagi' },
  Hungund: { center: [16.0600, 76.0600], label: 'Hungund' },
  Ilkal: { center: [15.9600, 76.1300], label: 'Ilkal' },
};

const DISTRICT_ALIASES: Record<string, string[]> = {
  bagalkote: ['bagalkote', 'bagalkot', 'jamkhandi', 'jamakhandi', 'mudhol', 'badami', 'ilkal', 'hungund', 'bilagi', 'guledagudda', 'rabkavi', 'mahalingpur'],
  belagavi: ['belagavi', 'belgaum', 'chikodi', 'gokak', 'athani'],
  vijayapura: ['vijayapura', 'bijapur', 'indi', 'sindagi'],
  bengaluruurban: ['bengaluru urban', 'bengaluru', 'bangalore'],
  bengalururural: ['bengaluru rural', 'doddaballapura', 'devanahalli', 'nelamangala', 'hoskote'],
  kalaburagi: ['kalaburagi', 'gulbarga'],
  mysuru: ['mysuru', 'mysore', 'nanjangud', 'hunsur'],
  shivamogga: ['shivamogga', 'shimoga', 'bhadravati', 'sagara'],
  tumakuru: ['tumakuru', 'tumkur', 'tiptur', 'sira'],
  ballari: ['ballari', 'bellary', 'sandur', 'siruguppa'],
  vijayanagara: ['vijayanagara', 'hosapete', 'hospet', 'hampi'],
  dakshinakannada: ['dakshina kannada', 'mangaluru', 'mangalore', 'bantwal', 'puttur'],
  uttarakannada: ['uttara kannada', 'karwar', 'sirsi', 'bhatkal', 'kumta'],
  chikkamagaluru: ['chikkamagaluru', 'chikmagalur'],
  chikkaballapura: ['chikkaballapura', 'chikballapur'],
  chamarajanagar: ['chamarajanagar', 'chamarajanagara'],
  ramanagara: ['ramanagara', 'ramanagar'],
};

let cachedDistrictsPromise: Promise<KarnatakaDistrictCollection> | null = null;
let cachedStatePromise: Promise<any> | null = null;

export async function fetchKarnatakaDistrictsGeoJSON(): Promise<KarnatakaDistrictCollection> {
  if (!cachedDistrictsPromise) {
    cachedDistrictsPromise = fetch('/maps/karnataka-districts.geojson')
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load Karnataka district boundaries (${res.status})`);
        }
        return res.json();
      })
      .catch((err) => {
        cachedDistrictsPromise = null;
        throw err;
      });
  }
  return cachedDistrictsPromise;
}

export async function fetchKarnatakaStateGeoJSON(): Promise<any> {
  if (!cachedStatePromise) {
    cachedStatePromise = fetch('/maps/karnataka-state.geojson')
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load Karnataka state boundary (${res.status})`);
        }
        return res.json();
      })
      .catch((err) => {
        cachedStatePromise = null;
        throw err;
      });
  }
  return cachedStatePromise;
}

export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function classifyMarker(raw: any): MapMarkerData {
  let locationCategory: LocationCategory = 'ngo';
  let categoryLabel = 'NGO';

  if (raw.type === 'ngo') {
    if (raw.has_cold_storage) {
      locationCategory = 'collection_centre';
      categoryLabel = 'Food Collection Centre (NGO)';
    } else {
      locationCategory = 'ngo';
      categoryLabel = 'Registered NGO';
    }
  } else if (raw.type === 'donor') {
    if (raw.donor_type === 'hotel') {
      locationCategory = 'hotel';
      categoryLabel = 'Hotel';
    } else {
      locationCategory = 'restaurant';
      categoryLabel =
        raw.donor_type === 'bakery'
          ? 'Bakery / Restaurant'
          : raw.donor_type === 'event_organizer'
          ? 'Event Caterer / Restaurant'
          : 'Restaurant';
    }
  } else if (raw.type === 'donation') {
    locationCategory = 'donation_centre';
    categoryLabel = 'Food Donation Centre';
  } else if (raw.type === 'volunteer') {
    locationCategory = 'volunteer';
    categoryLabel = 'Volunteer';
  }

  return {
    ...raw,
    name: typeof raw.name === 'string' ? raw.name.trim() : raw.name,
    locationCategory,
    categoryLabel,
    district: raw.district || 'Bagalkote',
  };
}

export function markerMatchesCategory(marker: MapMarkerData, category: LocationCategory): boolean {
  if (marker.locationCategory === category) return true;
  if (category === 'ngo' && marker.type === 'ngo') return true;
  return false;
}

export function markerMatchesDistrict(marker: MapMarkerData, districtName: string): boolean {
  const normDistrict = districtName.toLowerCase().replace(/\s+/g, '');
  const candidates = DISTRICT_ALIASES[normDistrict] || [districtName.toLowerCase()];

  const haystack = [marker.district, marker.city, marker.address, marker.name]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return candidates.some((term) => haystack.includes(term));
}

export async function fetchMapLocations(params?: {
  town?: string;
  type?: string;
  minCapacity?: number;
  maxDistance?: number;
}): Promise<{ markers: MapMarkerData[]; locations: any[]; counts: any }> {
  const queryParams: Record<string, string> = {};
  if (params?.town) queryParams.town = params.town;
  if (params?.type) queryParams.type = params.type;
  if (params?.minCapacity !== undefined) queryParams.minCapacity = String(params.minCapacity);
  if (params?.maxDistance !== undefined) queryParams.maxDistance = String(params.maxDistance);

  const data = await api.getMapData(Object.keys(queryParams).length ? queryParams : undefined);
  const rawMarkers = Array.isArray(data?.markers)
    ? data.markers
    : Array.isArray(data)
    ? data
    : [];

  return {
    markers: rawMarkers.map(classifyMarker),
    locations: Array.isArray(data?.locations) ? data.locations : [],
    counts: data?.counts || {},
  };
}

export async function calculateTransitRoute(
  fromLat: number,
  fromLon: number,
  toLat: number,
  toLon: number
) {
  return api.getRoute(fromLat, fromLon, toLat, toLon);
}
