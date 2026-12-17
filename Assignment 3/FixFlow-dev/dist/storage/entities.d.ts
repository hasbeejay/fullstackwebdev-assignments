export declare enum Role {
    REQUESTER = "REQUESTER",
    TECHNICIAN = "TECHNICIAN",
    DISPATCHER = "DISPATCHER"
}
export declare enum RequestStatus {
    OPEN = "OPEN",
    ASSIGNED = "ASSIGNED",
    IN_PROGRESS = "IN_PROGRESS",
    RESOLVED = "RESOLVED",
    CLOSED = "CLOSED",
    CANCELLED = "CANCELLED"
}
export declare enum Priority {
    LOW = "LOW",
    MEDIUM = "MEDIUM",
    HIGH = "HIGH"
}
export interface UserRecord {
    id: number;
    fullName: string;
    email: string;
    passwordHash: string;
    role: Role;
    supportedCategoryIds: number[];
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
export interface PublicUser {
    id: number;
    fullName: string;
    email: string;
    role: Role;
    supportedCategoryIds: number[];
    createdAt: string;
}
export declare function toPublicUser(user: UserRecord): PublicUser;
export declare const ACTIVE_STATUSES: RequestStatus[];
