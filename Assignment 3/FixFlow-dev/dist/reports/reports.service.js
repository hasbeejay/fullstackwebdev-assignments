"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportsService = void 0;
const common_1 = require("@nestjs/common");
const entities_1 = require("../storage/entities");
const storage_tokens_1 = require("../storage/storage.tokens");
let ReportsService = class ReportsService {
    constructor(store) {
        this.store = store;
    }
    async dashboard(user) {
        if (user.role === entities_1.Role.REQUESTER) {
            const [requests, feedback] = await Promise.all([
                this.store.listRequests({ requesterId: user.userId }),
                this.store.listFeedback(),
            ]);
            return {
                role: user.role,
                totalRequests: requests.length,
                countsByStatus: this.countByStatus(requests),
                activeRequests: requests.filter((request) => request.status !== entities_1.RequestStatus.CLOSED &&
                    request.status !== entities_1.RequestStatus.CANCELLED).length,
                feedbackSubmitted: feedback.filter((entry) => entry.requesterId === user.userId).length,
            };
        }
        if (user.role === entities_1.Role.TECHNICIAN) {
            const assigned = await this.store.listRequests({ technicianId: user.userId });
            return {
                role: user.role,
                assignedJobs: assigned.length,
                countsByStatus: this.countByStatus(assigned),
                currentWorkload: assigned.filter((request) => request.status === entities_1.RequestStatus.ASSIGNED ||
                    request.status === entities_1.RequestStatus.IN_PROGRESS).length,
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
                const jobs = allRequests.filter((request) => request.assignedTechnicianId === technician.id);
                return {
                    technicianId: technician.id,
                    fullName: technician.fullName,
                    currentWorkload: jobs.filter((request) => request.status === entities_1.RequestStatus.ASSIGNED ||
                        request.status === entities_1.RequestStatus.IN_PROGRESS).length,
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
            const techFeedback = feedback.filter((entry) => entry.technicianId === technician.id);
            const sum = techFeedback.reduce((total, entry) => total + entry.rating, 0);
            const averageRating = techFeedback.length === 0
                ? null
                : Number((sum / techFeedback.length).toFixed(2));
            const jobs = requests.filter((request) => request.assignedTechnicianId === technician.id);
            return {
                technicianId: technician.id,
                fullName: technician.fullName,
                email: technician.email,
                supportedCategoryIds: technician.supportedCategoryIds,
                currentWorkload: jobs.filter((request) => request.status === entities_1.RequestStatus.ASSIGNED ||
                    request.status === entities_1.RequestStatus.IN_PROGRESS).length,
                resolvedJobs: jobs.filter((request) => request.status === entities_1.RequestStatus.RESOLVED ||
                    request.status === entities_1.RequestStatus.CLOSED).length,
                feedbackCount: techFeedback.length,
                averageRating,
            };
        });
    }
    countByStatus(requests) {
        const counts = Object.values(entities_1.RequestStatus).reduce((accumulator, status) => {
            accumulator[status] = 0;
            return accumulator;
        }, {});
        for (const request of requests) {
            counts[request.status] += 1;
        }
        return counts;
    }
};
exports.ReportsService = ReportsService;
exports.ReportsService = ReportsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(storage_tokens_1.FIXFLOW_STORE)),
    __metadata("design:paramtypes", [Object])
], ReportsService);
//# sourceMappingURL=reports.service.js.map