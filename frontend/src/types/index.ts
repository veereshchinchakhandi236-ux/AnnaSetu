export type UserRole = 'donor' | 'ngo' | 'volunteer' | 'delivery_partner' | 'admin';
export type UserStatus = 'active' | 'pending' | 'suspended';
export type SupportedLanguage = 'en' | 'kn' | 'hi';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  name: string;
  phone: string;
  status: UserStatus;
  avatar_url?: string;
  preferred_language?: SupportedLanguage;
  created_at: string;
  updated_at: string;
}

export type DonorType = 'restaurant' | 'hotel' | 'bakery' | 'event_organizer' | 'individual' | 'corporate';

export interface DonorProfile {
  id: string;
  user_id: string;
  organization_name: string;
  donor_type: DonorType;
  address: string;
  city: string;
  district: string;
  state: string;
  postal_code: string;
  latitude: number;
  longitude: number;
  contact_person: string;
  contact_phone: string;
  fssai_license?: string;
  total_donations: number;
  total_meals_donated: number;
}

export interface NGOProfile {
  id: string;
  user_id: string;
  ngo_name: string;
  registration_number: string;
  contact_person: string;
  contact_phone: string;
  email: string;
  address: string;
  city: string;
  district: string;
  state: string;
  postal_code: string;
  latitude: number;
  longitude: number;
  service_area: string;
  storage_capacity_kg: number;
  available_capacity_kg: number;
  max_meals_capacity: number;
  has_cold_storage: boolean;
  accepted_categories: string[];
  verification_status: 'verified' | 'pending' | 'rejected';
  is_available?: boolean;
  operating_hours?: string;
  dietary_preferences?: 'all' | 'veg_only';
  serving_capacity_people?: number;
  total_food_received_kg: number;
  total_meals_distributed: number;
  distance_km?: number;
}

export interface VolunteerProfile {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  vehicle_type: 'bike' | 'scooter' | 'car' | 'van' | 'walking';
  availability_status: 'available' | 'busy' | 'offline';
  current_latitude: number;
  current_longitude: number;
  city: string;
  district: string;
  total_deliveries_completed: number;
  rating: number;
  emergency_contact?: string;
}

export type FoodCategory =
  | 'cooked_meals'
  | 'bakery'
  | 'raw_produce'
  | 'dairy'
  | 'packaged_food'
  | 'beverages';

export type DonationStatus =
  | 'available'
  | 'matched'
  | 'accepted'
  | 'in_transit'
  | 'delivered'
  | 'completed'
  | 'expired'
  | 'cancelled';

export type UrgencyLevel = 'normal' | 'attention_required' | 'urgent' | 'expired';

export interface Donation {
  id: string;
  donor_id: string;
  donor_name?: string;
  donor_phone?: string;
  food_name: string;
  food_category: FoodCategory;
  quantity_kg: number;
  meals_count: number;
  is_vegetarian: boolean;
  preparation_time: string;
  expiry_time: string;
  pickup_deadline: string;
  pickup_address: string;
  pickup_latitude: number;
  pickup_longitude: number;
  special_instructions?: string;
  image_url?: string;
  status: DonationStatus;
  urgency_level?: UrgencyLevel;
  remaining_minutes?: number;
  quality_assessment_id?: string;
  quality_assessment?: FoodQualityAssessment;
  accepted_by_ngo_id?: string;
  accepted_ngo_name?: string;
  assigned_volunteer_id?: string;
  assigned_volunteer_name?: string;
  delivery_status?: DeliveryTrackingStatus;
  backup_assignment_id?: string;
  backup_mode?: boolean;
  created_at: string;
  distance_km?: number;
}

export interface DonationRequest {
  id: string;
  donation_id: string;
  ngo_id: string;
  ngo_name?: string;
  requested_quantity_kg: number;
  match_score: number;
  match_reasons: string[];
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
  created_at: string;
  responded_at?: string;
  donation?: Donation;
  donor?: DonorProfile;
}

