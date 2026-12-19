import { SetMetadata } from '@nestjs/common';
import { Role } from '../../storage/entities';

export const ROLES_KEY = 'roles';

/** Restricts a route to the listed roles (authentication is still required). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
