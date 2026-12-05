import { db } from '../db/database.js';
import { Donation, NGOProfile } from '../types/index.js';

export interface MatchResult {
  ngo: NGOProfile;
  distance_km: number;
  match_score: number; // 0 to 100
  reasons: string[];
  is_eligible: boolean;
}

function parseMinutesFromHHMM(hhmm: string): number | null {
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function isWithinOperatingHours(operatingHours?: string): boolean | null {
  if (!operatingHours || !operatingHours.includes('-')) return null;
  const [startStr, endStr] = operatingHours.split('-');
  const start = parseMinutesFromHHMM(startStr);
  const end = parseMinutesFromHHMM(endStr);
  if (start === null || end === null) return null;

  // Evaluate in Asia/Kolkata (IST = UTC+05:30)
  const nowUtc = new Date();
  const istMinutes = (nowUtc.getUTCHours() * 60 + nowUtc.getUTCMinutes() + 330) % 1440;

  if (start <= end) {
    return istMinutes >= start && istMinutes <= end;
  }
  return istMinutes >= start || istMinutes <= end;
}

export class MatchingEngine {
  /**
   * Find and rank matching verified & available NGOs for a given donation
   */
  public static matchNGOs(donation: Donation, maxDistanceKm: number = 60): MatchResult[] {
    const now = Date.now();
    const expiryMs = Date.parse(donation.expiry_time || '');
    const deadlineMs = Date.parse(donation.pickup_deadline || '');
    const candidates = [expiryMs, deadlineMs].filter((v) => Number.isFinite(v));
    const effectiveDeadlineMs = candidates.length > 0 ? Math.min(...candidates) : now + 6 * 3600000;

    // Never recommend matches for expired or cancelled donations
    if (
      donation.status === 'expired' ||
      donation.status === 'cancelled' ||
      effectiveDeadlineMs <= now
    ) {
      return [];
    }

    // Validate donation pickup coordinates cleanly
    if (
      typeof donation.pickup_latitude !== 'number' ||
      typeof donation.pickup_longitude !== 'number' ||
      !Number.isFinite(donation.pickup_latitude) ||
      !Number.isFinite(donation.pickup_longitude)
    ) {
      return [];
    }

    // Only consider verified & available NGOs with valid coordinates
    const ngos = db.getNGOProfiles().filter(
      (ngo) =>
        ngo.verification_status === 'verified' &&
        ngo.is_available !== false &&
        typeof ngo.latitude === 'number' &&
        typeof ngo.longitude === 'number' &&
        Number.isFinite(ngo.latitude) &&
        Number.isFinite(ngo.longitude)
    );

    const allTasks = db.getVolunteerTasks();
    const allRequests = db.getDonationRequests();
    const results: MatchResult[] = [];
    const hoursRemaining = Math.max(0.1, (effectiveDeadlineMs - now) / 3600000);

    for (const ngo of ngos) {
      const distance = db.calculateDistance(
        donation.pickup_latitude,
        donation.pickup_longitude,
        ngo.latitude,
        ngo.longitude
      );

      if (!Number.isFinite(distance) || distance > maxDistanceKm) {
        continue;
      }

      let score = 0;
      const reasons: string[] = [];
      let hardDisqualified = false;

      // 1. Distance & Estimated Travel Time (35 points)
      if (distance <= 3.0) {
        score += 35;
        reasons.push(`Hyper-local proximity: ${distance} km away in ${ngo.city}`);
      } else if (distance <= 8.0) {
        score += 29;
        reasons.push(`Close proximity: ${distance} km away in ${ngo.city}`);
      } else if (distance <= 20.0) {
        score += 21;
        reasons.push(`Accessible sub-district range: ${distance} km away`);
      } else if (distance <= 40.0) {
        score += 13;
        reasons.push(`Regional transit corridor (${distance} km)`);
      } else {
        score += 6;
        reasons.push(`Extended regional distance (${distance} km)`);
      }

      // 2. Storage Capacity (20 points)
      if (ngo.available_capacity_kg >= donation.quantity_kg) {
        score += 20;
        reasons.push(
          `Ample storage capacity: ${ngo.available_capacity_kg} kg free (Batch is ${donation.quantity_kg} kg)`
        );
      } else if (ngo.available_capacity_kg >= donation.quantity_kg * 0.7) {
        score += 11;
        reasons.push(`Partial capacity available: ${ngo.available_capacity_kg} kg free`);
      } else {
        hardDisqualified = true;
        reasons.push(
          `Insufficient free storage: ${ngo.available_capacity_kg} kg free vs ${donation.quantity_kg} kg required`
        );
      }

      // 3. Category, Cold-Storage & Dietary Compatibility (20 points)
      const acceptedList = Array.isArray(ngo.accepted_categories) ? ngo.accepted_categories : [];
      const acceptsCategory = acceptedList.includes(donation.food_category);
      if (acceptsCategory) {
        score += 14;
        reasons.push(`Accepts ${donation.food_category.replace(/_/g, ' ')}`);
      } else {
        hardDisqualified = true;
        reasons.push(`Does not list ${donation.food_category.replace(/_/g, ' ')} in accepted categories`);
      }

      if (ngo.dietary_preferences === 'veg_only' && donation.is_vegetarian === false) {
        hardDisqualified = true;
        reasons.push('Dietary restriction: NGO accepts strictly vegetarian donations');
      }

      const requiresColdStorage =
        donation.food_category === 'dairy' || donation.food_category === 'beverages';
      if (requiresColdStorage) {
        if (ngo.has_cold_storage) {
          score += 6;
          reasons.push('Equipped with cold storage / refrigeration for perishable items');
        } else {
          hardDisqualified = true;
          score -= 15;
          reasons.push('Incompatible: Lacks cold storage required for dairy/chilled food');
        }
      } else if (ngo.has_cold_storage) {
        score += 6;
        reasons.push('Has backup cold storage facilities');
      }

      // 4. Expiry Urgency & Travel Feasibility (15 points)
      const estimatedTransitHours = (distance * 2.2 + 15) / 60;
      if (hoursRemaining > estimatedTransitHours * 2) {
        score += 15;
        reasons.push(`Safe window: ~${hoursRemaining.toFixed(1)} hrs before deadline`);
      } else if (hoursRemaining > estimatedTransitHours) {
        score += 10;
        reasons.push(`Urgent rescue feasible (${hoursRemaining.toFixed(1)} hrs remaining)`);
      } else {
        score += 2;
        reasons.push('Tight deadline: Rapid dispatch required');
      }

      // 5. Operating Hours, Active Workload & Historical Acceptance Performance (10 points)
      const openNow = isWithinOperatingHours(ngo.operating_hours);
      if (openNow === true) {
        score += 4;
        reasons.push(`Currently within operating hours (${ngo.operating_hours})`);
      } else if (openNow === false) {
        score -= 8;
        reasons.push(`Outside stated operating hours (${ngo.operating_hours})`);
      } else {
        score += 2;
      }

      const activeAssignments = allTasks.filter(
        (t) =>
          t.ngo_id === ngo.id &&
          ['pending', 'accepted', 'heading_to_pickup', 'picked_up', 'heading_to_delivery'].includes(
            t.status
          )
      ).length;

      if (activeAssignments <= 1) {
        score += 3;
      } else if (activeAssignments <= 3) {
        score += 1;
        reasons.push(`Moderate active queue (${activeAssignments} incoming rescues)`);
      } else {
        score -= 4;
        reasons.push(`High active workload (${activeAssignments} ongoing tasks)`);
      }

      const ngoRequests = allRequests.filter(
        (r) => r.ngo_id === ngo.id && (r.status === 'accepted' || r.status === 'rejected')
      );
      if (ngoRequests.length >= 2) {
        const acceptedCount = ngoRequests.filter((r) => r.status === 'accepted').length;
        const rate = acceptedCount / ngoRequests.length;
        if (rate >= 0.7) {
          score += 3;
          reasons.push(`Strong historical acceptance rate (${Math.round(rate * 100)}%)`);
        } else if (rate >= 0.4) {
          score += 1;
        }
      } else {
        score += 1;
      }

      const finalScore = Math.min(100, Math.max(0, Math.round(score)));
      const eligible = !hardDisqualified && finalScore >= 45 && ngo.available_capacity_kg >= 1;

      results.push({
        ngo,
        distance_km: distance,
        match_score: finalScore,
        reasons,
        is_eligible: eligible,
      });
    }

    return results.sort((a, b) => {
      if (a.is_eligible !== b.is_eligible) return a.is_eligible ? -1 : 1;
      return b.match_score - a.match_score;
    });
  }
}
