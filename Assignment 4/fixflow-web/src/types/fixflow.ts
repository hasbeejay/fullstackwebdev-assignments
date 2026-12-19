export type Role = 'REQUESTER' | 'TECHNICIAN' | 'DISPATCHER';

export type RequestStatus =
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED'
  | 'CANCELLED';

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface PublicUser {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  supportedCategoryIds: number[];
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  description: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceRequest {
  id: number;
  requesterId: number;
  title: string;
  description: string;
  categoryId: number;
  building: string;
  room: string;
  priority: Priority;
  status: RequestStatus;
  assignedTechnicianId: number | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StatusHistoryEntry {
  id: number;
  requestId: number;
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus;
  actorId: number;
  note: string | null;
  createdAt: string;
}

export interface FeedbackEntry {
  id: number;
  requestId: number;
  requesterId: number;
  technicianId: number | null;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface RequestDetails extends ServiceRequest {
  category: Pick<Category, 'id' | 'name' | 'description' | 'active'> | null;
  requester: PublicUser | null;
  assignment: {
    technicianId: number;
    fullName: string;
    email: string;
  } | null;
  feedback: FeedbackEntry | null;
  history: StatusHistoryEntry[];
  isActive: boolean;
}

export interface PaginatedRequests {
  items: ServiceRequest[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface TechnicianSummary {
  id: number;
  fullName: string;
  email: string;
  role: 'TECHNICIAN';
  supportedCategoryIds: number[];
  createdAt: string;
  activeJobs?: number;
  workload?: number;
}

export type StatusCounts = Record<RequestStatus, number>;

export interface RequesterDashboard {
  role: 'REQUESTER';
  totalRequests: number;
  countsByStatus: StatusCounts;
  activeRequests: number;
  feedbackSubmitted: number;
}

export interface TechnicianDashboard {
  role: 'TECHNICIAN';
  assignedJobs: number;
  countsByStatus: StatusCounts;
  currentWorkload: number;
  capacity: number;
}

export interface DispatcherDashboard {
  role: 'DISPATCHER';
  totalRequests: number;
  countsByStatus: StatusCounts;
  countsByCategory: Array<{
    categoryId: number;
    name: string;
    active: boolean;
    count: number;
  }>;
  workloadPerTechnician: Array<{
    technicianId: number;
    fullName: string;
    currentWorkload: number;
    countsByStatus: StatusCounts;
    feedbackCount: number;
  }>;
}

export type DashboardData =
  | RequesterDashboard
  | TechnicianDashboard
  | DispatcherDashboard;

export interface TechnicianReportRow {
  technicianId: number;
  fullName: string;
  email: string;
  supportedCategoryIds: number[];
  currentWorkload: number;
  resolvedJobs: number;
  feedbackCount: number;
  averageRating: number | null;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  requestId: string;
}
