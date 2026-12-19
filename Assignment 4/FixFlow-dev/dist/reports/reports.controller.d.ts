import { AuthUser } from '../auth/auth-user.interface';
import { Role } from '../storage/entities';
import { ReportsService } from './reports.service';
export declare class ReportsController {
    private readonly reportsService;
    constructor(reportsService: ReportsService);
    dashboard(user: AuthUser): Promise<{
        role: Role.REQUESTER;
        totalRequests: number;
        countsByStatus: {
            OPEN: number;
            ASSIGNED: number;
            IN_PROGRESS: number;
            RESOLVED: number;
            CLOSED: number;
            CANCELLED: number;
        };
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
        countsByStatus: {
            OPEN: number;
            ASSIGNED: number;
            IN_PROGRESS: number;
            RESOLVED: number;
            CLOSED: number;
            CANCELLED: number;
        };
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
        countsByStatus: {
            OPEN: number;
            ASSIGNED: number;
            IN_PROGRESS: number;
            RESOLVED: number;
            CLOSED: number;
            CANCELLED: number;
        };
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
            countsByStatus: {
                OPEN: number;
                ASSIGNED: number;
                IN_PROGRESS: number;
                RESOLVED: number;
                CLOSED: number;
                CANCELLED: number;
            };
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
}