export interface VolunteerTask {
  id: string;
  donation_id: string;
  ngo_id: string;
  volunteer_id?: string;
  volunteer_name?: string;
  donor_name?: string;
  donor_phone?: string;
  ngo_name?: string;
  ngo_phone?: string;
  food_name?: string;
  quantity_kg?: number;
  meals_count?: number;
  status:
    | 'pending'
    | 'accepted'
    | 'heading_to_pickup'
    | 'picked_up'
    | 'heading_to_delivery'
    | 'delivered'
    | 'cancelled';
  pickup_latitude: number;
  pickup_longitude: number;
  pickup_address: string;
  delivery_latitude: number;
  delivery_longitude: number;
  delivery_address: string;
  route_distance_km: number;
  estimated_duration_mins: number;
  verification_code: string;
  notes?: string;
  distance_from_volunteer_km?: number;
  vehicle_fit?: boolean;
  area_match?: boolean;
  urgency_level?: UrgencyLevel;
  remaining_minutes?: number;
  suitability_score?: number;
  route?: {
    distance_km: number;
    duration_mins: number;
    geometry: [number, number][];
    summary: string;
  };
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  link_url?: string;
  is_read: boolean;
  created_at: string;
}

export interface MatchScoreResult {
  ngo: NGOProfile;
  distance_km: number;
  match_score: number;
  reasons: string[];
  is_eligible: boolean;
}

// ============================================================================
// FRESHCHECK AI TYPES
// ============================================================================

export type VisualAssessmentLabel =
  | 'No Obvious Visible Warning Signs'
  | 'Possible Visible Spoilage Signs'
  | 'Uncertain – Manual Inspection Required';

export type ConfidenceLabel = 'High' | 'Moderate' | 'Low';

export type HumanInspectionStatus = 'pending' | 'inspected_accepted' | 'inspected_rejected';

export interface FoodQualityAssessment {
  id: string;
  donation_id?: string;
  donor_id: string;
  donor_name?: string;
  image_storage_path: string;
  image_url: string;
  detected_food_category: string;
  is_food: boolean;
  visual_assessment: VisualAssessmentLabel;
  visible_observations: string[];
  ai_recommendation: string;
  confidence_label: ConfidenceLabel;
  requires_human_inspection: boolean;
  human_inspection_status: HumanInspectionStatus;
  inspector_id?: string;
  inspector_name?: string;
  inspection_notes?: string;
  inspection_timestamp?: string;
  assessment_timestamp: string;
  storage_guidance?: string;
  fssai_guidelines?: string[];
  disclaimer: string;
  created_at: string;
  updated_at: string;
}

export interface FoodQualityAnalytics {
  total_assessments: number;
  total_human_inspections: number;
  assessments_requiring_inspection: number;
  possible_spoilage_cases: number;
  clean_assessments_count: number;
  uncertain_assessments_count: number;
  category_distribution: { category: string; count: number }[];
  assessment_distribution: { label: string; count: number }[];
  inspection_outcomes: { accepted: number; rejected: number; pending: number };
  active_vision_engine: string;
  recent_assessments?: FoodQualityAssessment[];
}

// ============================================================================
// QR-BASED FOOD DONATION TRACKING & TRACEABILITY TYPES
// ============================================================================

export type QRTrackingStatus =
  | 'generated'
  | 'matched'
  | 'accepted'
  | 'in_transit'
  | 'inspected'
  | 'delivered'
  | 'received'
  | 'expired'
  | 'cancelled';

export type TrackingEventType =
  | 'DONATION_CREATED'
  | 'QR_CODE_GENERATED'
  | 'NGO_MATCHED'
  | 'NGO_ACCEPTED'
  | 'VOLUNTEER_ASSIGNED'
  | 'FOOD_PICKED_UP'
  | 'FOOD_INSPECTION_COMPLETED'
  | 'FOOD_DELIVERED'
  | 'NGO_RECEIVED_FOOD';

