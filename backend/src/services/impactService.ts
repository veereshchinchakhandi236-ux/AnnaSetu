import { db } from '../db/database.js';
import { Donation } from '../types/index.js';

export interface ImpactFilterOptions {
  startDate?: string;
  endDate?: string;
  district?: string;
  donorId?: string;
  ngoId?: string;
  volunteerId?: string;
}

export class ImpactService {
  private static matchesDateRange(isoDate: string | undefined, startMs: number | null, endMs: number | null): boolean {
    if (!startMs && !endMs) return true;
    if (!isoDate) return false;
    const t = Date.parse(isoDate);
    if (!Number.isFinite(t)) return false;
    if (startMs && t < startMs) return false;
    if (endMs && t > endMs) return false;
    return true;
  }

  private static inferDistrict(d: Donation): string {
    const donor = db.getDonorProfileById(d.donor_id);
    if (donor?.district) return donor.district;
    const addr = (d.pickup_address || '').toLowerCase();
    if (addr.includes('bagalkot')) return 'Bagalkote';
    if (addr.includes('jamkhandi') || addr.includes('jamakhandi')) return 'Bagalkote';
    if (addr.includes('badami')) return 'Bagalkote';
    if (addr.includes('mudhol')) return 'Bagalkote';
    if (addr.includes('ilkal')) return 'Bagalkote';
    if (addr.includes('belagavi') || addr.includes('belgaum')) return 'Belagavi';
    if (addr.includes('dharwad') || addr.includes('hubballi')) return 'Dharwad';
    if (addr.includes('bengaluru') || addr.includes('bangalore')) return 'Bengaluru Urban';
    return 'Bagalkote';
  }

