import { db } from '../db/database.js';
import { Donation, UrgencyLevel } from '../types/index.js';
import { MatchingEngine } from './matchingEngine.js';

export interface ExpiryEvaluation {
  urgency_level: UrgencyLevel;
  remaining_minutes: number;
  is_expired: boolean;
  effective_deadline_iso: string;
}

class ExpiryServiceImpl {
  private timer: NodeJS.Timeout | null = null;

  /**
   * Computes server-side UTC deadline urgency cleanly without allowing AI overrides.
   */
  public evaluateDonation(donation: Donation, nowMs: number = Date.now()): ExpiryEvaluation {
    const expiryMs = Date.parse(donation.expiry_time || '');
    const pickupMs = Date.parse(donation.pickup_deadline || '');

    // If donation is already finalized, compute remaining clock for reference without marking expired
    if (donation.status === 'completed' || donation.status === 'delivered' || donation.status === 'cancelled') {
      const refMs = Number.isFinite(expiryMs) ? expiryMs : pickupMs;
      const rem = Number.isFinite(refMs) ? Math.round((refMs - nowMs) / 60000) : 0;
      return {
        urgency_level: 'normal',
        remaining_minutes: Math.max(0, rem),
        is_expired: false,
        effective_deadline_iso: Number.isFinite(refMs) ? new Date(refMs).toISOString() : donation.pickup_deadline,
      };
    }

    const candidates = [expiryMs, pickupMs].filter((v) => Number.isFinite(v));
    const effectiveMs = candidates.length > 0 ? Math.min(...candidates) : nowMs + 6 * 3600000;
    const remainingMinutes = Math.floor((effectiveMs - nowMs) / 60000);

    if (donation.status === 'expired' || remainingMinutes <= 0) {
      return {
        urgency_level: 'expired',
        remaining_minutes: Math.max(0, remainingMinutes),
        is_expired: true,
        effective_deadline_iso: new Date(effectiveMs).toISOString(),
      };
    }

    if (remainingMinutes <= 90) {
      return {
        urgency_level: 'urgent',
        remaining_minutes: remainingMinutes,
        is_expired: false,
        effective_deadline_iso: new Date(effectiveMs).toISOString(),
      };
    }

    if (remainingMinutes <= 240) {
      return {
        urgency_level: 'attention_required',
        remaining_minutes: remainingMinutes,
        is_expired: false,
        effective_deadline_iso: new Date(effectiveMs).toISOString(),
      };
    }

    return {
      urgency_level: 'normal',
      remaining_minutes: remainingMinutes,
      is_expired: false,
      effective_deadline_iso: new Date(effectiveMs).toISOString(),
    };
  }

  public isDonationExpired(donation: Donation, nowMs: number = Date.now()): boolean {
    return this.evaluateDonation(donation, nowMs).is_expired;
  }

  public hydrateDonation(donation: Donation, nowMs: number = Date.now()): Donation {
    const evalRes = this.evaluateDonation(donation, nowMs);
    return {
      ...donation,
      urgency_level: evalRes.urgency_level,
      remaining_minutes: evalRes.remaining_minutes,
    };
  }

  /**
   * Idempotent sweep:
   * - Transitions expired unclaimed donations ('available' | 'matched') to 'expired'
   * - Marks pending donation requests for expired batches as 'expired'
   * - Sends deduplicated urgency & unclaimed expiry warnings to donors & verified NGOs
   */
  public evaluateAndSweepDonations(nowMs: number = Date.now()): {
    expiredCount: number;
    urgentCount: number;
  } {
    const donations = db.getDonations();
    let expiredCount = 0;
    let urgentCount = 0;

    for (const d of donations) {
      if (!['available', 'matched'].includes(d.status)) {
        continue;
      }

      const evalRes = this.evaluateDonation(d, nowMs);

      if (evalRes.is_expired) {
        expiredCount += 1;
        db.updateDonation(d.id, {
          status: 'expired',
          urgency_level: 'expired',
          remaining_minutes: 0,
        });

        // Expire open requests so NGOs cannot accept stale batches
        const openReqs = db
          .getDonationRequests()
          .filter((r) => r.donation_id === d.id && r.status === 'pending');
        for (const reqItem of openReqs) {
          db.updateDonationRequest(reqItem.id, {
            status: 'expired',
            responded_at: new Date(nowMs).toISOString(),
          });
        }

        const donorProf = db.getDonorProfileById(d.donor_id);
        if (donorProf?.user_id) {
          db.createNotification({
            user_id: donorProf.user_id,
            title: 'Donation Deadline Expired',
            message: `Your unclaimed surplus listing "${d.food_name}" (${d.quantity_kg} kg) passed its safety deadline and was closed to prevent unsafe distribution.`,
            type: 'donation_expired',
            link_url: '/donor/dashboard',
            dedupe_key: `expired:${d.id}`,
          });
        }
        continue;
      }

      if (evalRes.urgency_level === 'urgent') {
        urgentCount += 1;
        const donorProf = db.getDonorProfileById(d.donor_id);
        if (donorProf?.user_id) {
          db.createNotification({
            user_id: donorProf.user_id,
            title: 'Urgent: Donation Approaching Deadline',
            message: `"${d.food_name}" (${d.quantity_kg} kg) has ~${evalRes.remaining_minutes} mins remaining and has not yet been accepted.`,
            type: 'expiry_warning',
            link_url: '/donor/dashboard',
            dedupe_key: `unclaimed-urgent:${d.id}`,
          });
        }

        // Alert top 3 eligible verified NGOs once
        const matches = MatchingEngine.matchNGOs(d, 40).filter((m) => m.is_eligible).slice(0, 3);
        for (const m of matches) {
          db.createNotification({
            user_id: m.ngo.user_id,
            title: `Urgent Food Pickup (${evalRes.remaining_minutes} mins left)`,
            message: `${d.quantity_kg} kg of ${d.food_name} (${m.distance_km} km away) needs urgent rescue acceptance.`,
            type: 'expiry_warning',
            link_url: '/ngo/dashboard',
            dedupe_key: `ngo-urgent:${d.id}:${m.ngo.id}`,
          });
        }
      }
    }

    return { expiredCount, urgentCount };
  }

  public startScheduler(intervalMs: number = 60000): void {
    if (this.timer) return;
    this.evaluateAndSweepDonations();
    this.timer = setInterval(() => {
      try {
        this.evaluateAndSweepDonations();
      } catch (err) {
        console.error('Expiry scheduler sweep error:', err);
      }
    }, intervalMs);
    this.timer.unref();
  }
}

export const ExpiryService = new ExpiryServiceImpl();