export interface QRTrackingRecord {
  id: string;
  qr_code_id: string;
  donation_id: string;
  qr_payload: string;
  tracking_status: QRTrackingStatus;
  scan_count: number;
  last_scanned_at?: string;
  last_scanned_by_user_id?: string;
  last_scanned_by_role?: UserRole;
  generated_by_user_id: string;
  quality_assessment_id?: string;
  created_at: string;
  updated_at: string;
}

export interface DonationTrackingEvent {
  id: string;
  donation_id: string;
  qr_code_id?: string;
  event_type: TrackingEventType;
  event_label: string;
  tracking_status: QRTrackingStatus;
  timestamp: string;
  responsible_user_id: string;
  responsible_user_name: string;
  responsible_role: UserRole | 'system';
  inspection_reference_id?: string;
  notes?: string;
  location_label?: string;
}

export interface QRTrackingBundle {
  qr_tracking: QRTrackingRecord;
  qr_image_data_url?: string;
  qr_svg?: string;
  donation: {
    id: string;
    food_name: string;
    food_category: string;
    quantity_kg: number;
    meals_count: number;
    is_vegetarian: boolean;
    status: DonationStatus;
    urgency_level?: UrgencyLevel;
    remaining_minutes?: number;
    expiry_time: string;
    pickup_deadline: string;
    pickup_address: string;
    district: string;
    donor_organization: string;
    ngo_organization: string | null;
    volunteer_name: string | null;
    task_id: string | null;
    task_status: string | null;
    created_at: string;
    updated_at: string;
  };
  inspection: {
    assessment_id: string | null;
    detected_food_category: string | null;
    visual_assessment: VisualAssessmentLabel | null;
    ai_recommendation: string | null;
    confidence_label: ConfidenceLabel | null;
    assessment_timestamp: string | null;
    requires_human_inspection: boolean;
    human_inspection_status: HumanInspectionStatus;
    inspector_name: string | null;
    inspection_notes: string | null;
    inspection_timestamp: string | null;
    disclaimer: string;
    approved_for_distribution: boolean;
  };
  events: DonationTrackingEvent[];
  message?: string;
  already_existed?: boolean;
}

