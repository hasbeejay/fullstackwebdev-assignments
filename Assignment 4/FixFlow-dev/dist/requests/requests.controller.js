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
exports.RequestsController = void 0;
const common_1 = require("@nestjs/common");
const current_user_decorator_1 = require("../common/decorators/current-user.decorator");
const roles_decorator_1 = require("../common/decorators/roles.decorator");
const entities_1 = require("../storage/entities");
const assign_technician_dto_1 = require("./dto/assign-technician.dto");
const create_request_dto_1 = require("./dto/create-request.dto");
const feedback_dto_1 = require("./dto/feedback.dto");
const list_requests_query_dto_1 = require("./dto/list-requests-query.dto");
const reopen_request_dto_1 = require("./dto/reopen-request.dto");
const resolve_request_dto_1 = require("./dto/resolve-request.dto");
const update_request_dto_1 = require("./dto/update-request.dto");
const requests_service_1 = require("./requests.service");
let RequestsController = class RequestsController {
    constructor(requestsService) {
        this.requestsService = requestsService;
    }
    create(dto, user) {
        return this.requestsService.create(dto, user);
    }
    list(query, user) {
        return this.requestsService.list(query, user);
    }
    details(id, user) {
        return this.requestsService.details(id, user);
    }
    update(id, dto, user) {
        return this.requestsService.update(id, dto, user);
    }
    cancel(id, user) {
        return this.requestsService.cancel(id, user);
    }
    assign(id, dto, user) {
        return this.requestsService.assign(id, dto, user);
    }
    start(id, user) {
        return this.requestsService.start(id, user);
    }
    resolve(id, dto, user) {
        return this.requestsService.resolve(id, dto, user);
    }
    close(id, user) {
        return this.requestsService.close(id, user);
    }
    reopen(id, dto, user) {
        return this.requestsService.reopen(id, dto, user);
    }
    feedback(id, dto, user) {
        return this.requestsService.submitFeedback(id, dto, user);
    }
};
exports.RequestsController = RequestsController;
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(entities_1.Role.REQUESTER),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_request_dto_1.CreateRequestDto, Object]),
    __metadata("design:returntype", void 0)
], RequestsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [list_requests_query_dto_1.ListRequestsQueryDto, Object]),
    __metadata("design:returntype", void 0)
], RequestsController.prototype, "list", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], RequestsController.prototype, "details", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, roles_decorator_1.Roles)(entities_1.Role.REQUESTER),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, update_request_dto_1.UpdateRequestDto, Object]),
    __metadata("design:returntype", void 0)
], RequestsController.prototype, "update", null);
__decorate([
    (0, common_1.Post)(':id/cancel'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(entities_1.Role.REQUESTER),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], RequestsController.prototype, "cancel", null);
__decorate([
    (0, common_1.Post)(':id/assign'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(entities_1.Role.DISPATCHER),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, assign_technician_dto_1.AssignTechnicianDto, Object]),
    __metadata("design:returntype", void 0)
], RequestsController.prototype, "assign", null);
__decorate([
    (0, common_1.Post)(':id/start'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(entities_1.Role.TECHNICIAN),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], RequestsController.prototype, "start", null);
__decorate([
    (0, common_1.Post)(':id/resolve'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(entities_1.Role.TECHNICIAN),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, resolve_request_dto_1.ResolveRequestDto, Object]),
    __metadata("design:returntype", void 0)
], RequestsController.prototype, "resolve", null);
__decorate([
    (0, common_1.Post)(':id/close'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(entities_1.Role.REQUESTER),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], RequestsController.prototype, "close", null);
__decorate([
    (0, common_1.Post)(':id/reopen'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(entities_1.Role.REQUESTER),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, reopen_request_dto_1.ReopenRequestDto, Object]),
    __metadata("design:returntype", void 0)
], RequestsController.prototype, "reopen", null);
__decorate([
    (0, common_1.Post)(':id/feedback'),
    (0, roles_decorator_1.Roles)(entities_1.Role.REQUESTER),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, feedback_dto_1.FeedbackDto, Object]),
    __metadata("design:returntype", void 0)
], RequestsController.prototype, "feedback", null);
exports.RequestsController = RequestsController = __decorate([
    (0, common_1.Controller)('requests'),
    __metadata("design:paramtypes", [requests_service_1.RequestsService])
], RequestsController);
//# sourceMappingURL=requests.controller.js.map