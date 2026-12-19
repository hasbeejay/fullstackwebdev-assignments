import { AuthUser } from '../auth/auth-user.interface';
import { AssignTechnicianDto } from './dto/assign-technician.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { FeedbackDto } from './dto/feedback.dto';
import { ListRequestsQueryDto } from './dto/list-requests-query.dto';
import { ReopenRequestDto } from './dto/reopen-request.dto';
import { ResolveRequestDto } from './dto/resolve-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
import { RequestsService } from './requests.service';
export declare class RequestsController {
    private readonly requestsService;
    constructor(requestsService: RequestsService);
    create(dto: CreateRequestDto, user: AuthUser): Promise<{
        category: {
            id: number;
            name: string;
            description: string;
            active: boolean;
        };
        requester: import("../storage/entities").PublicUser;
        assignment: {
            technicianId: number;
            fullName: string;
            email: string;
        };
        feedback: import("../storage/entities").FeedbackRecord;
        history: import("../storage/entities").StatusHistoryRecord[];
        isActive: boolean;
        id: number;
        requesterId: number;
        title: string;
        description: string;
        categoryId: number;
        building: string;
        room: string;
        priority: import("../storage/entities").Priority;
        status: import("../storage/entities").RequestStatus;
        assignedTechnicianId: number | null;
        resolutionNote: string | null;
        createdAt: string;
        updatedAt: string;
    }>;
    list(query: ListRequestsQueryDto, user: AuthUser): Promise<{
        items: import("../storage/entities").RequestRecord[];
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
        };
    }>;
    details(id: number, user: AuthUser): Promise<{
        category: {
            id: number;
            name: string;
            description: string;
            active: boolean;
        };
        requester: import("../storage/entities").PublicUser;
        assignment: {
            technicianId: number;
            fullName: string;
            email: string;
        };
        feedback: import("../storage/entities").FeedbackRecord;
        history: import("../storage/entities").StatusHistoryRecord[];
        isActive: boolean;
        id: number;
        requesterId: number;
        title: string;
        description: string;
        categoryId: number;
        building: string;
        room: string;
        priority: import("../storage/entities").Priority;
        status: import("../storage/entities").RequestStatus;
        assignedTechnicianId: number | null;
        resolutionNote: string | null;
        createdAt: string;
        updatedAt: string;
    }>;
    update(id: number, dto: UpdateRequestDto, user: AuthUser): Promise<{
        category: {
            id: number;
            name: string;
            description: string;
            active: boolean;
        };
        requester: import("../storage/entities").PublicUser;
        assignment: {
            technicianId: number;
            fullName: string;
            email: string;
        };
        feedback: import("../storage/entities").FeedbackRecord;
        history: import("../storage/entities").StatusHistoryRecord[];
        isActive: boolean;
        id: number;
        requesterId: number;
        title: string;
        description: string;
        categoryId: number;
        building: string;
        room: string;
        priority: import("../storage/entities").Priority;
        status: import("../storage/entities").RequestStatus;
        assignedTechnicianId: number | null;
        resolutionNote: string | null;
        createdAt: string;
        updatedAt: string;
    }>;
    cancel(id: number, user: AuthUser): Promise<{
        category: {
            id: number;
            name: string;
            description: string;
            active: boolean;
        };
        requester: import("../storage/entities").PublicUser;
        assignment: {
            technicianId: number;
            fullName: string;
            email: string;
        };
        feedback: import("../storage/entities").FeedbackRecord;
        history: import("../storage/entities").StatusHistoryRecord[];
        isActive: boolean;
        id: number;
        requesterId: number;
        title: string;
        description: string;
        categoryId: number;
        building: string;
        room: string;
        priority: import("../storage/entities").Priority;
        status: import("../storage/entities").RequestStatus;
        assignedTechnicianId: number | null;
        resolutionNote: string | null;
        createdAt: string;
        updatedAt: string;
    }>;
    assign(id: number, dto: AssignTechnicianDto, user: AuthUser): Promise<{
        category: {
            id: number;
            name: string;
            description: string;
            active: boolean;
        };
        requester: import("../storage/entities").PublicUser;
        assignment: {
            technicianId: number;
            fullName: string;
            email: string;
        };
        feedback: import("../storage/entities").FeedbackRecord;
        history: import("../storage/entities").StatusHistoryRecord[];
        isActive: boolean;
        id: number;
        requesterId: number;
        title: string;
        description: string;
        categoryId: number;
        building: string;
        room: string;
        priority: import("../storage/entities").Priority;
        status: import("../storage/entities").RequestStatus;
        assignedTechnicianId: number | null;
        resolutionNote: string | null;
        createdAt: string;
        updatedAt: string;
    }>;
    start(id: number, user: AuthUser): Promise<{
        category: {
            id: number;
            name: string;
            description: string;
            active: boolean;
        };
        requester: import("../storage/entities").PublicUser;
        assignment: {
            technicianId: number;
            fullName: string;
            email: string;
        };
        feedback: import("../storage/entities").FeedbackRecord;
        history: import("../storage/entities").StatusHistoryRecord[];
        isActive: boolean;
        id: number;
        requesterId: number;
        title: string;
        description: string;
        categoryId: number;
        building: string;
        room: string;
        priority: import("../storage/entities").Priority;
        status: import("../storage/entities").RequestStatus;
        assignedTechnicianId: number | null;
        resolutionNote: string | null;
        createdAt: string;
        updatedAt: string;
    }>;
    resolve(id: number, dto: ResolveRequestDto, user: AuthUser): Promise<{
        category: {
            id: number;
            name: string;
            description: string;
            active: boolean;
        };
        requester: import("../storage/entities").PublicUser;
        assignment: {
            technicianId: number;
            fullName: string;
            email: string;
        };
        feedback: import("../storage/entities").FeedbackRecord;
        history: import("../storage/entities").StatusHistoryRecord[];
        isActive: boolean;
        id: number;
        requesterId: number;
        title: string;
        description: string;
        categoryId: number;
        building: string;
        room: string;
        priority: import("../storage/entities").Priority;
        status: import("../storage/entities").RequestStatus;
        assignedTechnicianId: number | null;
        resolutionNote: string | null;
        createdAt: string;
        updatedAt: string;
    }>;
    close(id: number, user: AuthUser): Promise<{
        category: {
            id: number;
            name: string;
            description: string;
            active: boolean;
        };
        requester: import("../storage/entities").PublicUser;
        assignment: {
            technicianId: number;
            fullName: string;
            email: string;
        };
        feedback: import("../storage/entities").FeedbackRecord;
        history: import("../storage/entities").StatusHistoryRecord[];
        isActive: boolean;
        id: number;
        requesterId: number;
        title: string;
        description: string;
        categoryId: number;
        building: string;
        room: string;
        priority: import("../storage/entities").Priority;
        status: import("../storage/entities").RequestStatus;
        assignedTechnicianId: number | null;
        resolutionNote: string | null;
        createdAt: string;
        updatedAt: string;
    }>;
    reopen(id: number, dto: ReopenRequestDto, user: AuthUser): Promise<{
        category: {
            id: number;
            name: string;
            description: string;
            active: boolean;
        };
        requester: import("../storage/entities").PublicUser;
        assignment: {
            technicianId: number;
            fullName: string;
            email: string;
        };
        feedback: import("../storage/entities").FeedbackRecord;
        history: import("../storage/entities").StatusHistoryRecord[];
        isActive: boolean;
        id: number;
        requesterId: number;
        title: string;
        description: string;
        categoryId: number;
        building: string;
        room: string;
        priority: import("../storage/entities").Priority;
        status: import("../storage/entities").RequestStatus;
        assignedTechnicianId: number | null;
        resolutionNote: string | null;
        createdAt: string;
        updatedAt: string;
    }>;
    feedback(id: number, dto: FeedbackDto, user: AuthUser): Promise<import("../storage/entities").FeedbackRecord>;
}
