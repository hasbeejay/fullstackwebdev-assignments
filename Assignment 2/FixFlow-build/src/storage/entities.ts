export enum Role {
  REQUESTER = 'REQUESTER',
  TECHNICIAN = 'TECHNICIAN',
  DISPATCHER = 'DISPATCHER',
}

export enum RequestStatus {
  OPEN = 'OPEN',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
  CANCELLED = 'CANCELLED',
}

export enum Priority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export interface UserRecord {
  id: number;
  fullName: string;
  email: string; // normalized (trimmed + lowercase)
  passwordHash: string; // never returned by the API
  role: Role;
  supportedCategoryIds: number[]; // technicians only
  createdAt: string;
}

export interface CategoryRecord {
  id: number;
  name: string;
  description: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RequestRecord {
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

export interface StatusHistoryRecord {
  id: number;
  requestId: number;
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus;
  actorId: number;
  note: string | null;
  createdAt: string;
}

export interface FeedbackRecord {
  id: number;
  requestId: number;
  requesterId: number;
  technicianId: number | null;
  rating: number;
  comment: string | null;
  createdAt: string;
}

/** User shape safe to expose over HTTP (no password hash). */
export interface PublicUser {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  supportedCategoryIds: number[];
  createdAt: string;
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    supportedCategoryIds: [...user.supportedCategoryIds],
    createdAt: user.createdAt,
  };
}

export const ACTIVE_STATUSES: RequestStatus[] = [
  RequestStatus.OPEN,
  RequestStatus.ASSIGNED,
  RequestStatus.IN_PROGRESS,
  RequestStatus.RESOLVED,
];
