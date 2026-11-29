import * as bcrypt from 'bcryptjs';
import { RequestPriority } from '../common/enums/request-priority.enum';
import { RequestStatus } from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';

export interface SeedDemoAccount {
  fullName: string;
  email: string;
  password: string;
  role: Role;
  supportedCategoryIds: number[];
}

export const SEED_DEMO_ACCOUNTS: SeedDemoAccount[] = [
  {
    fullName: 'Alice Johnson',
    email: 'alice.requester@university.edu',
    password: 'Requester123!',
    role: Role.REQUESTER,
    supportedCategoryIds: [],
  },
  {
    fullName: 'Bob Smith',
    email: 'bob.requester@university.edu',
    password: 'Requester123!',
    role: Role.REQUESTER,
    supportedCategoryIds: [],
  },
  {
    fullName: 'Charlie Davis',
    email: 'charlie.tech@university.edu',
    password: 'Tech1234!',
    role: Role.TECHNICIAN,
    supportedCategoryIds: [1, 2], // Electrical, Plumbing
  },
  {
    fullName: 'Diana Prince',
    email: 'diana.tech@university.edu',
    password: 'Tech1234!',
    role: Role.TECHNICIAN,
    supportedCategoryIds: [3], // IT Support
  },
  {
    fullName: 'Evan Wright',
    email: 'evan.tech@university.edu',
    password: 'Tech1234!',
    role: Role.TECHNICIAN,
    supportedCategoryIds: [1, 4], // Electrical, Furniture
  },
  {
    fullName: 'Frank Miller',
    email: 'frank.dispatcher@university.edu',
    password: 'Dispatch123!',
    role: Role.DISPATCHER,
    supportedCategoryIds: [],
  },
];

export const SEED_CATEGORIES = [
  {
    name: 'Electrical',
    description: 'Lighting, wiring, circuit breakers, outlets, and power distribution issues.',
    active: true,
  },
  {
    name: 'Plumbing',
    description: 'Leaking pipes, faucets, drains, restrooms, and water supply repairs.',
    active: true,
  },
  {
    name: 'IT Support',
    description: 'Classroom projectors, podium PCs, campus Wi-Fi, and AV equipment.',
    active: true,
  },
  {
    name: 'Furniture',
    description: 'Desks, chairs, whiteboards, doors, locks, and classroom fixtures.',
    active: true,
  },
];

export interface SeedRequestBlueprint {
  title: string;
  description: string;
  categoryId: number;
  building: string;
  room: string;
  priority: RequestPriority;
  requesterEmail: string;
  status: RequestStatus;
  technicianEmail?: string;
  resolutionNote?: string;
  feedback?: { rating: number; comment: string };
}

export const SEED_REQUESTS: SeedRequestBlueprint[] = [
  {
    title: 'Flickering overhead lights in Lecture Hall A',
    description: 'Two fluorescent light panels near the front podium flicker continuously during lectures.',
    categoryId: 1,
    building: 'Academic Block A',
    room: 'A-101',
    priority: RequestPriority.MEDIUM,
    requesterEmail: 'alice.requester@university.edu',
    status: RequestStatus.OPEN,
  },
  {
    title: 'Projector HDMI input not detected',
    description: 'Ceiling-mounted projector in Lab 204 displays no signal when connected to the podium HDMI cable.',
    categoryId: 3,
    building: 'CS Building',
    room: 'CS-204',
    priority: RequestPriority.HIGH,
    requesterEmail: 'alice.requester@university.edu',
    status: RequestStatus.ASSIGNED,
    technicianEmail: 'diana.tech@university.edu',
  },
  {
    title: 'Leaking sink pipe in second floor washroom',
    description: 'Water is dripping steadily from the U-bend pipe beneath the middle sink in the east washroom.',
    categoryId: 2,
    building: 'Engineering Block',
    room: 'E-202',
    priority: RequestPriority.HIGH,
    requesterEmail: 'bob.requester@university.edu',
    status: RequestStatus.IN_PROGRESS,
    technicianEmail: 'charlie.tech@university.edu',
  },
  {
    title: 'Broken chair hinge in seminar room',
    description: 'The swivel chair at the instructor desk has a cracked base and tilts dangerously.',
    categoryId: 4,
    building: 'Library Annex',
    room: 'L-105',
    priority: RequestPriority.LOW,
    requesterEmail: 'bob.requester@university.edu',
    status: RequestStatus.CLOSED,
    technicianEmail: 'evan.tech@university.edu',
    resolutionNote: 'Replaced the damaged chair base cylinder and tested stability.',
    feedback: {
      rating: 5,
      comment: 'Quick and clean replacement before the morning seminar.',
    },
  },
];

export async function hashSeedPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}
