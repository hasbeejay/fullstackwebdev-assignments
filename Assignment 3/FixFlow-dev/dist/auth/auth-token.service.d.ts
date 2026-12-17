import { JwtService } from '@nestjs/jwt';
import { toPublicUser, UserRecord } from '../storage/entities';
export declare class AuthTokenService {
    private readonly jwtService;
    constructor(jwtService: JwtService);
    issue(user: UserRecord): {
        accessToken: string;
        user: ReturnType<typeof toPublicUser>;
    };
}
