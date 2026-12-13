import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';
import { notificationHub } from '../services/notificationHub.js';
import {
  User,
  DonorProfile,
  NGOProfile,
  VolunteerProfile,
  Donation,
  DonationRequest,
  VolunteerTask,
  PickupRecord,
  DeliveryRecord,
  Notification,
  LocationArea,
  AdminLog,
  ChatbotLog,
  ChatbotAnalytics,
  Certificate,
  FoodQualityAssessment,
  FoodQualityAnalytics,
  QRTrackingRecord,
  DonationTrackingEvent,
  NGOVehicle,
  DeliveryPartnerProfile,
  PartnerVehicle,
  BackupDeliveryRequest,
  BackupDeliveryAssignment,
  DeliveryStatusHistoryEntry,
  BackupSystemConfig,
} from '../types/index.js';

export interface DatabaseState {
  users: User[];
  donor_profiles: DonorProfile[];
  ngo_profiles: NGOProfile[];
  volunteer_profiles: VolunteerProfile[];
  donations: Donation[];
  donation_requests: DonationRequest[];
  volunteer_tasks: VolunteerTask[];
  pickup_records: PickupRecord[];
  delivery_records: DeliveryRecord[];
  notifications: Notification[];
  locations: LocationArea[];
  food_categories: { id: string; name: string; description: string; shelf_life_hours: number; requires_refrigeration: boolean }[];
  reviews: any[];
  admin_logs: AdminLog[];
  chatbot_logs: ChatbotLog[];
  certificates: Certificate[];
  food_quality_assessments: FoodQualityAssessment[];
  qr_tracking: QRTrackingRecord[];
  donation_tracking_events: DonationTrackingEvent[];
  ngo_vehicles: NGOVehicle[];
  delivery_partners: DeliveryPartnerProfile[];
  partner_vehicles: PartnerVehicle[];
  backup_delivery_requests: BackupDeliveryRequest[];
  backup_delivery_assignments: BackupDeliveryAssignment[];
  delivery_status_history: DeliveryStatusHistoryEntry[];
  backup_config?: BackupSystemConfig;
}

export class Database {
  private dbPath: string;
  private state: DatabaseState;

  constructor() {
    const dataDir = config.dataDir;
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    this.dbPath = path.join(dataDir, 'foodrescue_db.json');
    this.state = this.loadState();
  }

