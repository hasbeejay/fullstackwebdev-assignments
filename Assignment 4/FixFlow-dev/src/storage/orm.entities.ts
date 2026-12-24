import { Column, Entity, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';
import { Priority, RequestStatus, Role } from './entities';

// Keep the ISO timestamp format used by the HTTP and in-memory stores.
const timestamp = {
  type: 'timestamptz' as const,
  default: () => 'now()',
  transformer: {
    to: (value: string) => value,
    from: (value: Date) => value.toISOString(),
  },
};

@Entity('categories')
export class CategoryEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'boolean', default: true })
  active: boolean;

  @Column({ ...timestamp, name: 'created_at' })
  createdAt: string;

  @Column({ ...timestamp, name: 'updated_at' })
  updatedAt: string;
}

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text', name: 'full_name' })
  fullName: string;

  @Column({ type: 'text' })
  email: string;

  @Column({ type: 'text', name: 'password_hash' })
  passwordHash: string;

  @Column({ type: 'text' })
  role: Role;

  @Column({ ...timestamp, name: 'created_at' })
  createdAt: string;
}

@Entity('user_supported_categories')
export class UserCategoryEntity {
  @PrimaryColumn({ type: 'integer', name: 'user_id' })
  userId: number;

  @PrimaryColumn({ type: 'integer', name: 'category_id' })
  categoryId: number;
}

@Entity('service_requests')
export class ServiceRequestEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer', name: 'requester_id' })
  requesterId: number;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'integer', name: 'category_id' })
  categoryId: number;

  @Column({ type: 'text' })
  building: string;

  @Column({ type: 'text' })
  room: string;

  @Column({ type: 'text' })
  priority: Priority;

  @Column({ type: 'text' })
  status: RequestStatus;

  @Column({ type: 'integer', name: 'assigned_technician_id', nullable: true })
  assignedTechnicianId: number | null;

  @Column({ type: 'text', name: 'resolution_note', nullable: true })
  resolutionNote: string | null;

  @Column({ ...timestamp, name: 'created_at' })
  createdAt: string;

  @Column({ ...timestamp, name: 'updated_at' })
  updatedAt: string;
}

@Entity('status_history')
export class StatusHistoryEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer', name: 'request_id' })
  requestId: number;

  @Column({ type: 'text', name: 'from_status', nullable: true })
  fromStatus: RequestStatus | null;

  @Column({ type: 'text', name: 'to_status' })
  toStatus: RequestStatus;

  @Column({ type: 'integer', name: 'actor_id' })
  actorId: number;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Column({ ...timestamp, name: 'created_at' })
  createdAt: string;
}

@Entity('feedback')
export class FeedbackEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer', name: 'request_id' })
  requestId: number;

  @Column({ type: 'integer', name: 'requester_id' })
  requesterId: number;

  @Column({ type: 'integer', name: 'technician_id', nullable: true })
  technicianId: number | null;

  @Column({ type: 'integer' })
  rating: number;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @Column({ ...timestamp, name: 'created_at' })
  createdAt: string;
}
