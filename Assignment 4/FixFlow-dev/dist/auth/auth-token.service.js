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
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthTokenService = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const entities_1 = require("../storage/entities");
let AuthTokenService = class AuthTokenService {
    constructor(jwtService) {
        this.jwtService = jwtService;
    }
    issue(user) {
        const payload = {
            userId: user.id,
            email: user.email,
            fullName: user.fullName,
            role: user.role,
        };
        const accessToken = this.jwtService.sign({
            sub: payload.userId,
            email: payload.email,
            name: payload.fullName,
            role: payload.role,
        });
        return { accessToken, user: (0, entities_1.toPublicUser)(user) };
    }
};
exports.AuthTokenService = AuthTokenService;
exports.AuthTokenService = AuthTokenService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [jwt_1.JwtService])
], AuthTokenService);
//# sourceMappingURL=auth-token.service.js.map