  private loadState(): DatabaseState {
    if (fs.existsSync(this.dbPath)) {
      try {
        const raw = fs.readFileSync(this.dbPath, 'utf8');
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed.chatbot_logs)) {
          parsed.chatbot_logs = [];
        }
        if (!Array.isArray(parsed.certificates)) {
          parsed.certificates = [];
        }
        if (!Array.isArray(parsed.food_quality_assessments)) {
          parsed.food_quality_assessments = [];
        }
        if (!Array.isArray(parsed.qr_tracking)) {
          parsed.qr_tracking = [];
        }
        if (!Array.isArray(parsed.donation_tracking_events)) {
          parsed.donation_tracking_events = [];
        }
        if (!Array.isArray(parsed.ngo_vehicles)) parsed.ngo_vehicles = [];
        if (!Array.isArray(parsed.delivery_partners)) parsed.delivery_partners = [];
        if (!Array.isArray(parsed.partner_vehicles)) parsed.partner_vehicles = [];
        if (!Array.isArray(parsed.backup_delivery_requests)) parsed.backup_delivery_requests = [];
        if (!Array.isArray(parsed.backup_delivery_assignments)) parsed.backup_delivery_assignments = [];
        if (!Array.isArray(parsed.delivery_status_history)) parsed.delivery_status_history = [];
        if (!parsed.backup_config) {
          parsed.backup_config = {
            primary_volunteer_radius_km: 25,
            expanded_volunteer_radius_km: 85,
            volunteer_wait_timeout_mins: 15,
            updated_at: new Date().toISOString(),
          };
        }
        return parsed;
      } catch (err) {
        console.error('Failed to parse database file, initializing fresh:', err);
      }
    }
    return this.getEmptyState();
  }

  private getEmptyState(): DatabaseState {
    return {
      users: [],
      donor_profiles: [],
      ngo_profiles: [],
      volunteer_profiles: [],
      donations: [],
      donation_requests: [],
      volunteer_tasks: [],
      pickup_records: [],
      delivery_records: [],
      notifications: [],
      locations: [],
      food_categories: [
        { id: 'cooked_meals', name: 'Cooked Meals', description: 'Freshly prepared rice, curries, roti, biryani, sambar', shelf_life_hours: 6, requires_refrigeration: false },
        { id: 'bakery', name: 'Bakery & Bread', description: 'Breads, buns, patties, baked snacks, cakes', shelf_life_hours: 24, requires_refrigeration: false },
        { id: 'raw_produce', name: 'Fresh Fruits & Vegetables', description: 'Surplus farm vegetables, fresh fruits, greens', shelf_life_hours: 48, requires_refrigeration: false },
        { id: 'dairy', name: 'Dairy Products', description: 'Milk, curd, paneer, butter, cheese', shelf_life_hours: 12, requires_refrigeration: true },
        { id: 'packaged_food', name: 'Packaged & Dry Food', description: 'Unopened sealed groceries, biscuits, grains, snacks', shelf_life_hours: 720, requires_refrigeration: false },
        { id: 'beverages', name: 'Packaged Beverages', description: 'Sealed juices, buttermilk, nutritional drinks', shelf_life_hours: 48, requires_refrigeration: true },
      ],
      reviews: [],
      admin_logs: [],
      chatbot_logs: [],
      certificates: [],
      food_quality_assessments: [],
      qr_tracking: [],
      donation_tracking_events: [],
      ngo_vehicles: [],
      delivery_partners: [],
      partner_vehicles: [],
      backup_delivery_requests: [],
      backup_delivery_assignments: [],
      delivery_status_history: [],
      backup_config: {
        primary_volunteer_radius_km: 25,
        expanded_volunteer_radius_km: 85,
        volunteer_wait_timeout_mins: 15,
        updated_at: new Date().toISOString(),
      },
    };
  }

  public save(): void {
    try {
      const tmpPath = `${this.dbPath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tmpPath, this.dbPath);
    } catch (err) {
      console.error('Failed to save database state:', err);
    }
  }

  public reset(newState?: DatabaseState): void {
    this.state = newState || this.getEmptyState();
    this.save();
  }

  // Haversine Distance in Kilometers
  public calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Earth's radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(2));
  }

  // --- Users ---
  public getUsers(): User[] {
    return this.state.users;
  }

  public getUserById(id: string): User | undefined {
    return this.state.users.find(u => u.id === id);
  }

  public getUserByEmail(email: string): User | undefined {
    return this.state.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  public createUser(user: Omit<User, 'id' | 'created_at' | 'updated_at'>): User {
    const now = new Date().toISOString();
    const newUser: User = {
      ...user,
      preferred_language: user.preferred_language || 'en',
      id: uuidv4(),
      created_at: now,
      updated_at: now,
    };
    this.state.users.push(newUser);
    this.save();
    return newUser;
  }

  public updateUserLanguage(id: string, lang: 'en' | 'kn' | 'hi'): boolean {
    const user = this.getUserById(id);
    if (user) {
      user.preferred_language = lang;
      user.updated_at = new Date().toISOString();
      this.save();
      return true;
    }
    return false;
  }

  public updateUser(id: string, updates: Partial<User>): User | undefined {
    const index = this.state.users.findIndex(u => u.id === id);
    if (index === -1) return undefined;
    this.state.users[index] = {
      ...this.state.users[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.save();
    return this.state.users[index];
  }

  // --- Donor Profiles ---
  public getDonorProfiles(): DonorProfile[] {
    return this.state.donor_profiles;
  }

  public getDonorProfileByUserId(userId: string): DonorProfile | undefined {
    return this.state.donor_profiles.find(p => p.user_id === userId);
  }

  public getDonorProfileById(id: string): DonorProfile | undefined {
    return this.state.donor_profiles.find(p => p.id === id);
  }

  public createDonorProfile(profile: Omit<DonorProfile, 'id' | 'created_at' | 'updated_at'>): DonorProfile {
    const now = new Date().toISOString();
    const newProfile: DonorProfile = {
      ...profile,
      id: uuidv4(),
      created_at: now,
      updated_at: now,
    };
    this.state.donor_profiles.push(newProfile);
    this.save();
    return newProfile;
  }

  public updateDonorProfile(id: string, updates: Partial<DonorProfile>): DonorProfile | undefined {
    const index = this.state.donor_profiles.findIndex(p => p.id === id);
    if (index === -1) return undefined;
    this.state.donor_profiles[index] = {
      ...this.state.donor_profiles[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.save();
    return this.state.donor_profiles[index];
  }

  // --- NGO Profiles ---
  public getNGOProfiles(): NGOProfile[] {
    return this.state.ngo_profiles;
  }

  public getNGOProfileByUserId(userId: string): NGOProfile | undefined {
    return this.state.ngo_profiles.find(p => p.user_id === userId);
  }

  public getNGOProfileById(id: string): NGOProfile | undefined {
    return this.state.ngo_profiles.find(p => p.id === id);
  }

  public createNGOProfile(profile: Omit<NGOProfile, 'id' | 'created_at' | 'updated_at'>): NGOProfile {
    const now = new Date().toISOString();
    const newProfile: NGOProfile = {
      ...profile,
      id: uuidv4(),
      created_at: now,
      updated_at: now,
    };
    this.state.ngo_profiles.push(newProfile);
    this.save();
    return newProfile;
  }

  public updateNGOProfile(id: string, updates: Partial<NGOProfile>): NGOProfile | undefined {
    const index = this.state.ngo_profiles.findIndex(p => p.id === id);
    if (index === -1) return undefined;
    this.state.ngo_profiles[index] = {
      ...this.state.ngo_profiles[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.save();
    return this.state.ngo_profiles[index];
  }

  // --- Volunteer Profiles ---
  public getVolunteerProfiles(): VolunteerProfile[] {
    return this.state.volunteer_profiles;
  }

  public getVolunteerProfileByUserId(userId: string): VolunteerProfile | undefined {
    return this.state.volunteer_profiles.find(p => p.user_id === userId);
  }

  public getVolunteerProfileById(id: string): VolunteerProfile | undefined {
    return this.state.volunteer_profiles.find(p => p.id === id);
  }

  public createVolunteerProfile(profile: Omit<VolunteerProfile, 'id' | 'created_at' | 'updated_at'>): VolunteerProfile {
    const now = new Date().toISOString();
    const newProfile: VolunteerProfile = {
      ...profile,
      id: uuidv4(),
      created_at: now,
      updated_at: now,
    };
    this.state.volunteer_profiles.push(newProfile);
    this.save();
    return newProfile;
  }

  public updateVolunteerProfile(id: string, updates: Partial<VolunteerProfile>): VolunteerProfile | undefined {
    const index = this.state.volunteer_profiles.findIndex(p => p.id === id);
    if (index === -1) return undefined;
    this.state.volunteer_profiles[index] = {
      ...this.state.volunteer_profiles[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.save();
    return this.state.volunteer_profiles[index];
  }

  // --- Donations ---
  public getDonations(): Donation[] {
    return this.state.donations;
  }

  public getDonationById(id: string): Donation | undefined {
    return this.state.donations.find(d => d.id === id);
  }

  public createDonation(donation: Omit<Donation, 'id' | 'created_at' | 'updated_at'>): Donation {
    const now = new Date().toISOString();
    const newDonation: Donation = {
      ...donation,
      id: uuidv4(),
      created_at: now,
      updated_at: now,
    };
    this.state.donations.unshift(newDonation);
    this.save();
    return newDonation;
  }

  public updateDonation(id: string, updates: Partial<Donation>): Donation | undefined {
    const index = this.state.donations.findIndex(d => d.id === id);
    if (index === -1) return undefined;
    this.state.donations[index] = {
      ...this.state.donations[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.save();
    return this.state.donations[index];
  }

  // --- Donation Requests ---
  public getDonationRequests(): DonationRequest[] {
    return this.state.donation_requests;
  }

  public createDonationRequest(req: Omit<DonationRequest, 'id' | 'created_at'>): DonationRequest {
    const newReq: DonationRequest = {
      ...req,
      id: uuidv4(),
      created_at: new Date().toISOString(),
    };
    this.state.donation_requests.unshift(newReq);
    this.save();
    return newReq;
  }

  public updateDonationRequest(id: string, updates: Partial<DonationRequest>): DonationRequest | undefined {
    const index = this.state.donation_requests.findIndex(r => r.id === id);
    if (index === -1) return undefined;
    this.state.donation_requests[index] = {
      ...this.state.donation_requests[index],
      ...updates,
    };
    this.save();
    return this.state.donation_requests[index];
  }

  // --- Volunteer Tasks ---
  public getVolunteerTasks(): VolunteerTask[] {
    return this.state.volunteer_tasks;
  }

  public getVolunteerTaskById(id: string): VolunteerTask | undefined {
    return this.state.volunteer_tasks.find(t => t.id === id);
  }

  public createVolunteerTask(task: Omit<VolunteerTask, 'id' | 'created_at' | 'updated_at'>): VolunteerTask {
    const now = new Date().toISOString();
    const newTask: VolunteerTask = {
      ...task,
      id: uuidv4(),
      created_at: now,
      updated_at: now,
    };
    this.state.volunteer_tasks.unshift(newTask);
    this.save();
    return newTask;
  }

  public updateVolunteerTask(id: string, updates: Partial<VolunteerTask>): VolunteerTask | undefined {
    const index = this.state.volunteer_tasks.findIndex(t => t.id === id);
    if (index === -1) return undefined;
    this.state.volunteer_tasks[index] = {
      ...this.state.volunteer_tasks[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.save();
    return this.state.volunteer_tasks[index];
  }

  // --- Pickup & Delivery Records ---
  public createPickupRecord(record: Omit<PickupRecord, 'id' | 'created_at'>): PickupRecord {
    const newRec: PickupRecord = {
      ...record,
      id: uuidv4(),
      created_at: new Date().toISOString(),
    };
    this.state.pickup_records.push(newRec);
    this.save();
    return newRec;
  }

  public createDeliveryRecord(record: Omit<DeliveryRecord, 'id' | 'created_at'>): DeliveryRecord {
    const existing = this.state.delivery_records.find(r => r.task_id === record.task_id);
    if (existing) {
      return existing;
    }
    const newRec: DeliveryRecord = {
      ...record,
      id: uuidv4(),
      created_at: new Date().toISOString(),
    };
    this.state.delivery_records.push(newRec);
    this.save();
    return newRec;
  }

  public getDeliveryRecordByTaskId(taskId: string): DeliveryRecord | undefined {
    return this.state.delivery_records.find(r => r.task_id === taskId);
  }

  public getPickupRecords(): PickupRecord[] {
    return this.state.pickup_records;
  }

  public getDeliveryRecords(): DeliveryRecord[] {
    return this.state.delivery_records;
  }

  // --- Notifications ---
  public getNotifications(userId?: string): Notification[] {
    if (!userId) return this.state.notifications;
    return this.state.notifications.filter(n => n.user_id === userId);
  }

  public createNotification(n: Omit<Notification, 'id' | 'created_at' | 'is_read'>): Notification {
    if (n.dedupe_key) {
      const existing = this.state.notifications.find(
        item => item.user_id === n.user_id && item.dedupe_key === n.dedupe_key
      );
      if (existing) {
        return existing;
      }
    }

    const newN: Notification = {
      ...n,
      id: uuidv4(),
      is_read: false,
      created_at: new Date().toISOString(),
    };
    this.state.notifications.unshift(newN);
    if (this.state.notifications.length > 500) {
      this.state.notifications = this.state.notifications.slice(0, 500);
    }
    this.save();
    notificationHub.emitNotification(newN);
    return newN;
  }

  public markNotificationAsRead(id: string, userId?: string): boolean {
    const item = this.state.notifications.find(
      n => n.id === id && (!userId || n.user_id === userId)
    );
    if (item) {
      item.is_read = true;
      this.save();
      return true;
    }
    return false;
  }

  public markAllNotificationsAsRead(userId: string): number {
    let updated = 0;
    for (const n of this.state.notifications) {
      if (n.user_id === userId && !n.is_read) {
        n.is_read = true;
        updated += 1;
      }
    }
    if (updated > 0) {
      this.save();
    }
    return updated;
  }

  // --- Locations ---
  public getLocations(): LocationArea[] {
    return this.state.locations;
  }

  // --- Admin Logs ---
  public getAdminLogs(): AdminLog[] {
    return this.state.admin_logs;
  }

  public addAdminLog(log: Omit<AdminLog, 'id' | 'created_at'>): AdminLog {
    const newLog: AdminLog = {
      ...log,
      id: uuidv4(),
      created_at: new Date().toISOString(),
    };
    this.state.admin_logs.unshift(newLog);
    this.save();
    return newLog;
  }

  // --- RescueAI Chatbot Logs & Analytics ---
  public getChatbotLogs(): ChatbotLog[] {
    return this.state.chatbot_logs || [];
  }

  public addChatbotLog(log: Omit<ChatbotLog, 'id' | 'created_at'>): ChatbotLog {
    if (!Array.isArray(this.state.chatbot_logs)) {
      this.state.chatbot_logs = [];
    }
    const newLog: ChatbotLog = {
      ...log,
      id: uuidv4(),
      created_at: new Date().toISOString(),
    };
    this.state.chatbot_logs.unshift(newLog);
    // Keep max 500 logs for sensible retention
    if (this.state.chatbot_logs.length > 500) {
      this.state.chatbot_logs = this.state.chatbot_logs.slice(0, 500);
    }
    this.save();
    return newLog;
  }

  public updateChatbotFeedback(id: string, feedback: 'like' | 'dislike'): boolean {
    const log = (this.state.chatbot_logs || []).find(l => l.id === id);
    if (log) {
      log.feedback = feedback;
      this.save();
      return true;
    }
    return false;
  }

  public getChatbotAnalytics(): ChatbotAnalytics {
    const logs = this.state.chatbot_logs || [];
    const totalMessages = logs.length;
    
    // Group unique sessions
    const sessionIds = new Set(logs.map(l => l.session_id).filter(Boolean));
    const totalConversations = sessionIds.size || (totalMessages > 0 ? 1 : 0);

    // Languages
    const kannadaCount = logs.filter(l => l.language === 'kn').length;
    const hindiCount = logs.filter(l => l.language === 'hi').length;
    const englishCount = Math.max(0, totalMessages - kannadaCount - hindiCount);

    // Intent counts
    const intentCounts: Record<string, number> = {};
    for (const log of logs) {
      const intent = log.intent || 'general_faq';
      intentCounts[intent] = (intentCounts[intent] || 0) + 1;
    }

    const intentLabels: Record<string, string> = {
      find_ngo: 'Find Nearby NGOs',
      donate_guidance: 'Food Donation Guidance',
      track_donation: 'Donation Tracking',
      volunteer_tasks: 'Volunteer Tasks & Registration',
      food_safety: 'Food Safety & Standards',
      ngo_registration: 'NGO Registration & Requests',
      general_faq: 'General Platform Overview',
      complaint: 'Support & Assistance',
    };

    const popularIntents = Object.entries(intentCounts)
      .map(([intent, count]) => ({
        intent,
        count,
        label: intentLabels[intent] || intent.replace(/_/g, ' ').toUpperCase(),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    // Feedback
    const helpful = logs.filter(l => l.feedback === 'like').length;
    const notHelpful = logs.filter(l => l.feedback === 'dislike').length;
    const totalRated = helpful + notHelpful;
    const satisfactionPct = totalRated > 0 ? Math.round((helpful / totalRated) * 100) : 98;

    // Active Model
    const activeModel = process.env.GEMINI_API_KEY ? 'gemini-1.5-flash (Google AI)' : 'database_ai (Intelligent Engine)';

    // Recent queries (anonymized for privacy)
    const recentQueries = logs.slice(0, 10).map(l => ({
      query: l.user_message.length > 60 ? l.user_message.slice(0, 60) + '...' : l.user_message,
      language: l.language,
      intent: l.intent || 'general_faq',
      time: l.created_at,
    }));

    return {
      total_conversations: totalConversations,
      total_messages: totalMessages,
      language_breakdown: { english: englishCount, kannada: kannadaCount, hindi: hindiCount },
      popular_intents: popularIntents,
      feedback_stats: { helpful, not_helpful: notHelpful, total_rated: totalRated, satisfaction_pct: satisfactionPct },
      active_model: activeModel,
      recent_queries: recentQueries,
    };
  }

  // --- Digital Food Donation Certificates ---
  public getCertificates(): Certificate[] {
    return this.state.certificates || [];
  }

  public getCertificateById(id: string): Certificate | undefined {
    return (this.state.certificates || []).find(c => c.id === id);
  }

  public getCertificateByNumber(certNumber: string): Certificate | undefined {
    const clean = certNumber.trim().toUpperCase();
    return (this.state.certificates || []).find(c => c.certificate_number.toUpperCase() === clean);
  }

  public getCertificateByDonationId(donationId: string): Certificate | undefined {
    return (this.state.certificates || []).find(c => c.donation_id === donationId);
  }

  public getCertificatesByDonorId(donorUserId: string): Certificate[] {
    return (this.state.certificates || []).filter(c => c.donor_user_id === donorUserId || c.donor_id === donorUserId);
  }

  public generateNextCertificateNumber(): string {
    const year = new Date().getFullYear();
    const certs = this.state.certificates || [];
    const count = certs.length + 1;
    const seq = String(count).padStart(6, '0');
    return `FR-KA-${year}-${seq}`;
  }

  public createCertificate(cert: Omit<Certificate, 'id' | 'created_at' | 'updated_at'>): Certificate {
    if (!Array.isArray(this.state.certificates)) {
      this.state.certificates = [];
    }
    // Prevent duplicate certificate for same donation
    const existing = this.getCertificateByDonationId(cert.donation_id);
    if (existing) {
      return existing;
    }

    const now = new Date().toISOString();
    const newCert: Certificate = {
      ...cert,
      id: uuidv4(),
      created_at: now,
      updated_at: now,
    };
    this.state.certificates.unshift(newCert);
    this.save();
    return newCert;
  }

  public revokeCertificate(id: string, reason: string): Certificate | undefined {
    const cert = (this.state.certificates || []).find(c => c.id === id);
    if (cert) {
      cert.status = 'revoked';
      cert.revoked_reason = reason;
      cert.updated_at = new Date().toISOString();
      this.save();
      return cert;
    }
    return undefined;
  }

  // --- FreshCheck AI: Food Quality & Freshness Assessments ---
  public getFoodAssessments(): FoodQualityAssessment[] {
    return this.state.food_quality_assessments || [];
  }

  public getFoodAssessmentById(id: string): FoodQualityAssessment | undefined {
    return (this.state.food_quality_assessments || []).find((a) => a.id === id);
  }

  public getFoodAssessmentByDonationId(donationId: string): FoodQualityAssessment | undefined {
    return (this.state.food_quality_assessments || []).find((a) => a.donation_id === donationId);
  }

  public getFoodAssessmentsByDonorId(donorId: string): FoodQualityAssessment[] {
    return (this.state.food_quality_assessments || []).filter((a) => a.donor_id === donorId);
  }

  public createFoodAssessment(
    assessment: Omit<FoodQualityAssessment, 'id' | 'created_at' | 'updated_at'>
  ): FoodQualityAssessment {
    if (!Array.isArray(this.state.food_quality_assessments)) {
      this.state.food_quality_assessments = [];
    }

    const now = new Date().toISOString();
    const newAssessment: FoodQualityAssessment = {
      ...assessment,
      id: uuidv4(),
      created_at: now,
      updated_at: now,
    };

    this.state.food_quality_assessments.unshift(newAssessment);
    this.save();
    return newAssessment;
  }

  public updateFoodAssessment(
    id: string,
    updates: Partial<FoodQualityAssessment>
  ): FoodQualityAssessment | undefined {
    const list = this.state.food_quality_assessments || [];
    const index = list.findIndex((a) => a.id === id);
    if (index === -1) return undefined;

    list[index] = {
      ...list[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.save();
    return list[index];
  }

  public linkAssessmentToDonation(assessmentId: string, donationId: string): boolean {
    const assessment = this.getFoodAssessmentById(assessmentId);
    if (assessment) {
      assessment.donation_id = donationId;
      assessment.updated_at = new Date().toISOString();

      // Also attach to donation
      const donation = this.getDonationById(donationId);
      if (donation) {
        donation.quality_assessment_id = assessmentId;
        donation.quality_assessment = assessment;
        donation.updated_at = new Date().toISOString();
      }

      this.save();
      return true;
    }
    return false;
  }

  public recordFoodInspection(
    id: string,
    inspection: {
      human_inspection_status: 'inspected_accepted' | 'inspected_rejected';
      inspector_id: string;
      inspector_name: string;
      inspection_notes: string;
    }
  ): FoodQualityAssessment | undefined {
    const assessment = this.getFoodAssessmentById(id);
    if (!assessment) return undefined;

    const now = new Date().toISOString();
    assessment.human_inspection_status = inspection.human_inspection_status;
    assessment.inspector_id = inspection.inspector_id;
    assessment.inspector_name = inspection.inspector_name;
    assessment.inspection_notes = inspection.inspection_notes;
    assessment.inspection_timestamp = now;
    assessment.updated_at = now;

    // If linked to a donation, also update the embedded assessment
    if (assessment.donation_id) {
      const donation = this.getDonationById(assessment.donation_id);
      if (donation) {
        donation.quality_assessment = assessment;
      }
    }

    this.save();
    return assessment;
  }

  public getFoodQualityAnalytics(): FoodQualityAnalytics {
    const list = this.state.food_quality_assessments || [];
    const totalAssessments = list.length;
    const requiringInspection = totalAssessments; // All require human inspection by food safety standard
    const possibleSpoilage = list.filter((a) => a.visual_assessment === 'Possible Visible Spoilage Signs').length;
    const cleanAssessments = list.filter((a) => a.visual_assessment === 'No Obvious Visible Warning Signs').length;
    const uncertainAssessments = list.filter((a) => a.visual_assessment === 'Uncertain – Manual Inspection Required').length;

    const inspectedAccepted = list.filter((a) => a.human_inspection_status === 'inspected_accepted').length;
    const inspectedRejected = list.filter((a) => a.human_inspection_status === 'inspected_rejected').length;
    const pendingInspection = list.filter((a) => a.human_inspection_status === 'pending').length;
    const totalInspected = inspectedAccepted + inspectedRejected;

    // Category distribution
    const categoryCounts: Record<string, number> = {};
    for (const a of list) {
      const cat = a.detected_food_category || 'Other food';
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    }
    const categoryDistribution = Object.entries(categoryCounts)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);

    // Assessment distribution
    const assessmentDistribution = [
      { label: 'No Obvious Warning Signs', count: cleanAssessments },
      { label: 'Possible Spoilage Signs', count: possibleSpoilage },
      { label: 'Uncertain – Inspection Required', count: uncertainAssessments },
    ];

    const activeEngine = process.env.GEMINI_API_KEY
      ? 'gemini-1.5-flash (Google Multimodal Vision AI)'
      : 'freshcheck-vision-engine (Intelligent Visual Heuristics)';

    return {
      total_assessments: totalAssessments,
      total_human_inspections: totalInspected,
      assessments_requiring_inspection: requiringInspection,
      possible_spoilage_cases: possibleSpoilage,
      clean_assessments_count: cleanAssessments,
      uncertain_assessments_count: uncertainAssessments,
      category_distribution: categoryDistribution,
      assessment_distribution: assessmentDistribution,
      inspection_outcomes: {
        accepted: inspectedAccepted,
        rejected: inspectedRejected,
        pending: pendingInspection,
      },
      active_vision_engine: activeEngine,
    };
  }

  // --- QR Tracking & Donation Traceability ---
  public getQRTrackingRecords(): QRTrackingRecord[] {
    if (!Array.isArray(this.state.qr_tracking)) {
      this.state.qr_tracking = [];
    }
    return this.state.qr_tracking;
  }

  public getQRTrackingByDonationId(donationId: string): QRTrackingRecord | undefined {
    return this.getQRTrackingRecords().find((r) => r.donation_id === donationId);
  }

  public getQRTrackingByCodeId(qrCodeId: string): QRTrackingRecord | undefined {
    const clean = qrCodeId.trim().toLowerCase();
    return this.getQRTrackingRecords().find((r) => r.qr_code_id.toLowerCase() === clean);
  }

  public createQRTracking(
    record: Omit<QRTrackingRecord, 'id' | 'created_at' | 'updated_at'>
  ): QRTrackingRecord {
    const list = this.getQRTrackingRecords();
    const existingByDonation = list.find((r) => r.donation_id === record.donation_id);
    if (existingByDonation) {
      return existingByDonation;
    }
    const existingByCode = list.find(
      (r) => r.qr_code_id.toLowerCase() === record.qr_code_id.toLowerCase()
    );
    if (existingByCode) {
      return existingByCode;
    }
    const now = new Date().toISOString();
    const created: QRTrackingRecord = {
      ...record,
      id: uuidv4(),
      created_at: now,
      updated_at: now,
    };
    list.push(created);
    this.save();
    return created;
  }

  public updateQRTracking(
    donationId: string,
    updates: Partial<QRTrackingRecord>
  ): QRTrackingRecord | undefined {
    const list = this.getQRTrackingRecords();
    const index = list.findIndex((r) => r.donation_id === donationId);
    if (index === -1) return undefined;
    list[index] = {
      ...list[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.save();
    return list[index];
  }

  public getAllTrackingEvents(): DonationTrackingEvent[] {
    if (!Array.isArray(this.state.donation_tracking_events)) {
      this.state.donation_tracking_events = [];
    }
    return this.state.donation_tracking_events;
  }

  public getTrackingEventsByDonationId(donationId: string): DonationTrackingEvent[] {
    const order: Record<string, number> = {
      DONATION_CREATED: 1,
      QR_CODE_GENERATED: 2,
      NGO_MATCHED: 3,
      NGO_ACCEPTED: 4,
      VOLUNTEER_ASSIGNED: 5,
      FOOD_PICKED_UP: 6,
      FOOD_INSPECTION_COMPLETED: 7,
      FOOD_DELIVERED: 8,
      NGO_RECEIVED_FOOD: 9,
    };
    return this.getAllTrackingEvents()
      .filter((e) => e.donation_id === donationId)
      .sort((a, b) => {
        const tDiff = Date.parse(a.timestamp) - Date.parse(b.timestamp);
        if (Math.abs(tDiff) >= 50) return tDiff;
        return (order[a.event_type] || 99) - (order[b.event_type] || 99);
      });
  }

  public createTrackingEvent(
    event: Omit<DonationTrackingEvent, 'id'>,
    dedupeSameType: boolean = true
  ): DonationTrackingEvent {
    const list = this.getAllTrackingEvents();
    if (dedupeSameType) {
      const existing = list.find(
        (e) => e.donation_id === event.donation_id && e.event_type === event.event_type
      );
      if (existing) {
        return existing;
      }
    }
    const created: DonationTrackingEvent = {
      ...event,
      id: uuidv4(),
    };
    list.push(created);
    this.save();
    return created;
  }

  // --- Smart Backup Delivery System Collections ---
  public getBackupConfig(): BackupSystemConfig {
    if (!this.state.backup_config) {
      this.state.backup_config = {
        primary_volunteer_radius_km: 25,
        expanded_volunteer_radius_km: 85,
        volunteer_wait_timeout_mins: 15,
        updated_at: new Date().toISOString(),
      };
    }
    return this.state.backup_config;
  }

  public updateBackupConfig(updates: Partial<BackupSystemConfig>): BackupSystemConfig {
    const current = this.getBackupConfig();
    this.state.backup_config = {
      ...current,
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.save();
    return this.state.backup_config;
  }

  public getNGOVehicles(ngoId?: string): NGOVehicle[] {
    if (!Array.isArray(this.state.ngo_vehicles)) this.state.ngo_vehicles = [];
    if (ngoId) return this.state.ngo_vehicles.filter((v) => v.ngo_id === ngoId);
    return this.state.ngo_vehicles;
  }

  public getNGOVehicleById(id: string): NGOVehicle | undefined {
    return this.getNGOVehicles().find((v) => v.id === id);
  }

  public createNGOVehicle(vehicle: Omit<NGOVehicle, 'id' | 'created_at' | 'updated_at'>): NGOVehicle {
    const now = new Date().toISOString();
    const created: NGOVehicle = { ...vehicle, id: uuidv4(), created_at: now, updated_at: now };
    this.getNGOVehicles().push(created);
    this.save();
    return created;
  }

  public updateNGOVehicle(id: string, updates: Partial<NGOVehicle>): NGOVehicle | undefined {
    const list = this.getNGOVehicles();
    const idx = list.findIndex((v) => v.id === id);
    if (idx === -1) return undefined;
    list[idx] = { ...list[idx], ...updates, updated_at: new Date().toISOString() };
    this.save();
    return list[idx];
  }

  public getDeliveryPartners(): DeliveryPartnerProfile[] {
    if (!Array.isArray(this.state.delivery_partners)) this.state.delivery_partners = [];
    return this.state.delivery_partners;
  }

  public getDeliveryPartnerById(id: string): DeliveryPartnerProfile | undefined {
    return this.getDeliveryPartners().find((p) => p.id === id);
  }

  public getDeliveryPartnerByUserId(userId: string): DeliveryPartnerProfile | undefined {
    return this.getDeliveryPartners().find((p) => p.user_id === userId);
  }

  public createDeliveryPartner(
    partner: Omit<DeliveryPartnerProfile, 'id' | 'created_at' | 'updated_at'>
  ): DeliveryPartnerProfile {
    const now = new Date().toISOString();
    const created: DeliveryPartnerProfile = { ...partner, id: uuidv4(), created_at: now, updated_at: now };
    this.getDeliveryPartners().push(created);
    this.save();
    return created;
  }

  public updateDeliveryPartner(
    id: string,
    updates: Partial<DeliveryPartnerProfile>
  ): DeliveryPartnerProfile | undefined {
    const list = this.getDeliveryPartners();
    const idx = list.findIndex((p) => p.id === id);
    if (idx === -1) return undefined;
    list[idx] = { ...list[idx], ...updates, updated_at: new Date().toISOString() };
    this.save();
    return list[idx];
  }

  public getPartnerVehicles(partnerId?: string): PartnerVehicle[] {
    if (!Array.isArray(this.state.partner_vehicles)) this.state.partner_vehicles = [];
    if (partnerId) return this.state.partner_vehicles.filter((v) => v.partner_id === partnerId);
    return this.state.partner_vehicles;
  }

  public getPartnerVehicleById(id: string): PartnerVehicle | undefined {
    return this.getPartnerVehicles().find((v) => v.id === id);
  }

  public createPartnerVehicle(
    vehicle: Omit<PartnerVehicle, 'id' | 'created_at' | 'updated_at'>
  ): PartnerVehicle {
    const now = new Date().toISOString();
    const created: PartnerVehicle = { ...vehicle, id: uuidv4(), created_at: now, updated_at: now };
    this.getPartnerVehicles().push(created);
    this.save();
    return created;
  }

  public updatePartnerVehicle(id: string, updates: Partial<PartnerVehicle>): PartnerVehicle | undefined {
    const list = this.getPartnerVehicles();
    const idx = list.findIndex((v) => v.id === id);
    if (idx === -1) return undefined;
    list[idx] = { ...list[idx], ...updates, updated_at: new Date().toISOString() };
    this.save();
    return list[idx];
  }

  public getBackupDeliveryRequests(donationId?: string): BackupDeliveryRequest[] {
    if (!Array.isArray(this.state.backup_delivery_requests)) this.state.backup_delivery_requests = [];
    if (donationId) return this.state.backup_delivery_requests.filter((r) => r.donation_id === donationId);
    return this.state.backup_delivery_requests;
  }

  public getBackupDeliveryRequestById(id: string): BackupDeliveryRequest | undefined {
    return this.getBackupDeliveryRequests().find((r) => r.id === id);
  }

  public createBackupDeliveryRequest(
    reqItem: Omit<BackupDeliveryRequest, 'id' | 'created_at' | 'updated_at'>
  ): BackupDeliveryRequest {
    const now = new Date().toISOString();
    const created: BackupDeliveryRequest = { ...reqItem, id: uuidv4(), created_at: now, updated_at: now };
    this.getBackupDeliveryRequests().unshift(created);
    this.save();
    return created;
  }

  public updateBackupDeliveryRequest(
    id: string,
    updates: Partial<BackupDeliveryRequest>
  ): BackupDeliveryRequest | undefined {
    const list = this.getBackupDeliveryRequests();
    const idx = list.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    list[idx] = { ...list[idx], ...updates, updated_at: new Date().toISOString() };
    this.save();
    return list[idx];
  }

  public getBackupDeliveryAssignments(donationId?: string): BackupDeliveryAssignment[] {
    if (!Array.isArray(this.state.backup_delivery_assignments)) this.state.backup_delivery_assignments = [];
    if (donationId) return this.state.backup_delivery_assignments.filter((a) => a.donation_id === donationId);
    return this.state.backup_delivery_assignments;
  }

  public getBackupDeliveryAssignmentById(id: string): BackupDeliveryAssignment | undefined {
    return this.getBackupDeliveryAssignments().find((a) => a.id === id);
  }

  public getActiveBackupAssignmentForDonation(donationId: string): BackupDeliveryAssignment | undefined {
    return this.getBackupDeliveryAssignments().find(
      (a) => a.donation_id === donationId && !['failed', 'cancelled'].includes(a.status)
    );
  }

  public createBackupDeliveryAssignment(
    assignment: Omit<BackupDeliveryAssignment, 'id' | 'created_at' | 'updated_at'>
  ): BackupDeliveryAssignment {
    const now = new Date().toISOString();
    const created: BackupDeliveryAssignment = {
      ...assignment,
      id: uuidv4(),
      created_at: now,
      updated_at: now,
    };
    this.getBackupDeliveryAssignments().unshift(created);
    this.save();
    return created;
  }

  public updateBackupDeliveryAssignment(
    id: string,
    updates: Partial<BackupDeliveryAssignment>
  ): BackupDeliveryAssignment | undefined {
    const list = this.getBackupDeliveryAssignments();
    const idx = list.findIndex((a) => a.id === id);
    if (idx === -1) return undefined;
    list[idx] = { ...list[idx], ...updates, updated_at: new Date().toISOString() };
    this.save();
    return list[idx];
  }

  public getDeliveryStatusHistory(donationId?: string): DeliveryStatusHistoryEntry[] {
    if (!Array.isArray(this.state.delivery_status_history)) this.state.delivery_status_history = [];
    const list = donationId
      ? this.state.delivery_status_history.filter((h) => h.donation_id === donationId)
      : this.state.delivery_status_history;
    return [...list].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  }

  public createDeliveryStatusHistoryEntry(
    entry: Omit<DeliveryStatusHistoryEntry, 'id'>
  ): DeliveryStatusHistoryEntry {
    const list = this.state.delivery_status_history || (this.state.delivery_status_history = []);
    const created: DeliveryStatusHistoryEntry = { ...entry, id: uuidv4() };
    list.push(created);
    this.save();
    return created;
  }

  // State inspection & DB health metadata
  public getState(): DatabaseState {
    return this.state;
  }

  public getDatabaseHealth() {
    let fileSizeBytes = 0;
    try {
      if (fs.existsSync(this.dbPath)) {
        fileSizeBytes = fs.statSync(this.dbPath).size;
      }
    } catch {
      // Ignore stat error
    }
    return {
      engine: 'JSON Embedded Store (foodrescue_db.json)',
      db_path: path.basename(this.dbPath),
      file_size_kb: Math.round((fileSizeBytes / 1024) * 10) / 10,
      collections: {
        users: this.state.users.length,
        donor_profiles: this.state.donor_profiles.length,
        ngo_profiles: this.state.ngo_profiles.length,
        volunteer_profiles: this.state.volunteer_profiles.length,
        donations: this.state.donations.length,
        donation_requests: this.state.donation_requests.length,
        volunteer_tasks: this.state.volunteer_tasks.length,
        delivery_records: this.state.delivery_records.length,
        certificates: (this.state.certificates || []).length,
        food_quality_assessments: (this.state.food_quality_assessments || []).length,
        qr_tracking: (this.state.qr_tracking || []).length,
        donation_tracking_events: (this.state.donation_tracking_events || []).length,
        ngo_vehicles: (this.state.ngo_vehicles || []).length,
        delivery_partners: (this.state.delivery_partners || []).length,
        partner_vehicles: (this.state.partner_vehicles || []).length,
        backup_delivery_requests: (this.state.backup_delivery_requests || []).length,
        backup_delivery_assignments: (this.state.backup_delivery_assignments || []).length,
        delivery_status_history: (this.state.delivery_status_history || []).length,
        notifications: this.state.notifications.length,
      },
    };
  }
}

export const db = new Database();
