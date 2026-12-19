import { apiRequest } from './client';
import type {
  Category,
  DashboardData,
  FeedbackEntry,
  PaginatedRequests,
  Priority,
  PublicUser,
  RequestDetails,
  RequestStatus,
  TechnicianReportRow,
  TechnicianSummary,
} from '../types/fixflow';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
}

export interface CreateRequestPayload {
  title: string;
  description: string;
  categoryId: number;
  building: string;
  room: string;
  priority: Priority;
}

export interface UpdateRequestPayload {
  title?: string;
  description?: string;
  categoryId?: number;
  building?: string;
  room?: string;
  priority?: Priority;
}

export interface ListRequestsParams {
  search?: string;
  categoryId?: number | '';
  status?: RequestStatus | '';
  priority?: Priority | '';
  page?: number;
  limit?: number;
}

export const fixflowApi = {
  // Auth
  login(payload: LoginPayload) {
    return apiRequest<{ accessToken: string; user: PublicUser }>('/auth/login', {
      method: 'POST',
      body: payload,
      auth: false,
    });
  },

  register(payload: RegisterPayload) {
    return apiRequest<{ user: PublicUser }>('/auth/register', {
      method: 'POST',
      body: payload,
      auth: false,
    });
  },

  me() {
    return apiRequest<PublicUser>('/auth/me');
  },

  // Health
  health() {
    return apiRequest<{ status: string }>('/health', { auth: false });
  },

  // Categories
  listCategories() {
    return apiRequest<Category[]>('/categories');
  },

  createCategory(payload: { name: string; description: string }) {
    return apiRequest<Category>('/categories', {
      method: 'POST',
      body: payload,
    });
  },

  updateCategory(
    id: number,
    payload: { name?: string; description?: string; active?: boolean },
  ) {
    return apiRequest<Category>(`/categories/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  // Users
  listTechnicians() {
    return apiRequest<TechnicianSummary[]>('/users/technicians');
  },

  // Requests
  listRequests(params: ListRequestsParams = {}) {
    const qs = new URLSearchParams();
    if (params.search && params.search.trim()) qs.set('search', params.search.trim());
    if (params.categoryId) qs.set('categoryId', String(params.categoryId));
    if (params.status) qs.set('status', params.status);
    if (params.priority) qs.set('priority', params.priority);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    const queryString = qs.toString();
    return apiRequest<PaginatedRequests>(
      `/requests${queryString ? `?${queryString}` : ''}`,
    );
  },

  getRequest(id: number) {
    return apiRequest<RequestDetails>(`/requests/${id}`);
  },

  createRequest(payload: CreateRequestPayload) {
    return apiRequest<RequestDetails>('/requests', {
      method: 'POST',
      body: payload,
    });
  },

  updateRequest(id: number, payload: UpdateRequestPayload) {
    return apiRequest<RequestDetails>(`/requests/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  cancelRequest(id: number) {
    return apiRequest<RequestDetails>(`/requests/${id}/cancel`, {
      method: 'POST',
    });
  },

  assignRequest(id: number, technicianId: number) {
    return apiRequest<RequestDetails>(`/requests/${id}/assign`, {
      method: 'POST',
      body: { technicianId },
    });
  },

  startRequest(id: number) {
    return apiRequest<RequestDetails>(`/requests/${id}/start`, {
      method: 'POST',
    });
  },

  resolveRequest(id: number, resolutionNote: string) {
    return apiRequest<RequestDetails>(`/requests/${id}/resolve`, {
      method: 'POST',
      body: { resolutionNote },
    });
  },

  closeRequest(id: number) {
    return apiRequest<RequestDetails>(`/requests/${id}/close`, {
      method: 'POST',
    });
  },

  reopenRequest(id: number, reason: string) {
    return apiRequest<RequestDetails>(`/requests/${id}/reopen`, {
      method: 'POST',
      body: { reason },
    });
  },

  submitFeedback(id: number, payload: { rating: number; comment?: string }) {
    return apiRequest<FeedbackEntry>(`/requests/${id}/feedback`, {
      method: 'POST',
      body: payload,
    });
  },

  // Reports & Dashboard
  getDashboard() {
    return apiRequest<DashboardData>('/dashboard');
  },

  getTechnicianReports() {
    return apiRequest<TechnicianReportRow[]>('/reports/technicians');
  },
};
