export type UserRole = 'donor' | 'ngo' | 'volunteer' | 'delivery_partner' | 'admin';
export type UserStatus = 'active' | 'pending' | 'suspended';
export type SupportedLanguage = 'en' | 'kn' | 'hi';

export interface User {
  id: string;
  email: string;
  password_hash: string;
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
  created_at: string;
  updated_at: string;
}

export type VerificationStatus = 'verified' | 'pending' | 'rejected';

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
  accepted_categories: string[]; // e.g. ['cooked_meals', 'bakery', 'raw_produce', 'dairy', 'packaged_food', 'beverages']
  verification_status: VerificationStatus;
  is_available?: boolean;
  operating_hours?: string;
  dietary_preferences?: 'all' | 'veg_only';
  serving_capacity_people?: number;
  total_food_received_kg: number;
  total_meals_distributed: number;
  created_at: string;
  updated_at: string;
}

export type VolunteerStatus = 'available' | 'busy' | 'offline';
export type VehicleType = 'bike' | 'scooter' | 'car' | 'van' | 'walking';

export interface VolunteerProfile {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  vehicle_type: VehicleType;
  availability_status: VolunteerStatus;
  current_latitude: number;
  current_longitude: number;
  city: string;
  district: string;
  total_deliveries_completed: number;
  rating: number;
  emergency_contact?: string;
  created_at: string;
  updated_at: string;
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
  updated_at: string;
}

export type RequestStatus = 'pending' | 'accepted' | 'rejected' | 'expired';

export interface DonationRequest {
  id: string;
  donation_id: string;
  ngo_id: string;
  ngo_name?: string;
  requested_quantity_kg: number;
  match_score: number;
  match_reasons: string[];
  status: RequestStatus;
  created_at: string;
  responded_at?: string;
}

export type TaskStatus =
  | 'pending'
  | 'accepted'
  | 'heading_to_pickup'
  | 'picked_up'
  | 'heading_to_delivery'
  | 'delivered'
  | 'cancelled';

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
  status: TaskStatus;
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
  created_at: string;
  updated_at: string;
}

export interface PickupRecord {
  id: string;
  task_id: string;
  donation_id: string;
  volunteer_id: string;
  donor_id: string;
  pickup_time: string;
  food_condition_verified: boolean;
  quantity_collected_kg: number;
  donor_signature_or_code?: string;
  notes?: string;
  created_at: string;
}

export interface DeliveryRecord {
  id: string;
  task_id: string;
  donation_id: string;
  volunteer_id: string;
  ngo_id: string;
  delivery_time: string;
  recipient_signature_or_code?: string;
  proof_image_url?: string;
  meals_distributed_count: number;
  notes?: string;
  rating?: number;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type:
    | 'donation_matched'
    | 'request_received'
    | 'task_assigned'
    | 'status_update'
    | 'alert'
    | 'expiry_warning'
    | 'donation_expired'
    | 'certificate_generated'
    | 'verification_update';
  link_url?: string;
  dedupe_key?: string;
  is_read: boolean;
  created_at: string;
}

export interface AdminLog {
  id: string;
  admin_id: string;
  admin_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string;
  ip_address?: string;
  created_at: string;
}

export interface LocationArea {
  id: string;
  name: string;
  type: 'district' | 'town' | 'taluk' | 'hub';
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  is_focus_area: boolean;
}

export interface ChatbotActionButton {
  label: string;
  path: string;
  variant?: 'primary' | 'secondary' | 'outline';
}

export interface ChatbotLog {
  id: string;
  session_id: string;
  user_id?: string;
  user_role?: UserRole | 'guest';
  language: SupportedLanguage;
  user_message: string;
  bot_response: string;
  intent?: string;
  action_buttons?: ChatbotActionButton[];
  matched_ngos?: any[];
  feedback?: 'like' | 'dislike';
  is_ai_generated: boolean;
  model: string;
  created_at: string;
}

export interface ChatbotAnalytics {
  total_conversations: number;
  total_messages: number;
  language_breakdown: { english: number; kannada: number; hindi?: number };
  popular_intents: { intent: string; count: number; label: string }[];
  feedback_stats: { helpful: number; not_helpful: number; total_rated: number; satisfaction_pct: number };
  active_model: string;
  recent_queries: { query: string; language: string; intent: string; time: string }[];
}

export type CertificateStatus = 'valid' | 'revoked';

export interface Certificate {
  id: string;
  certificate_number: string; // e.g. FR-KA-2026-000001
  donation_id: string;
  donor_id: string;
  donor_user_id: string;
  ngo_id: string;
  donor_display_name: string;
  donor_organization_name?: string;
  food_items: string;
  food_quantity_kg: number;
  estimated_meals: number;
  ngo_name: string;
  district: string;
  state: string;
  completion_date: string;
  issue_date: string;
  verification_token: string;
  status: CertificateStatus;
  revoked_reason?: string;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// FRESHCHECK AI – FOOD QUALITY & FRESHNESS ASSESSMENT TYPES
// ============================================================================

export type VisualAssessmentLabel =
  | 'No Obvious Visible Warning Signs'
  | 'Possible Visible Spoilage Signs'
  | 'Uncertain – Manual Inspection Required';

export type FoodCategoryRecognition =
  | 'Cooked meals'
  | 'Rice dishes'
  | 'Fruits'
  | 'Vegetables'
  | 'Bakery products'
  | 'Packaged food'
  | 'Dairy products'
  | 'Other food';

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
  qr_code_id: string; // e.g. ASQR-KA-2026-XXXXXX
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

