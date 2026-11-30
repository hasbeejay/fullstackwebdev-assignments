import { Inject, Injectable } from '@nestjs/common';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { RequestStatus, TECHNICIAN_WORKLOAD_STATUSES } from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';
import { FIXFLOW_STORE } from '../storage/storage.constants';
import type { CategoryRecord, FeedbackRecord, FixFlowStore, UserRecord } from '../storage/storage.types';

type StatusCounts = Record<RequestStatus, number>;

export interface CategoryCount {
  categoryId: number;
  name: string;
  active: boolean;
  count: number;
}

export interface TechnicianReport {
  technicianId: number;
  fullName: string;
  email: string;
  supportedCategoryIds: number[];
  assignedCount: number;
  inProgressCount: number;
  currentWorkload: number;
  feedbackCount: number;
  averageRating: number | null;
}

export interface RequesterDashboard {
  role: Role.REQUESTER;
  totalRequests: number;
  countsByStatus: StatusCounts;
}

export interface TechnicianDashboard {
  role: Role.TECHNICIAN;
  totalAssigned: number;
  countsByStatus: StatusCounts;
  currentWorkload: number;
}

export interface DispatcherDashboard {
  role: Role.DISPATCHER;
  totalRequests: number;
  countsByStatus: StatusCounts;
  countsByCategory: CategoryCount[];
  technicianWorkload: TechnicianReport[];
}

export type Dashboard = RequesterDashboard | TechnicianDashboard | DispatcherDashboard;

@Injectable()
export class ReportsService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  getDashboard(user: AuthenticatedUser): Dashboard {
    switch (user.role) {
      case Role.REQUESTER:
        return this.requesterDashboard(user);
      case Role.TECHNICIAN:
        return this.technicianDashboard(user);
      case Role.DISPATCHER:
        return this.dispatcherDashboard();
      default:
        return this.requesterDashboard(user);
    }
  }

  /** Dispatcher-only technician rating report (feedback count and average rating). */
  getTechnicianReport(): TechnicianReport[] {
    return this.buildTechnicianReports();
  }

  private requesterDashboard(user: AuthenticatedUser): RequesterDashboard {
    const requests = this.store.listRequests().filter((request) => request.requesterId === user.id);
    return {
      role: Role.REQUESTER,
      totalRequests: requests.length,
      countsByStatus: this.countByStatus(requests),
    };
  }

  private technicianDashboard(user: AuthenticatedUser): TechnicianDashboard {
    const requests = this.store
      .listRequests()
      .filter((request) => request.assignedTechnicianId === user.id);
    const counts = this.countByStatus(requests);
    return {
      role: Role.TECHNICIAN,
      totalAssigned: requests.length,
      countsByStatus: counts,
      currentWorkload:
        requests.filter((request) => TECHNICIAN_WORKLOAD_STATUSES.has(request.status)).length,
    };
  }

  private dispatcherDashboard(): DispatcherDashboard {
    const requests = this.store.listRequests();
    const categories = this.store.listCategories();
    const countsByCategory: CategoryCount[] = categories
      .slice()
      .sort((a, b) => a.id - b.id)
      .map((category) => ({
        categoryId: category.id,
        name: category.name,
        active: category.active,
        count: requests.filter((request) => request.categoryId === category.id).length,
      }));

    return {
      role: Role.DISPATCHER,
      totalRequests: requests.length,
      countsByStatus: this.countByStatus(requests),
      countsByCategory,
      technicianWorkload: this.buildTechnicianReports(),
    };
  }

  private buildTechnicianReports(): TechnicianReport[] {
    const requests = this.store.listRequests();
    const feedback = this.store.listFeedback();
    const technicians: UserRecord[] = this.store
      .listUsers()
      .filter((user) => user.role === Role.TECHNICIAN)
      .sort((a, b) => a.id - b.id);

    return technicians.map((technician) => {
      const assigned = requests.filter(
        (request) =>
          request.assignedTechnicianId === technician.id &&
          request.status === RequestStatus.ASSIGNED,
      ).length;
      const inProgress = requests.filter(
        (request) =>
          request.assignedTechnicianId === technician.id &&
          request.status === RequestStatus.IN_PROGRESS,
      ).length;

      return {
        technicianId: technician.id,
        fullName: technician.fullName,
        email: technician.email,
        supportedCategoryIds: [...technician.supportedCategoryIds],
        assignedCount: assigned,
        inProgressCount: inProgress,
        currentWorkload: assigned + inProgress,
        ...this.feedbackStats(feedback, technician.id),
      };
    });
  }

  private feedbackStats(
    feedback: FeedbackRecord[],
    technicianId: number,
  ): { feedbackCount: number; averageRating: number | null } {
    const ratings = feedback
      .filter((record) => record.technicianId === technicianId)
      .map((record) => record.rating);

    if (ratings.length === 0) {
      return { feedbackCount: 0, averageRating: null };
    }

    const sum = ratings.reduce((total, rating) => total + rating, 0);
    return {
      feedbackCount: ratings.length,
      averageRating: Math.round((sum / ratings.length) * 100) / 100,
    };
  }

  private countByStatus(requests: Array<{ status: RequestStatus }>): StatusCounts {
    const counts = this.emptyStatusCounts();
    for (const request of requests) {
      counts[request.status] += 1;
    }
    return counts;
  }

  private emptyStatusCounts(): StatusCounts {
    return {
      [RequestStatus.OPEN]: 0,
      [RequestStatus.ASSIGNED]: 0,
      [RequestStatus.IN_PROGRESS]: 0,
      [RequestStatus.RESOLVED]: 0,
      [RequestStatus.CLOSED]: 0,
      [RequestStatus.CANCELLED]: 0,
    };
  }
}
