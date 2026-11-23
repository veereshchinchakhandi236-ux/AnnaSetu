const API_BASE = '/api';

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
    taskId: string;
    donationId?: string;
    verificationCode?: string;
    notes?: string;
  }) =>
    request<any>('/ngo/confirm-received', {
      method: 'POST',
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

  // General
  getLandingStats: () => request<any>('/stats'),

  getNotifications: () => request<any>('/notifications'),

  markNotificationRead: (id: string) =>
    request<any>(`/notifications/${id}/read`, {
      method: 'PUT',
    }),

  // RescueAI Chatbot
  sendChatMessage: (data: {
    message: string;
    sessionId?: string;
    language?: 'en' | 'kn';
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
};
