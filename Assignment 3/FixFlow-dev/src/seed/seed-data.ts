import { hashSync } from 'bcryptjs';
import {
  Priority,
  RequestStatus,
  Role,
} from '../storage/entities';
import { FixFlowStore } from '../storage/storage.contract';

export const DEMO_PASSWORD = 'Passw0rd1';

export const DEMO_ACCOUNTS = [
  {
    role: 'REQUESTER',
    email: 'amina.requester@fixflow.test',
    password: DEMO_PASSWORD,
    name: 'Amina Khan',
  },
  {
    role: 'REQUESTER',
    email: 'bilal.requester@fixflow.test',
    password: DEMO_PASSWORD,
    name: 'Bilal Ahmed',
  },
  {
    role: 'TECHNICIAN',
    email: 'usman.tech@fixflow.test',
    password: DEMO_PASSWORD,
    name: 'Usman Tariq',
    supports: 'Electrical, IT Support',
  },
  {
    role: 'TECHNICIAN',
    email: 'sana.tech@fixflow.test',
    password: DEMO_PASSWORD,
    name: 'Sana Iqbal',
    supports: 'Plumbing, Furniture',
  },
  {
    role: 'TECHNICIAN',
    email: 'hamza.tech@fixflow.test',
    password: DEMO_PASSWORD,
    name: 'Hamza Ali',
    supports: 'All four categories',
  },
  {
    role: 'DISPATCHER',
    email: 'nadia.dispatcher@fixflow.test',
    password: DEMO_PASSWORD,
    name: 'Nadia Malik',
  },
];

/**
 * Reproducible seed data: 2 requesters, 3 technicians, 1 dispatcher,
 * 4 categories, 5 requests (including CLOSED + feedback, ASSIGNED and RESOLVED).
 * IDs are assigned sequentially by the store. Runs in one transaction.
 */
