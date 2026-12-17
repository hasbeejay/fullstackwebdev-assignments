import { Role } from '../storage/entities';
export interface AuthUser {
    userId: number;
    email: string;
    fullName: string;
    role: Role;
}
export interface JwtPayload {
    sub: number;
    email: string;
    name: string;
    role: Role;
    iat?: number;
    exp?: number;
}
