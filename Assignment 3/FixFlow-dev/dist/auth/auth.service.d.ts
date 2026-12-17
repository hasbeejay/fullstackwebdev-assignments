import { toPublicUser } from '../storage/entities';
import { UsersService } from '../users/users.service';
import { AuthTokenService } from './auth-token.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
export declare class AuthService {
    private readonly usersService;
    private readonly tokens;
    constructor(usersService: UsersService, tokens: AuthTokenService);
    register(dto: RegisterDto): Promise<import("../storage/entities").PublicUser>;
    login(dto: LoginDto): Promise<{
        accessToken: string;
        user: ReturnType<typeof toPublicUser>;
    }>;
    me(userId: number): Promise<import("../storage/entities").PublicUser>;
}
