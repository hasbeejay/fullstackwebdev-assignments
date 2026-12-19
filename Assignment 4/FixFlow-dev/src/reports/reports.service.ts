import { Inject, Injectable } from '@nestjs/common';
import { AuthUser } from '../auth/auth-user.interface';
import {
  RequestStatus,
  Role,
} from '../storage/entities';
import { FixFlowStore } from '../storage/storage.contract';
import { FIXFLOW_STORE } from '../storage/storage.tokens';

type StatusCounts = Record<RequestStatus, number>;

@Injectable()
export class ReportsService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  async dashboard(user: AuthUser) {
    if (user.role === Role.REQUESTER) {
      const [requests, feedback] = await Promise.all([
        this.store.listRequests({ requesterId: user.userId }),
        this.store.listFeedback(),
      ]);
      return {
        role: user.role,
        totalRequests: requests.length,
        countsByStatus: this.countByStatus(requests),
        activeRequests: requests.filter(
          (request) =>
            request.status !== RequestStatus.CLOSED &&
            request.status !== RequestStatus.CANCELLED,
        ).length,
        feedbackSubmitted: feedback.filter(
          (entry) => entry.requesterId === user.userId,
        ).length,
      };
    }

    if (user.role === Role.TECHNICIAN) {
      const assigned = await this.store.listRequests({ technicianId: user.userId });
      return {
        role: user.role,
        assignedJobs: assigned.length,
        countsByStatus: this.countByStatus(assigned),
        currentWorkload: assigned.filter(
          (request) =>
            request.status === RequestStatus.ASSIGNED ||
            request.status === RequestStatus.IN_PROGRESS,
        ).length,
        capacity: 3,
      };
    }

    const [allRequests, categories, technicians, feedback] = await Promise.all([
      this.store.listRequests(),
      this.store.listCategories(),
      this.store.listTechnicians(),
      this.store.listFeedback(),
    ]);

    return {
      role: user.role,
      totalRequests: allRequests.length,
      countsByStatus: this.countByStatus(allRequests),
      countsByCategory: categories.map((category) => ({
        categoryId: category.id,
        name: category.name,
        active: category.active,
        count: allRequests.filter((request) => request.categoryId === category.id)
          .length,
      })),
      workloadPerTechnician: technicians.map((technician) => {
        const jobs = allRequests.filter(
          (request) => request.assignedTechnicianId === technician.id,
        );
        return {
          technicianId: technician.id,
          fullName: technician.fullName,
          currentWorkload: jobs.filter(
            (request) =>
              request.status === RequestStatus.ASSIGNED ||
              request.status === RequestStatus.IN_PROGRESS,
          ).length,
          countsByStatus: this.countByStatus(jobs),
          feedbackCount: feedback.filter((f) => f.technicianId === technician.id)
            .length,
        };
      }),
    };
  }

  async technicianReport() {
    const [technicians, feedback, requests] = await Promise.all([
      this.store.listTechnicians(),
      this.store.listFeedback(),
      this.store.listRequests(),
    ]);

    return technicians.map((technician) => {
      const techFeedback = feedback.filter(
        (entry) => entry.technicianId === technician.id,
      );
      const sum = techFeedback.reduce((total, entry) => total + entry.rating, 0);
      const averageRating =
        techFeedback.length === 0
          ? null
          : Number((sum / techFeedback.length).toFixed(2));
      const jobs = requests.filter(
        (request) => request.assignedTechnicianId === technician.id,
      );
      return {
        technicianId: technician.id,
        fullName: technician.fullName,
        email: technician.email,
        supportedCategoryIds: technician.supportedCategoryIds,
        currentWorkload: jobs.filter(
          (request) =>
            request.status === RequestStatus.ASSIGNED ||
            request.status === RequestStatus.IN_PROGRESS,
        ).length,
        resolvedJobs: jobs.filter(
          (request) =>
            request.status === RequestStatus.RESOLVED ||
            request.status === RequestStatus.CLOSED,
        ).length,
        feedbackCount: techFeedback.length,
        averageRating,
      };
    });
  }

  private countByStatus(
    requests: Array<{ status: RequestStatus }>,
  ): StatusCounts {
    const counts = Object.values(RequestStatus).reduce((accumulator, status) => {
      accumulator[status] = 0;
      return accumulator;
    }, {} as StatusCounts);
    for (const request of requests) {
      counts[request.status] += 1;
    }
    return counts;
  }
}
