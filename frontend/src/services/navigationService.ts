export interface NavigationPoint {
  id?: string;
  name: string;
  latitude: number;
  longitude: number;
  address?: string;
  district?: string;
  type?: string;
}

export interface RouteStepInstruction {
  index: number;
  text: string;
  road: string;
  distanceMeters: number;
  timeSeconds: number;
  type: string;
  modifier?: string;
  coordinate: [number, number];
}

export interface ComputedNavRoute {
  routeIndex: number;
  name: string;
  summary: string;
  totalDistanceMeters: number;
  totalDistanceKm: number;
  totalDurationSeconds: number;
  totalDurationMins: number;
  coordinates: [number, number][];
  steps: RouteStepInstruction[];
  isAlternative: boolean;
}

export interface ActiveNavigationProgress {
  currentStepIndex: number;
  currentStep: RouteStepInstruction | null;
  nextStep: RouteStepInstruction | null;
  distanceToNextTurnMeters: number;
  remainingDistanceKm: number;
  remainingDurationMins: number;
  estimatedArrivalTime: string;
  distanceFromRouteMeters: number;
  isOffRoute: boolean;
  arrived: boolean;
}

const EARTH_RADIUS_M = 6371000;

export function distanceMetersBetween(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

/**
 * Formats distances nicely like Google Maps (e.g. "250 m" or "3.4 km")
 */
export function formatNavDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters < 1000) {
    return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDurationMins(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '1 min';
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}

export function computeEtaString(remainingSeconds: number): string {
  const arrival = new Date(Date.now() + Math.max(0, remainingSeconds) * 1000);
  return arrival.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Converts a Leaflet Routing Machine instruction object into clear Google Maps-style text.
 */
export function formatLrmInstructionText(instr: any): string {
  if (!instr) return 'Continue on route';
  if (typeof instr.text === 'string' && instr.text.trim()) {
    return instr.text.trim();
  }
  const road = instr.road ? ` onto ${instr.road}` : '';
  const dir = instr.modifier ? ` ${instr.modifier.toLowerCase()}` : '';
  switch (instr.type) {
    case 'Head':
      return `Head${dir}${road}`;
    case 'DestinationReached':
      return `Arrive at your destination${road}`;
    case 'Roundabout':
    case 'Rotary':
      return `Take roundabout${instr.exit ? ` exit ${instr.exit}` : ''}${road}`;
    case 'Turn':
    case 'Fork':
    case 'EndOfRoad':
      return `Turn${dir}${road}`;
    case 'SlightLeft':
    case 'SlightRight':
      return `Keep${dir}${road}`;
    default:
      return `Continue${dir}${road}`;
  }
}

/**
 * Evaluates live GPS progress along the active OSRM route:
 * - Nearest point along route polyline
 * - Off-route detection (> 85 meters away from road polyline)
 * - Active & upcoming maneuver step
 * - Remaining distance, duration, and ETA
 */
export function evaluateNavigationProgress(
  liveLat: number,
  liveLng: number,
  route: ComputedNavRoute
): ActiveNavigationProgress {
  const coords = route.coordinates;
  const steps = route.steps;

  let nearestCoordIdx = 0;
  let minCoordDist = Infinity;

  for (let i = 0; i < coords.length; i++) {
    const d = distanceMetersBetween(liveLat, liveLng, coords[i][0], coords[i][1]);
    if (d < minCoordDist) {
      minCoordDist = d;
      nearestCoordIdx = i;
    }
  }

  // Remaining distance along the OSRM polyline from nearestCoordIdx -> end
  let remainingMeters = 0;
  for (let i = nearestCoordIdx; i < coords.length - 1; i++) {
    remainingMeters += distanceMetersBetween(
      coords[i][0],
      coords[i][1],
      coords[i + 1][0],
      coords[i + 1][1]
    );
  }

  const dest = coords[coords.length - 1];
  const distToDest = dest ? distanceMetersBetween(liveLat, liveLng, dest[0], dest[1]) : 0;
  const arrived = distToDest <= 45 || (remainingMeters <= 45 && minCoordDist <= 60);

  // Estimate remaining seconds proportionally from OSRM total duration & distance
  const ratio =
    route.totalDistanceMeters > 0
      ? Math.min(1, Math.max(0, remainingMeters / route.totalDistanceMeters))
      : 0;
  const remainingSeconds = arrived ? 0 : Math.round(route.totalDurationSeconds * ratio);

  // Find current step closest ahead along steps
  let activeStepIdx = 0;
  let bestStepScore = Infinity;
  for (let i = 0; i < steps.length; i++) {
    const stepCoord = steps[i].coordinate;
    const d = distanceMetersBetween(liveLat, liveLng, stepCoord[0], stepCoord[1]);
    if (d < bestStepScore) {
      bestStepScore = d;
      activeStepIdx = i;
    }
  }

  // Look ahead to upcoming turn if user passed start of current step
  const nextIdx = Math.min(steps.length - 1, activeStepIdx + 1);
  const currentStep = steps[activeStepIdx] || null;
  const nextStep = nextIdx !== activeStepIdx ? steps[nextIdx] : null;
  const targetStep = nextStep || currentStep;
  const distToTurn = targetStep
    ? distanceMetersBetween(liveLat, liveLng, targetStep.coordinate[0], targetStep.coordinate[1])
    : distToDest;

  return {
    currentStepIndex: activeStepIdx,
    currentStep,
    nextStep,
    distanceToNextTurnMeters: Math.round(distToTurn),
    remainingDistanceKm: Math.round((remainingMeters / 1000) * 10) / 10,
    remainingDurationMins: arrived ? 0 : Math.max(1, Math.round(remainingSeconds / 60)),
    estimatedArrivalTime: computeEtaString(remainingSeconds),
    distanceFromRouteMeters: Math.round(minCoordDist),
    isOffRoute: minCoordDist > 90 && !arrived,
    arrived,
  };
}

export interface PlaceSearchResult {
  id: string;
  name: string;
  displayName: string;
  latitude: number;
  longitude: number;
  category?: string;
}

/**
 * Queries OpenStreetMap Nominatim for real places/landmarks prioritized in Karnataka.
 */
export async function searchPlacesInKarnataka(query: string): Promise<PlaceSearchResult[]> {
  const clean = query.trim();
  if (!clean || clean.length < 2) return [];

  const qWithRegion = /karnataka|india|bagalkot|bengaluru|mysuru|hubballi|belagavi|mangaluru/i.test(clean)
    ? clean
    : `${clean}, Karnataka, India`;

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=in&viewbox=74.0,18.5,78.6,11.5&q=${encodeURIComponent(
    qWithRegion
  )}`;

  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Place search failed with status ${res.status}`);
  }

  const rows: any[] = await res.json();
  if (!Array.isArray(rows)) return [];

  return rows
    .map((item, idx) => ({
      id: `osm-${item.place_id || idx}`,
      name: item.name || String(item.display_name || clean).split(',')[0].trim(),
      displayName: String(item.display_name || clean),
      latitude: parseFloat(item.lat),
      longitude: parseFloat(item.lon),
      category: item.type || item.category || 'place',
    }))
    .filter((p) => Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
}

/**
 * Resolves a human-readable address label from a map coordinate via Nominatim reverse geocoding.
 */
export async function reverseGeocodePlace(lat: number, lng: number): Promise<{ name: string; address: string }> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = await res.json();
      const shortName =
        data?.name ||
        data?.address?.amenity ||
        data?.address?.road ||
        data?.address?.suburb ||
        data?.address?.town ||
        data?.address?.city ||
        data?.address?.state_district;
      if (shortName) {
        return {
          name: String(shortName),
          address: String(data.display_name || `${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`),
        };
      }
    }
  } catch {
    // Graceful coordinate fallback below
  }
  return {
    name: `Selected Place (${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E)`,
    address: `${lat.toFixed(5)}° N, ${lng.toFixed(5)}° E`,
  };
}
