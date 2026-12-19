"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ACTIVE_STATUSES = exports.Priority = exports.RequestStatus = exports.Role = void 0;
exports.toPublicUser = toPublicUser;
var Role;
(function (Role) {
    Role["REQUESTER"] = "REQUESTER";
    Role["TECHNICIAN"] = "TECHNICIAN";
    Role["DISPATCHER"] = "DISPATCHER";
})(Role || (exports.Role = Role = {}));
var RequestStatus;
(function (RequestStatus) {
    RequestStatus["OPEN"] = "OPEN";
    RequestStatus["ASSIGNED"] = "ASSIGNED";
    RequestStatus["IN_PROGRESS"] = "IN_PROGRESS";
    RequestStatus["RESOLVED"] = "RESOLVED";
    RequestStatus["CLOSED"] = "CLOSED";
    RequestStatus["CANCELLED"] = "CANCELLED";
})(RequestStatus || (exports.RequestStatus = RequestStatus = {}));
var Priority;
(function (Priority) {
    Priority["LOW"] = "LOW";
    Priority["MEDIUM"] = "MEDIUM";
    Priority["HIGH"] = "HIGH";
})(Priority || (exports.Priority = Priority = {}));
function toPublicUser(user) {
    return {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        supportedCategoryIds: [...user.supportedCategoryIds],
        createdAt: user.createdAt,
    };
}
exports.ACTIVE_STATUSES = [
    RequestStatus.OPEN,
    RequestStatus.ASSIGNED,
    RequestStatus.IN_PROGRESS,
    RequestStatus.RESOLVED,
];
//# sourceMappingURL=entities.js.map