  public static computeAnalytics(filters: ImpactFilterOptions = {}) {
    const startMs = filters.startDate ? Date.parse(filters.startDate) : null;
    const endMs = filters.endDate ? Date.parse(filters.endDate) + 86399999 : null;
    const districtFilter = filters.district && filters.district !== 'All' ? filters.district.toLowerCase() : null;

    const allDonations = db.getDonations();
    const donors = db.getDonorProfiles();
    const ngos = db.getNGOProfiles();
    const volunteers = db.getVolunteerProfiles();
    const deliveryRecords = db.getDeliveryRecords();
    const tasks = db.getVolunteerTasks();

    const filteredDonations = allDonations.filter((d) => {
      if (filters.donorId && d.donor_id !== filters.donorId) return false;
      if (filters.ngoId && d.accepted_by_ngo_id !== filters.ngoId) return false;
      if (filters.volunteerId && d.assigned_volunteer_id !== filters.volunteerId) return false;
      if (!this.matchesDateRange(d.created_at, startMs, endMs)) return false;
      if (districtFilter) {
        const dist = this.inferDistrict(d).toLowerCase();
        if (!dist.includes(districtFilter) && !(d.pickup_address || '').toLowerCase().includes(districtFilter)) {
          return false;
        }
      }
      return true;
    });

    // Only count genuinely delivered/completed donations as rescued food (exclude cancelled/expired/available)
    const rescuedDonations = filteredDonations.filter(
      (d) => d.status === 'completed' || d.status === 'delivered'
    );
    const closedOrAttempted = filteredDonations.filter((d) =>
      ['completed', 'delivered', 'cancelled', 'expired'].includes(d.status)
    );

    const measuredRescuedKg = rescuedDonations.reduce((sum, d) => sum + (Number(d.quantity_kg) || 0), 0);
    const totalCreatedKg = filteredDonations.reduce((sum, d) => sum + (Number(d.quantity_kg) || 0), 0);
    const estimatedMealsServed = rescuedDonations.reduce((sum, d) => {
      const meals = Number(d.meals_count) || Math.round((Number(d.quantity_kg) || 0) * 2.5);
      return sum + meals;
    }, 0);

    const deliverySuccessRate =
      closedOrAttempted.length > 0
        ? Math.round((rescuedDonations.length / closedOrAttempted.length) * 100)
        : rescuedDonations.length > 0
        ? 100
        : 0;

    // Average completion time in minutes (using unique task delivery_records)
    const seenTaskIds = new Set<string>();
    const completionMinutesList: number[] = [];
    const rescuedIds = new Set(rescuedDonations.map((d) => d.id));
    for (const rec of deliveryRecords) {
      if (!rescuedIds.has(rec.donation_id) || seenTaskIds.has(rec.task_id)) continue;
      seenTaskIds.add(rec.task_id);
      const task = tasks.find((t) => t.id === rec.task_id);
      const startIso = task?.created_at || allDonations.find((d) => d.id === rec.donation_id)?.created_at;
      if (startIso && rec.delivery_time) {
        const diffMins = (Date.parse(rec.delivery_time) - Date.parse(startIso)) / 60000;
        if (Number.isFinite(diffMins) && diffMins >= 0 && diffMins < 10080) {
          completionMinutesList.push(diffMins);
        }
      }
    }

    const avgCompletionMins =
      completionMinutesList.length > 0
        ? Math.round(completionMinutesList.reduce((a, b) => a + b, 0) / completionMinutesList.length)
        : null;

    // Category distribution (measured rescued + total posted cleanly tracked)
    const categoryBuckets: Record<string, { rescuedKg: number; createdKg: number; count: number }> = {};
    for (const d of filteredDonations) {
      const cat = d.food_category || 'other';
      if (!categoryBuckets[cat]) {
        categoryBuckets[cat] = { rescuedKg: 0, createdKg: 0, count: 0 };
      }
      categoryBuckets[cat].count += 1;
      categoryBuckets[cat].createdKg += Number(d.quantity_kg) || 0;
      if (d.status === 'completed' || d.status === 'delivered') {
        categoryBuckets[cat].rescuedKg += Number(d.quantity_kg) || 0;
      }
    }

    const categoryDistribution = Object.entries(categoryBuckets).map(([category, vals]) => ({
      category,
      name: category.replace(/_/g, ' ').toUpperCase(),
      value: Math.round(vals.rescuedKg),
      rescued_kg: Math.round(vals.rescuedKg),
      created_kg: Math.round(vals.createdKg),
      donations_count: vals.count,
    }));

    // District-wise activity from actual DB records
    const districtMap: Record<
      string,
      { district: string; donations_created: number; donations_delivered: number; rescued_kg: number; estimated_meals: number; donors: number; ngos: number }
    > = {};

    const ensureDist = (name: string) => {
      if (!districtMap[name]) {
        districtMap[name] = {
          district: name,
          donations_created: 0,
          donations_delivered: 0,
          rescued_kg: 0,
          estimated_meals: 0,
          donors: 0,
          ngos: 0,
        };
      }
      return districtMap[name];
    };

    for (const d of donors) {
      if (districtFilter && !(d.district || '').toLowerCase().includes(districtFilter)) continue;
      ensureDist(d.district || 'Bagalkote').donors += 1;
    }
    for (const n of ngos) {
      if (n.verification_status !== 'verified') continue;
      if (districtFilter && !(n.district || '').toLowerCase().includes(districtFilter)) continue;
      ensureDist(n.district || 'Bagalkote').ngos += 1;
    }
    for (const don of filteredDonations) {
      const dist = this.inferDistrict(don);
      const bucket = ensureDist(dist);
      bucket.donations_created += 1;
      if (don.status === 'completed' || don.status === 'delivered') {
        bucket.donations_delivered += 1;
        bucket.rescued_kg += Number(don.quantity_kg) || 0;
        bucket.estimated_meals += Number(don.meals_count) || Math.round((Number(don.quantity_kg) || 0) * 2.5);
      }
    }

    const districtActivity = Object.values(districtMap)
      .map((item) => ({
        ...item,
        rescued_kg: Math.round(item.rescued_kg),
      }))
      .sort((a, b) => b.rescued_kg - a.rescued_kg || b.ngos - a.ngos);

    // Monthly Trends strictly computed from real database timestamps
    const monthlyMap = new Map<
      string,
      { sortKey: string; month: string; createdKg: number; rescuedKg: number; estimatedMeals: number; deliveries: number }
    >();

    for (const don of filteredDonations) {
      const dt = new Date(don.created_at);
      if (Number.isNaN(dt.getTime())) continue;
      const sortKey = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleString('en-IN', { month: 'short', year: '2-digit', timeZone: 'Asia/Kolkata' });
      if (!monthlyMap.has(sortKey)) {
        monthlyMap.set(sortKey, {
          sortKey,
          month: label,
          createdKg: 0,
          rescuedKg: 0,
          estimatedMeals: 0,
          deliveries: 0,
        });
      }
      const entry = monthlyMap.get(sortKey)!;
      entry.createdKg += Number(don.quantity_kg) || 0;
      if (don.status === 'completed' || don.status === 'delivered') {
        entry.rescuedKg += Number(don.quantity_kg) || 0;
        entry.estimatedMeals += Number(don.meals_count) || 0;
        entry.deliveries += 1;
      }
    }

    const monthlyTrends = Array.from(monthlyMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map(({ month, createdKg, rescuedKg, estimatedMeals, deliveries }) => ({
        month,
        createdKg: Math.round(createdKg),
        rescuedKg: Math.round(rescuedKg),
        meals: estimatedMeals,
        deliveries,
      }));

    return {
      measured: {
        total_donations_created: filteredDonations.length,
        donations_successfully_delivered: rescuedDonations.length,
        measured_rescued_kg: Math.round(measuredRescuedKg),
        total_posted_kg: Math.round(totalCreatedKg),
        delivery_success_rate_pct: deliverySuccessRate,
        avg_delivery_completion_mins: avgCompletionMins,
        participating_donors: donors.length,
        verified_ngos: ngos.filter((n) => n.verification_status === 'verified').length,
        active_volunteers: volunteers.filter((v) => v.availability_status !== 'offline').length,
      },
      estimated: {
        estimated_meals_served: estimatedMealsServed,
        note: 'Meals served are estimated from donor portion declarations or 2.5 meals/kg on completed deliveries only.',
      },
      district_activity: districtActivity,
      monthly_trends: monthlyTrends,
      category_distribution: categoryDistribution,
    };
  }

  public static buildCsvReport(filters: ImpactFilterOptions = {}): string {
    const analytics = this.computeAnalytics(filters);
    const lines = [
      'Metric Type,Metric Name,Value,Notes',
      `Measured,Total Donations Created,${analytics.measured.total_donations_created},Actual DB donation count`,
      `Measured,Donations Successfully Delivered,${analytics.measured.donations_successfully_delivered},Completed or delivered status only`,
      `Measured,Measured Food Rescued (kg),${analytics.measured.measured_rescued_kg},Excludes cancelled/expired/undelivered batches`,
      `Measured,Delivery Success Rate (%),${analytics.measured.delivery_success_rate_pct},Completed vs closed batches`,
      `Measured,Average Delivery Completion Time (mins),${analytics.measured.avg_delivery_completion_mins ?? 'N/A'},Verified delivery timestamps`,
      `Measured,Participating Donors,${analytics.measured.participating_donors},Registered donor profiles`,
      `Measured,Verified NGOs,${analytics.measured.verified_ngos},Admin verified NGO profiles`,
      `Measured,Active Volunteers,${analytics.measured.active_volunteers},Non-offline volunteer profiles`,
      `Estimated,Estimated Meals Served,${analytics.estimated.estimated_meals_served},${analytics.estimated.note}`,
      '',
      'District,Donors,Verified NGOs,Donations Created,Donations Delivered,Measured Rescued (kg),Estimated Meals',
      ...analytics.district_activity.map(
        (d) =>
          `"${d.district}",${d.donors},${d.ngos},${d.donations_created},${d.donations_delivered},${d.rescued_kg},${d.estimated_meals}`
      ),
    ];
    return lines.join('\n');
  }
}
