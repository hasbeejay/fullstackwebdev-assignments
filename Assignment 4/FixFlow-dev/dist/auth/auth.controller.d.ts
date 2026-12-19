import { AuthUser } from './auth-user.interface';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    register(dto: RegisterDto): Promise<{
        user: import("../storage/entities").PublicUser;
    }>;
    login(dto: LoginDto): Promise<{
        accessToken: string;
        user: ReturnType<typeof import("../storage/entities").toPublicUser>;
    }>;
    me(user: AuthUser): Promise<import("../storage/entities").PublicUser>;
}
