import { db } from '../db/database.js';
import { Donation, NGOProfile } from '../types/index.js';

export interface MatchResult {
  ngo: NGOProfile;
  distance_km: number;
  match_score: number; // 0 to 100
  reasons: string[];
  is_eligible: boolean;
}

export class MatchingEngine {
  /**
   * Find and rank matching NGOs for a given donation
   */
  public static matchNGOs(donation: Donation, maxDistanceKm: number = 60): MatchResult[] {
    const ngos = db.getNGOProfiles().filter(ngo => ngo.verification_status === 'verified');
    const results: MatchResult[] = [];

    const now = new Date().getTime();
    const deadlineTime = new Date(donation.pickup_deadline).getTime();
    const hoursRemaining = Math.max(0.1, (deadlineTime - now) / 3600000);

    for (const ngo of ngos) {
      const distance = db.calculateDistance(
        donation.pickup_latitude,
        donation.pickup_longitude,
        ngo.latitude,
        ngo.longitude
      );

      // Skip if beyond max radius
      if (distance > maxDistanceKm) {
        continue;
      }

      let score = 0;
      const reasons: string[] = [];

      // 1. Distance Score (Weight: 40 points)
      if (distance <= 3.0) {
        score += 40;
        reasons.push(`Hyper-local proximity: Located only ${distance} km away in ${ngo.city}`);
      } else if (distance <= 8.0) {
        score += 32;
        reasons.push(`Close proximity: ${distance} km away in ${ngo.city}`);
      } else if (distance <= 20.0) {
        score += 24;
        reasons.push(`Accessible distance: ${distance} km away`);
      } else if (distance <= 40.0) {
        score += 15;
        reasons.push(`Within sub-district transit corridor (${distance} km)`);
      } else {
        score += 8;
        reasons.push(`Regional range (${distance} km)`);
      }

      // 2. Capacity Score (Weight: 25 points)
      if (ngo.available_capacity_kg >= donation.quantity_kg) {
        score += 25;
        reasons.push(`Ample capacity: Has ${ngo.available_capacity_kg} kg available (Donation is ${donation.quantity_kg} kg)`);
      } else if (ngo.available_capacity_kg >= donation.quantity_kg * 0.7) {
        score += 14;
        reasons.push(`Partial capacity match: ${ngo.available_capacity_kg} kg available`);
      } else {
        reasons.push(`Limited storage: Only ${ngo.available_capacity_kg} kg available`);
      }

      // 3. Category & Storage Score (Weight: 20 points)
      const acceptsCategory = ngo.accepted_categories.includes(donation.food_category);
      if (acceptsCategory) {
        score += 15;
        reasons.push(`Active requirement: Actively accepts and serves ${donation.food_category.replace('_', ' ')}`);
      } else {
        score += 5;
      }

      const requiresColdStorage = donation.food_category === 'dairy' || donation.food_category === 'beverages';
      if (requiresColdStorage) {
        if (ngo.has_cold_storage) {
          score += 5;
          reasons.push('Equipped with cold storage / refrigeration for perishable items');
        } else {
          score -= 10;
          reasons.push('Warning: Lacks cold storage for dairy/temperature-sensitive items');
        }
      } else if (ngo.has_cold_storage) {
        score += 5;
        reasons.push('Has backup refrigeration facilities');
      }

      // 4. Expiry Urgency Score (Weight: 15 points)
      // Estimated transit time ~ 2 min per km + 15 min buffer
      const estimatedTransitHours = (distance * 2 + 15) / 60;
      if (hoursRemaining > estimatedTransitHours * 2) {
        score += 15;
        reasons.push(`Safe timeline: Can complete collection ${hoursRemaining.toFixed(1)} hrs before expiry`);
      } else if (hoursRemaining > estimatedTransitHours) {
        score += 10;
        reasons.push(`Urgent pickup required within ${hoursRemaining.toFixed(1)} hours`);
      } else {
        score += 3;
        reasons.push('Tight window: Immediate rapid dispatch needed');
      }

      // Clamp score to 100
      const finalScore = Math.min(100, Math.max(10, Math.round(score)));

      results.push({
        ngo,
        distance_km: distance,
        match_score: finalScore,
        reasons,
        is_eligible: finalScore >= 40 && ngo.available_capacity_kg >= 5,
      });
    }

    // Sort descending by match score
    return results.sort((a, b) => b.match_score - a.match_score);
  }
}
