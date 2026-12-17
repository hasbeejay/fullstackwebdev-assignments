"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.jwtSecret = jwtSecret;
exports.jwtExpiresIn = jwtExpiresIn;
function jwtSecret() {
    return process.env.JWT_SECRET || 'fixflow-insecure-development-secret';
}
function jwtExpiresIn() {
    return process.env.JWT_EXPIRES_IN || '1h';
}
//# sourceMappingURL=jwt.config.js.map