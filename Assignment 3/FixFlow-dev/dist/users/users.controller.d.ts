import { UsersService } from './users.service';
export declare class UsersController {
    private readonly usersService;
    constructor(usersService: UsersService);
    listTechnicians(): (import("../storage/entities").PublicUser & {
        activeAssignmentCount: number;
        supportedCategories: string[];
    })[];
}
