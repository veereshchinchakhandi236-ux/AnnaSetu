import { db } from '../db/database.js';
import { VolunteerProfile } from '../types/index.js';

export interface RouteInfo {
  distance_km: number;
  duration_mins: number;
  geometry: [number, number][]; // Array of [lat, lon] coordinates
  summary: string;
}

export class RoutingService {
  /**
   * Calculate route between two coordinates using OSRM with robust fallback
   */
  public static async calculateRoute(
    fromLat: number,
    fromLon: number,
    toLat: number,
    toLon: number
  ): Promise<RouteInfo> {
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${fromLon},${fromLat};${toLon},${toLat}?overview=full&geometries=geojson`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        if (data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          const distanceKm = parseFloat((route.distance / 1000).toFixed(2));
          const durationMins = Math.max(1, Math.round(route.duration / 60));
          // OSRM coordinates are [lon, lat], convert to Leaflet's [lat, lon]
          const geometry: [number, number][] = route.geometry.coordinates.map(
            (c: [number, number]) => [c[1], c[0]]
          );

          return {
            distance_km: distanceKm,
            duration_mins: durationMins,
            geometry,
            summary: `OSRM Route: ${distanceKm} km (~${durationMins} mins via Karnataka road network)`,
          };
        }
      }
    } catch (err) {
      // Fallback gracefully
    }

    // High-accuracy fallback: Haversine distance with road network curvature factor (1.28x)
    const directDistance = db.calculateDistance(fromLat, fromLon, toLat, toLon);
    const roadDistance = parseFloat((directDistance * 1.28).toFixed(2));
    // Average urban/sub-urban road transit speed: 28 km/h + 5 min pickup buffer
    const durationMins = Math.max(3, Math.round((roadDistance / 28) * 60 + 5));

    // Generate smooth interpolated polyline with slight road curve
    const steps = 8;
    const geometry: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const lat = fromLat + (toLat - fromLat) * t + Math.sin(t * Math.PI) * 0.0015;
      const lon = fromLon + (toLon - fromLon) * t + Math.sin(t * Math.PI) * 0.0015;
      geometry.push([parseFloat(lat.toFixed(5)), parseFloat(lon.toFixed(5))]);
    }

    return {
      distance_km: roadDistance,
      duration_mins: durationMins,
      geometry,
      summary: `Road Transit Estimate: ${roadDistance} km (~${durationMins} mins)`,
    };
  }

  /**
   * Find and rank available volunteers near a pickup point
   */
  public static findNearbyVolunteers(
    pickupLat: number,
    pickupLon: number,
    maxRadiusKm: number = 25
  ): { volunteer: VolunteerProfile; distance_km: number }[] {
    const volunteers = db.getVolunteerProfiles().filter(v => v.availability_status === 'available');

    const ranked = volunteers
      .map(v => {
        const dist = db.calculateDistance(pickupLat, pickupLon, v.current_latitude, v.current_longitude);
        return { volunteer: v, distance_km: dist };
      })
      .filter(item => item.distance_km <= maxRadiusKm)
      .sort((a, b) => a.distance_km - b.distance_km);

    return ranked;
  }
}