export interface AdminQRRecordSummary {
  donation_id: string;
  qr_code_id: string | null;
  qr_generated: boolean;
  food_name: string;
  food_category: string;
  quantity_kg: number;
  meals_count: number;
  donation_status: DonationStatus;
  tracking_status: QRTrackingStatus;
  urgency_level: UrgencyLevel;
  remaining_minutes: number;
  donor_organization: string;
  ngo_organization: string | null;
  volunteer_name: string | null;
  district: string;
  pickup_address: string;
  human_inspection_status: HumanInspectionStatus;
  visual_assessment: VisualAssessmentLabel | null;
  scan_count: number;
  last_scanned_at: string | null;
  events_count: number;
  is_delayed: boolean;
  delay_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminQROverviewResponse {
  stats: {
    total_qr_codes: number;
    total_donations: number;
    active_tracking_records: number;
    completed_deliveries: number;
    pending_inspections: number;
    delayed_tracking_count: number;
  };
  records: AdminQRRecordSummary[];
}

// ============================================================================
// SMART BACKUP DELIVERY MANAGEMENT SYSTEM TYPES
// ============================================================================

export type DeliveryTrackingStatus =
  | 'Donation Accepted'
  | 'Searching for Volunteer'
  | 'Backup Delivery Activated'
  | 'Backup Request Sent'
  | 'Awaiting Confirmation'
  | 'Delivery Assigned'
  | 'Pickup Started'
  | 'Food Collected'
  | 'In Transit'
  | 'Delivered'
  | 'NGO Receipt Confirmed'
  | 'Completed'
  | 'Request Rejected'
  | 'Assignment Cancelled'
  | 'Delivery Failed'
  | 'Donation Expired';

export type BackupOptionType =
  | 'expanded_volunteer'
  | 'ngo_vehicle'
  | 'partner_ngo'
  | 'delivery_partner';

export type BackupAssignmentMethod =
  | 'nearby_volunteer'
  | 'volunteer'
  | 'expanded_volunteer'
  | 'ngo_vehicle'
  | 'partner_ngo'
  | 'delivery_partner'
  | 'admin_manual';

export interface NGOVehicle {
  id: string;
  ngo_id: string;
  vehicle_type: string;
  registration_number: string;
  driver_name: string;
  driver_contact: string;
  capacity_kg: number;
  availability_status: 'available' | 'assigned' | 'offline';
  current_location: string;
  latitude: number;
  longitude: number;
  assigned_donation_id?: string;
  created_at: string;
  updated_at: string;
}

export type PartnerVerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';

export interface DeliveryPartnerProfile {
  id: string;
  user_id: string;
  organization_name: string;
  owner_name: string;
  contact_number: string;
  email: string;
  service_locations: string[];
  current_location: string;
  latitude: number;
  longitude: number;
  availability_status: 'available' | 'busy' | 'offline';
  verification_status: PartnerVerificationStatus;
  verification_documents: string[];
  verification_notes?: string;
  rating: number;
  total_deliveries_completed: number;
  created_at: string;
  updated_at: string;
}

export interface PartnerVehicle {
  id: string;
  partner_id: string;
  vehicle_type: string;
  registration_number: string;
  driver_name: string;
  driver_contact: string;
  capacity_kg: number;
  availability_status: 'available' | 'assigned' | 'offline';
  current_location: string;
  latitude: number;
  longitude: number;
  assigned_donation_id?: string;
  created_at: string;
  updated_at: string;
}

export interface BackupDeliveryRequest {
  id: string;
  donation_id: string;
  task_id?: string;
  accepting_ngo_id: string;
  option_type: BackupOptionType;
  target_provider_id: string;
  target_vehicle_id?: string;
  target_user_id?: string;
  target_name: string;
  distance_km?: number;
  estimated_travel_mins?: number;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired';
  requested_by_user_id: string;
  notes?: string;
  response_reason?: string;
  expires_at?: string;
  created_at: string;
  responded_at?: string;
  updated_at: string;
  donation?: any;
  accepting_ngo?: any;
  pickup_to_delivery_route?: any;
}

export interface BackupDeliveryAssignment {
  id: string;
  donation_id: string;
  request_id?: string;
  accepting_ngo_id: string;
  assignment_method: BackupAssignmentMethod;
  provider_id: string;
  provider_name: string;
  provider_user_id?: string;
  vehicle_id?: string;
  vehicle_registration?: string;
  vehicle_type?: string;
  driver_name?: string;
  driver_contact?: string;
  assisting_ngo_id?: string;
  assisting_ngo_name?: string;
  provider_latitude?: number;
  provider_longitude?: number;
  status:
    | 'assigned'
    | 'pickup_started'
    | 'food_collected'
    | 'in_transit'
    | 'delivered'
    | 'confirmed'
    | 'failed'
    | 'cancelled';
  estimated_distance_km?: number;
  estimated_duration_mins?: number;
  estimated_arrival_time?: string;
  confirmed_arrival_time?: string;
  assigned_by_user_id: string;
  notes?: string;
  failure_reason?: string;
  created_at: string;
  updated_at: string;
  donation?: any;
  accepting_ngo?: any;
}

export interface DeliveryStatusHistoryEntry {
  id: string;
  donation_id: string;
  assignment_id?: string;
  status: DeliveryTrackingStatus;
  timestamp: string;
  updated_by_user_id: string;
  updated_by_name: string;
  updated_by_role: UserRole | 'system';
  assignment_method?: BackupAssignmentMethod;
  notes?: string;
}

export interface BackupSystemConfig {
  primary_volunteer_radius_km: number;
  expanded_volunteer_radius_km: number;
  volunteer_wait_timeout_mins: number;
  updated_at: string;
}