export async function seedStore(store: FixFlowStore): Promise<void> {
  const passwordHash = hashSync(DEMO_PASSWORD, 10);

  await store.withTransaction(async (tx) => {
    const electrical = await tx.createCategory({
      name: 'Electrical',
      description: 'Electrical faults, wiring, sockets and lighting.',
      active: true,
    });
    const plumbing = await tx.createCategory({
      name: 'Plumbing',
      description: 'Leaking pipes, taps, toilets and water supply.',
      active: true,
    });
    const itSupport = await tx.createCategory({
      name: 'IT Support',
      description: 'Projectors, computers, network and classroom AV equipment.',
      active: true,
    });
    const furniture = await tx.createCategory({
      name: 'Furniture',
      description: 'Broken desks, chairs, doors and other fixtures.',
      active: true,
    });

    const amina = await tx.createUser({
      fullName: 'Amina Khan',
      email: 'amina.requester@fixflow.test',
      passwordHash,
      role: Role.REQUESTER,
    });
    const bilal = await tx.createUser({
      fullName: 'Bilal Ahmed',
      email: 'bilal.requester@fixflow.test',
      passwordHash,
      role: Role.REQUESTER,
    });
    const usman = await tx.createUser({
      fullName: 'Usman Tariq',
      email: 'usman.tech@fixflow.test',
      passwordHash,
      role: Role.TECHNICIAN,
      supportedCategoryIds: [electrical.id, itSupport.id],
    });
    const sana = await tx.createUser({
      fullName: 'Sana Iqbal',
      email: 'sana.tech@fixflow.test',
      passwordHash,
      role: Role.TECHNICIAN,
      supportedCategoryIds: [plumbing.id, furniture.id],
    });
    await tx.createUser({
      fullName: 'Hamza Ali',
      email: 'hamza.tech@fixflow.test',
      passwordHash,
      role: Role.TECHNICIAN,
      supportedCategoryIds: [
        electrical.id,
        plumbing.id,
        itSupport.id,
        furniture.id,
      ],
    });
    await tx.createUser({
      fullName: 'Nadia Malik',
      email: 'nadia.dispatcher@fixflow.test',
      passwordHash,
      role: Role.DISPATCHER,
    });

    // 1. Amina: OPEN electrical request.
    const openRequest = await tx.createRequest({
      requesterId: amina.id,
      title: 'Flickering lights in computer lab',
      description:
        'The ceiling lights flicker continuously and one socket sparks when used.',
      categoryId: electrical.id,
      building: 'Science Block',
      room: 'Lab 2',
      priority: Priority.HIGH,
      status: RequestStatus.OPEN,
    });
    await tx.addHistory({
      requestId: openRequest.id,
      fromStatus: null,
      toStatus: RequestStatus.OPEN,
      actorId: amina.id,
      note: 'Request created',
    });

    // 2. Amina: CLOSED plumbing request with feedback for Sana.
    const closedRequest = await tx.createRequest({
      requesterId: amina.id,
      title: 'Leaking pipe under kitchen sink',
      description:
        'Water drips from the pipe under the sink and the cabinet floor stays wet.',
      categoryId: plumbing.id,
      building: 'Hostel A',
      room: 'Kitchen',
      priority: Priority.MEDIUM,
      status: RequestStatus.OPEN,
    });
    await tx.addHistory({
      requestId: closedRequest.id,
      fromStatus: null,
      toStatus: RequestStatus.OPEN,
      actorId: amina.id,
      note: 'Request created',
    });
    await tx.updateRequest(closedRequest.id, {
      status: RequestStatus.ASSIGNED,
      assignedTechnicianId: sana.id,
      updatedAt: new Date().toISOString(),
    });
    await tx.addHistory({
      requestId: closedRequest.id,
      fromStatus: RequestStatus.OPEN,
      toStatus: RequestStatus.ASSIGNED,
      actorId: 6,
      note: 'Assigned to Sana Iqbal',
    });
    await tx.updateRequest(closedRequest.id, {
      status: RequestStatus.IN_PROGRESS,
      updatedAt: new Date().toISOString(),
    });
    await tx.addHistory({
      requestId: closedRequest.id,
      fromStatus: RequestStatus.ASSIGNED,
      toStatus: RequestStatus.IN_PROGRESS,
      actorId: sana.id,
      note: null,
    });
    const closedResolution =
      'Replaced the worn pipe joint and sealed the connection. No leak after test run.';
    await tx.updateRequest(closedRequest.id, {
      status: RequestStatus.RESOLVED,
      resolutionNote: closedResolution,
      updatedAt: new Date().toISOString(),
    });
    await tx.addHistory({
      requestId: closedRequest.id,
      fromStatus: RequestStatus.IN_PROGRESS,
      toStatus: RequestStatus.RESOLVED,
      actorId: sana.id,
      note: closedResolution,
    });
    await tx.updateRequest(closedRequest.id, {
      status: RequestStatus.CLOSED,
      updatedAt: new Date().toISOString(),
    });
    await tx.addHistory({
      requestId: closedRequest.id,
      fromStatus: RequestStatus.RESOLVED,
      toStatus: RequestStatus.CLOSED,
      actorId: amina.id,
      note: 'Completion confirmed by requester',
    });
    await tx.createFeedback({
      requestId: closedRequest.id,
      requesterId: amina.id,
      technicianId: sana.id,
      rating: 5,
      comment: 'Fixed quickly and cleaned up afterwards.',
    });

    // 3. Amina: ASSIGNED IT Support request (Usman).
    const assignedRequest = await tx.createRequest({
      requesterId: amina.id,
      title: 'Projector in lecture hall will not turn on',
      description:
        'The projector shows no power light and the remote has fresh batteries.',
      categoryId: itSupport.id,
      building: 'Main Academic Block',
      room: 'Hall 3',
      priority: Priority.HIGH,
      status: RequestStatus.OPEN,
    });
    await tx.addHistory({
      requestId: assignedRequest.id,
      fromStatus: null,
      toStatus: RequestStatus.OPEN,
      actorId: amina.id,
      note: 'Request created',
    });
    await tx.updateRequest(assignedRequest.id, {
      status: RequestStatus.ASSIGNED,
      assignedTechnicianId: usman.id,
      updatedAt: new Date().toISOString(),
    });
    await tx.addHistory({
      requestId: assignedRequest.id,
      fromStatus: RequestStatus.OPEN,
      toStatus: RequestStatus.ASSIGNED,
      actorId: 6,
      note: 'Assigned to Usman Tariq',
    });

    // 4. Bilal: RESOLVED furniture request (Sana).
    const resolvedRequest = await tx.createRequest({
      requesterId: bilal.id,
      title: 'Broken chair in reading room',
      description:
        'The backrest of chair 14 is loose and wobbles when someone sits on it.',
      categoryId: furniture.id,
      building: 'Central Library',
      room: 'Reading Room',
      priority: Priority.LOW,
      status: RequestStatus.OPEN,
    });
    await tx.addHistory({
      requestId: resolvedRequest.id,
      fromStatus: null,
      toStatus: RequestStatus.OPEN,
      actorId: bilal.id,
      note: 'Request created',
    });
    await tx.updateRequest(resolvedRequest.id, {
      status: RequestStatus.ASSIGNED,
      assignedTechnicianId: sana.id,
      updatedAt: new Date().toISOString(),
    });
    await tx.addHistory({
      requestId: resolvedRequest.id,
      fromStatus: RequestStatus.OPEN,
      toStatus: RequestStatus.ASSIGNED,
      actorId: 6,
      note: 'Assigned to Sana Iqbal',
    });
    await tx.updateRequest(resolvedRequest.id, {
      status: RequestStatus.IN_PROGRESS,
      updatedAt: new Date().toISOString(),
    });
    await tx.addHistory({
      requestId: resolvedRequest.id,
      fromStatus: RequestStatus.ASSIGNED,
      toStatus: RequestStatus.IN_PROGRESS,
      actorId: sana.id,
      note: null,
    });
    const resolvedNote =
      'Replaced the loose screws and reinforced the backrest mounting plate.';
    await tx.updateRequest(resolvedRequest.id, {
      status: RequestStatus.RESOLVED,
      resolutionNote: resolvedNote,
      updatedAt: new Date().toISOString(),
    });
    await tx.addHistory({
      requestId: resolvedRequest.id,
      fromStatus: RequestStatus.IN_PROGRESS,
      toStatus: RequestStatus.RESOLVED,
      actorId: sana.id,
      note: resolvedNote,
    });

    // 5. Bilal: OPEN IT Support request.
    const bilalOpen = await tx.createRequest({
      requesterId: bilal.id,
      title: 'No internet in hostel study room',
      description:
        'Wi-Fi connects but no websites load in the hostel study room since morning.',
      categoryId: itSupport.id,
      building: 'Hostel B',
      room: 'Study Room',
      priority: Priority.MEDIUM,
      status: RequestStatus.OPEN,
    });
    await tx.addHistory({
      requestId: bilalOpen.id,
      fromStatus: null,
      toStatus: RequestStatus.OPEN,
      actorId: bilal.id,
      note: 'Request created',
    });
  });
}
