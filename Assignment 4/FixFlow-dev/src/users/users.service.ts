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
    // Hash first; the duplicate check + insert below runs inside one
    // serialized transaction so two concurrent registrations cannot both
    // pass the uniqueness check.
    const passwordHash = await hash(input.password, 10);
    const email = normalizeEmail(input.email);
    return this.store.withTransaction(async (tx) => {
      if (await tx.findUserByEmail(email)) {
        throw new ConflictException('An account with this email already exists');
      }
      const user = await tx.createUser({
        fullName: input.fullName,
        email,
        passwordHash,
        role: Role.REQUESTER,
        supportedCategoryIds: [],
      });
      return toPublicUser(user);
    });
  }

  async findRecordByEmail(email: string): Promise<UserRecord | undefined> {
    return this.store.findUserByEmail(normalizeEmail(email));
  }

  async getRecordById(id: number): Promise<UserRecord> {
    const user = await this.store.findUserById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async getPublicById(id: number): Promise<PublicUser> {
    return toPublicUser(await this.getRecordById(id));
  }

  async listTechnicians(): Promise<
    Array<PublicUser & { activeAssignmentCount: number; supportedCategories: string[] }>
  > {
    const [categories, technicians] = await Promise.all([
      this.store.listCategories(),
      this.store.listTechnicians(),
    ]);
    const counts = await Promise.all(
      technicians.map((tech) =>
        this.store.countActiveAssignmentsByTechnician(tech.id),
      ),
    );
    return technicians.map((tech, index) => ({
      ...toPublicUser(tech),
      activeAssignmentCount: counts[index],
      supportedCategories: tech.supportedCategoryIds
        .map((id) => categories.find((category) => category.id === id)?.name)
        .filter((name): name is string => Boolean(name)),
    }));
  }
}
