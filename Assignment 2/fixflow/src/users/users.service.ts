import { Inject, Injectable } from '@nestjs/common';
import { Role } from '../common/enums/role.enum';
import { FIXFLOW_STORE } from '../storage/storage.constants';
import type { FixFlowStore, UserRecord } from '../storage/storage.types';

export type PublicUser = Omit<UserRecord, 'passwordHash'>;

@Injectable()
export class UsersService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  static toPublicUser(user: UserRecord): PublicUser {
    const { passwordHash: _omitted, ...publicUser } = user;
    return publicUser;
  }

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  findById(id: number): UserRecord | undefined {
    return this.store.findUserById(id);
  }

  findByEmail(email: string): UserRecord | undefined {
    return this.store.findUserByEmail(this.normalizeEmail(email));
  }

  listTechnicians(): PublicUser[] {
    return this.store
      .listUsers()
      .filter((u) => u.role === Role.TECHNICIAN)
      .map((u) => UsersService.toPublicUser(u));
  }

  async runExclusive<T>(fn: () => Promise<T> | T): Promise<T> {
    return this.store.runExclusive(fn);
  }

  createRequester(input: {
    fullName: string;
    email: string;
    passwordHash: string;
  }): PublicUser {
    const created = this.store.createUser({
      fullName: input.fullName,
      email: this.normalizeEmail(input.email),
      passwordHash: input.passwordHash,
      role: Role.REQUESTER,
      supportedCategoryIds: [],
    });
    return UsersService.toPublicUser(created);
  }
}
