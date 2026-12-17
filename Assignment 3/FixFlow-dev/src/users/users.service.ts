import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from 'bcryptjs';
import { PublicUser, Role, toPublicUser, UserRecord } from '../storage/entities';
import { FixFlowStore } from '../storage/storage.contract';
import { FIXFLOW_STORE } from '../storage/storage.tokens';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

@Injectable()
export class UsersService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  async createRequester(input: {
    fullName: string;
    email: string;
    password: string;
  }): Promise<PublicUser> {
    // Hash first; the duplicate check + insert below is synchronous so two
    // concurrent registrations cannot both pass the uniqueness check.
    const passwordHash = await hash(input.password, 10);
    const email = normalizeEmail(input.email);
    if (this.store.findUserByEmail(email)) {
      throw new ConflictException('An account with this email already exists');
    }
    const user = this.store.createUser({
      fullName: input.fullName,
      email,
      passwordHash,
      role: Role.REQUESTER,
      supportedCategoryIds: [],
    });
    return toPublicUser(user);
  }

  findRecordByEmail(email: string): UserRecord | undefined {
    return this.store.findUserByEmail(normalizeEmail(email));
  }

  getRecordById(id: number): UserRecord {
    const user = this.store.findUserById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  getPublicById(id: number): PublicUser {
    return toPublicUser(this.getRecordById(id));
  }

  listTechnicians(): Array<
    PublicUser & { activeAssignmentCount: number; supportedCategories: string[] }
  > {
    const categories = this.store.listCategories();
    return this.store.listTechnicians().map((tech) => ({
      ...toPublicUser(tech),
      activeAssignmentCount: this.store.countActiveAssignmentsByTechnician(tech.id),
      supportedCategories: tech.supportedCategoryIds
        .map((id) => categories.find((category) => category.id === id)?.name)
        .filter((name): name is string => Boolean(name)),
    }));
  }
}
