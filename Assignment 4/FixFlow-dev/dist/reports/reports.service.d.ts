import { AuthUser } from '../auth/auth-user.interface';
import { RequestStatus, Role } from '../storage/entities';
import { FixFlowStore } from '../storage/storage.contract';
type StatusCounts = Record<RequestStatus, number>;
export declare class ReportsService {
    private readonly store;
    constructor(store: FixFlowStore);
    dashboard(user: AuthUser): Promise<{
        role: Role.REQUESTER;
        totalRequests: number;
        countsByStatus: StatusCounts;
        activeRequests: number;
        feedbackSubmitted: number;
        assignedJobs?: undefined;
        currentWorkload?: undefined;
        capacity?: undefined;
        countsByCategory?: undefined;
        workloadPerTechnician?: undefined;
    } | {
        role: Role.TECHNICIAN;
        assignedJobs: number;
        countsByStatus: StatusCounts;
        currentWorkload: number;
        capacity: number;
        totalRequests?: undefined;
        activeRequests?: undefined;
        feedbackSubmitted?: undefined;
        countsByCategory?: undefined;
        workloadPerTechnician?: undefined;
    } | {
        role: Role.DISPATCHER;
        totalRequests: number;
        countsByStatus: StatusCounts;
        countsByCategory: {
            categoryId: number;
            name: string;
            active: boolean;
            count: number;
        }[];
        workloadPerTechnician: {
            technicianId: number;
            fullName: string;
            currentWorkload: number;
            countsByStatus: StatusCounts;
            feedbackCount: number;
        }[];
        activeRequests?: undefined;
        feedbackSubmitted?: undefined;
        assignedJobs?: undefined;
        currentWorkload?: undefined;
        capacity?: undefined;
    }>;
    technicianReport(): Promise<{
        technicianId: number;
        fullName: string;
        email: string;
        supportedCategoryIds: number[];
        currentWorkload: number;
        resolvedJobs: number;
        feedbackCount: number;
        averageRating: number;
    }[]>;
    private countByStatus;
}
export {};
