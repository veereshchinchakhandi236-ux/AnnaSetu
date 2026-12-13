export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
export const API_BASE = `${API_ORIGIN}/api`;

export function getApiUrl(endpoint: string): string {
  const normalized = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_BASE}${normalized}`;
}

export function getAssetUrl(assetPath?: string | null): string {
  if (!assetPath) return '';
  if (/^(https?:|data:|blob:)/i.test(assetPath)) return assetPath;
  const normalized = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  return `${API_ORIGIN}${normalized}`;
}

export function getAuthToken(): string | null {
  return localStorage.getItem('annasetu_token') || localStorage.getItem('foodrescue_token');
}

export function setAuthToken(token: string): void {
  localStorage.setItem('annasetu_token', token);
}

export function removeAuthToken(): void {
  localStorage.removeItem('annasetu_token');
  localStorage.removeItem('foodrescue_token');
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // If not FormData, default content-type is json
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || data.message || `Request failed with status ${response.status}`);
  }

  return data as T;
}

export const api = {
  // Auth
  login: (credentials: { email: string; password: string }) =>
    request<any>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),

  register: (userData: any) =>
    request<any>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    }),

  getMe: () => request<any>('/auth/me'),

  updateProfile: (profileData: any) =>
    request<any>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    }),

  updateUserLanguage: (preferred_language: 'en' | 'kn' | 'hi') =>
    request<any>('/auth/language', {
      method: 'PUT',
      body: JSON.stringify({ preferred_language }),
    }),

  // Donations
  getDonations: (params?: Record<string, string>) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : '';
    return request<any>(`/donations${query}`);
  },

  getDonationById: (id: string) => request<any>(`/donations/${id}`),

  createDonation: (formData: FormData) =>
    request<any>('/donations', {
      method: 'POST',
      body: formData,
    }),

  getDonationMatches: (id: string, maxDistance?: number) => {
    const q = maxDistance ? `?max_distance=${maxDistance}` : '';
    return request<any>(`/donations/${id}/matches${q}`);
  },

  sendRequestToNGO: (donationId: string, ngoId: string) =>
    request<any>(`/donations/${donationId}/request-ngo`, {
      method: 'POST',
      body: JSON.stringify({ ngo_id: ngoId }),
    }),

  getDonorDashboard: () => request<any>('/donations/user/dashboard'),

  // NGO
  getNGODashboard: () => request<any>('/ngo/dashboard'),

  acceptDonation: (data: { donationId: string; requestId?: string }) =>
    request<any>('/ngo/accept', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  rejectDonation: (data: { requestId: string; reason?: string }) =>
    request<any>('/ngo/reject', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  confirmReceived: (data: {
    taskId?: string;
    donationId?: string;
    verificationCode?: string;
    notes?: string;
  }) =>
    request<any>('/ngo/confirm-received', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateNGOAvailability: (data: {
    is_available?: boolean;
    operating_hours?: string;
    service_area?: string;
    storage_capacity_kg?: number;
    available_capacity_kg?: number;
    max_meals_capacity?: number;
    serving_capacity_people?: number;
    has_cold_storage?: boolean;
    accepted_categories?: string[];
    dietary_preferences?: 'all' | 'veg_only';
  }) =>
    request<any>('/ngo/availability', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Volunteer
  getVolunteerDashboard: () => request<any>('/volunteer/dashboard'),

  acceptTask: (taskId: string) =>
    request<any>('/volunteer/accept-task', {
      method: 'POST',
      body: JSON.stringify({ taskId }),
    }),

  updateTaskStatus: (data: {
    taskId: string;
    status: string;
    notes?: string;
    proof_image_url?: string;
  }) =>
    request<any>('/volunteer/update-task-status', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateVolunteerLocation: (locationData: {
    latitude?: number;
    longitude?: number;
    availability_status?: string;
    city?: string;
  }) =>
    request<any>('/volunteer/location', {
      method: 'POST',
      body: JSON.stringify(locationData),
    }),

  // Map & Routes
  getMapData: (params?: Record<string, string>) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : '';
    return request<any>(`/map/data${query}`);
  },

  getRoute: (fromLat: number, fromLon: number, toLat: number, toLon: number) =>
    request<any>(`/map/route?fromLat=${fromLat}&fromLon=${fromLon}&toLat=${toLat}&toLon=${toLon}`),

  // Admin
  getAdminOverview: () => request<any>('/admin/overview'),

  getAdminUsers: () => request<any>('/admin/users'),

  getAdminDonations: () => request<{ donations: any[]; ngos: any[] }>('/admin/donations'),

  expireDonationAdmin: (donationId: string, reason?: string) =>
    request<any>(`/admin/donations/${donationId}/expire`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  getAdminSystemHealth: () => request<any>('/admin/health'),

  verifyNGO: (ngoId: string, status: 'verified' | 'rejected') =>
    request<any>(`/admin/ngos/${ngoId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),

  toggleUserStatus: (userId: string) =>
    request<any>(`/admin/users/${userId}/toggle-status`, {
      method: 'POST',
    }),

  resetDemoData: () =>
    request<any>('/admin/reset-demo-data', {
      method: 'POST',
    }),

  // General & Impact Intelligence
  getLandingStats: () => request<any>('/stats'),

  getImpactAnalytics: (params?: { startDate?: string; endDate?: string; district?: string }) => {
    const clean: Record<string, string> = {};
    if (params?.startDate) clean.startDate = params.startDate;
    if (params?.endDate) clean.endDate = params.endDate;
    if (params?.district && params.district !== 'All') clean.district = params.district;
    const q = Object.keys(clean).length ? `?${new URLSearchParams(clean).toString()}` : '';
    return request<any>(`/impact${q}`);
  },

  getImpactExportUrl: (params?: { startDate?: string; endDate?: string; district?: string }) => {
    const clean: Record<string, string> = {};
    if (params?.startDate) clean.startDate = params.startDate;
    if (params?.endDate) clean.endDate = params.endDate;
    if (params?.district && params.district !== 'All') clean.district = params.district;
    const q = Object.keys(clean).length ? `?${new URLSearchParams(clean).toString()}` : '';
    return getApiUrl(`/impact/export${q}`);
  },

  getNotifications: () => request<any>('/notifications'),

  markNotificationRead: (id: string) =>
    request<any>(`/notifications/${id}/read`, {
      method: 'PUT',
    }),

  markAllNotificationsRead: () =>
    request<any>('/notifications/read-all', {
      method: 'PUT',
    }),

  // RescueAI Chatbot
  sendChatMessage: (data: {
    message: string;
    sessionId?: string;
    language?: 'en' | 'kn' | 'hi';
    history?: Array<{ role: 'user' | 'model'; text: string }>;
  }) =>
    request<any>('/chat/message', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  sendChatFeedback: (data: { logId: string; feedback: 'like' | 'dislike' }) =>
    request<any>('/chat/feedback', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getChatbotAnalytics: () => request<any>('/chat/analytics'),

  // Digital Food Donation Impact Certificates
  getMyCertificates: () => request<any>('/certificates/my-certificates'),

  verifyCertificate: (certNumber: string) =>
    request<any>(`/certificates/verify/${encodeURIComponent(certNumber)}`),

  getCertificateById: (id: string) => request<any>(`/certificates/${id}`),

  getAllCertificatesAdmin: (params?: Record<string, string>) => {
    const q = params ? `?${new URLSearchParams(params).toString()}` : '';
    return request<any>(`/certificates/admin/all${q}`);
  },

  revokeCertificateAdmin: (id: string, reason: string) =>
    request<any>(`/certificates/admin/${id}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  generateCertificateAdmin: (donationId: string) =>
    request<any>(`/certificates/admin/${donationId}/generate`, {
      method: 'POST',
    }),

  // FreshCheck AI Food Quality & Freshness Assessment
  analyzeFoodQuality: (body: FormData | { image_base64: string; donation_id?: string; filename?: string }) => {
    const isFormData = body instanceof FormData;
    return request<{ message: string; assessment: any; ai_details: any }>('/food-quality/analyze', {
      method: 'POST',
      body: isFormData ? body : JSON.stringify(body),
    });
  },

  recordFoodInspection: (
    id: string,
    data: { status: 'inspected_accepted' | 'inspected_rejected'; notes?: string }
  ) =>
    request<{ message: string; assessment: any }>(`/food-quality/inspect/${id}`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getFoodAssessmentById: (id: string) =>
    request<any>(`/food-quality/${id}`),

  getFoodAssessmentByDonation: (donationId: string) =>
    request<any>(`/food-quality/donation/${donationId}`),

  getMyFoodAssessments: () =>
    request<any[]>('/food-quality/my-assessments'),

  getFoodQualityAnalytics: () =>
    request<any>('/food-quality/analytics'),

  linkAssessmentToDonation: (assessmentId: string, donationId: string) =>
    request<{ message: string }>(`/food-quality/${assessmentId}/link-donation`, {
      method: 'POST',
      body: JSON.stringify({ donation_id: donationId }),
    }),

  // QR-Based Food Donation Tracking & Traceability
  generateDonationQR: (donationId: string) =>
    request<any>(`/qr/generate/${encodeURIComponent(donationId)}`, {
      method: 'POST',
    }),

  getDonationQR: (donationId: string) =>
    request<any>(`/qr/${encodeURIComponent(donationId)}`),

  trackDonationQR: (donationId: string) =>
    request<any>(`/qr/track/${encodeURIComponent(donationId)}`),

  getDonationQRHistory: (donationId: string) =>
    request<any>(`/qr/history/${encodeURIComponent(donationId)}`),

  scanQR: (data: {
    qr_input: string;
    action?: 'view' | 'pickup' | 'deliver' | 'receive';
    notes?: string;
  }) =>
    request<any>('/qr/scan', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getAdminQROverview: (params?: {
    search?: string;
    status?: string;
    district?: string;
    startDate?: string;
    endDate?: string;
    delayed_only?: boolean;
  }) => {
    const clean: Record<string, string> = {};
    if (params?.search) clean.search = params.search;
    if (params?.status && params.status !== 'all') clean.status = params.status;
    if (params?.district && params.district !== 'all') clean.district = params.district;
    if (params?.startDate) clean.startDate = params.startDate;
    if (params?.endDate) clean.endDate = params.endDate;
    if (params?.delayed_only) clean.delayed_only = 'true';
    const q = Object.keys(clean).length ? `?${new URLSearchParams(clean).toString()}` : '';
    return request<any>(`/qr/admin/overview${q}`);
  },

  // Smart Backup Delivery Management System
  getBackupOptions: (donationId: string) =>
    request<any>(`/backup-delivery/options/${encodeURIComponent(donationId)}`),

  getDeliveryTimeline: (donationId: string) =>
    request<any>(`/backup-delivery/timeline/${encodeURIComponent(donationId)}`),

  listNGOVehicles: () =>
    request<{ vehicles: any[]; assignments: any[] }>('/backup-delivery/ngo/vehicles'),

  createNGOVehicle: (data: {
    vehicle_type: string;
    registration_number: string;
    driver_name: string;
    driver_contact: string;
    capacity_kg: number;
    availability_status?: 'available' | 'offline';
    current_location?: string;
    latitude?: number;
    longitude?: number;
  }) =>
    request<any>('/backup-delivery/ngo/vehicles', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateNGOVehicle: (vehicleId: string, data: any) =>
    request<any>(`/backup-delivery/ngo/vehicles/${encodeURIComponent(vehicleId)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  assignNGOVehicle: (data: {
    donationId: string;
    vehicleId: string;
    confirmed: boolean;
    notes?: string;
  }) =>
    request<any>('/backup-delivery/ngo/assign-vehicle', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  sendBackupRequest: (data: {
    donationId: string;
    optionType: 'expanded_volunteer' | 'partner_ngo' | 'delivery_partner';
    targetProviderId: string;
    targetVehicleId?: string;
    notes?: string;
  }) =>
    request<any>('/backup-delivery/requests', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getIncomingBackupRequests: () =>
    request<any[]>('/backup-delivery/requests/incoming'),

  getOutgoingBackupRequests: () =>
    request<{ requests: any[]; assignments: any[] }>('/backup-delivery/requests/outgoing'),

  respondBackupRequest: (requestId: string, action: 'accept' | 'reject', reason?: string) =>
    request<any>(`/backup-delivery/requests/${encodeURIComponent(requestId)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action, reason }),
    }),

  getDeliveryPartnerDashboard: () =>
    request<any>('/backup-delivery/partner/dashboard'),

  updateDeliveryPartnerAvailability: (data: {
    availability_status?: 'available' | 'busy' | 'offline';
    current_location?: string;
    latitude?: number;
    longitude?: number;
    service_locations?: string[];
  }) =>
    request<any>('/backup-delivery/partner/availability', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  createPartnerVehicle: (data: {
    vehicle_type: string;
    registration_number: string;
    driver_name: string;
    driver_contact: string;
    capacity_kg: number;
    current_location?: string;
    latitude?: number;
    longitude?: number;
  }) =>
    request<any>('/backup-delivery/partner/vehicles', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updatePartnerVehicle: (vehicleId: string, data: any) =>
    request<any>(`/backup-delivery/partner/vehicles/${encodeURIComponent(vehicleId)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  updateBackupAssignmentStatus: (
    assignmentId: string,
    data: {
      status:
        | 'pickup_started'
        | 'food_collected'
        | 'in_transit'
        | 'delivered'
        | 'confirmed'
        | 'failed'
        | 'cancelled';
      notes?: string;
      failureReason?: string;
    }
  ) =>
    request<any>(`/backup-delivery/assignments/${encodeURIComponent(assignmentId)}/status`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  getAdminBackupOverview: () =>
    request<any>('/backup-delivery/admin/overview'),

  updateBackupConfig: (data: {
    primary_volunteer_radius_km?: number;
    expanded_volunteer_radius_km?: number;
    volunteer_wait_timeout_mins?: number;
  }) =>
    request<any>('/backup-delivery/admin/config', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  verifyDeliveryPartner: (
    partnerId: string,
    status: 'verified' | 'rejected' | 'suspended',
    verification_notes?: string
  ) =>
    request<any>(`/backup-delivery/admin/partners/${encodeURIComponent(partnerId)}/verify`, {
      method: 'PUT',
      body: JSON.stringify({ status, verification_notes }),
    }),

  adminReassignBackupDelivery: (data: {
    donationId: string;
    method: 'ngo_vehicle' | 'partner_ngo' | 'delivery_partner' | 'reopen_volunteer_search';
    providerId?: string;
    vehicleId?: string;
    notes?: string;
  }) =>
    request<any>('/backup-delivery/admin/reassign', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};
