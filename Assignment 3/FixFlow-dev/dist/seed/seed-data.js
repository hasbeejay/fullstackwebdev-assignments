"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEMO_ACCOUNTS = exports.DEMO_PASSWORD = void 0;
exports.seedStore = seedStore;
const bcryptjs_1 = require("bcryptjs");
const entities_1 = require("../storage/entities");
exports.DEMO_PASSWORD = 'Passw0rd1';
exports.DEMO_ACCOUNTS = [
    {
        role: 'REQUESTER',
        email: 'amina.requester@fixflow.test',
        password: exports.DEMO_PASSWORD,
        name: 'Amina Khan',
    },
    {
        role: 'REQUESTER',
        email: 'bilal.requester@fixflow.test',
        password: exports.DEMO_PASSWORD,
        name: 'Bilal Ahmed',
    },
    {
        role: 'TECHNICIAN',
        email: 'usman.tech@fixflow.test',
        password: exports.DEMO_PASSWORD,
        name: 'Usman Tariq',
        supports: 'Electrical, IT Support',
    },
    {
        role: 'TECHNICIAN',
        email: 'sana.tech@fixflow.test',
        password: exports.DEMO_PASSWORD,
        name: 'Sana Iqbal',
        supports: 'Plumbing, Furniture',
    },
    {
        role: 'TECHNICIAN',
        email: 'hamza.tech@fixflow.test',
        password: exports.DEMO_PASSWORD,
        name: 'Hamza Ali',
        supports: 'All four categories',
    },
    {
        role: 'DISPATCHER',
        email: 'nadia.dispatcher@fixflow.test',
        password: exports.DEMO_PASSWORD,
        name: 'Nadia Malik',
    },
];
async function seedStore(store) {
    const passwordHash = (0, bcryptjs_1.hashSync)(exports.DEMO_PASSWORD, 10);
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
            role: entities_1.Role.REQUESTER,
        });
        const bilal = await tx.createUser({
            fullName: 'Bilal Ahmed',
            email: 'bilal.requester@fixflow.test',
            passwordHash,
            role: entities_1.Role.REQUESTER,
        });
        const usman = await tx.createUser({
            fullName: 'Usman Tariq',
            email: 'usman.tech@fixflow.test',
            passwordHash,
            role: entities_1.Role.TECHNICIAN,
            supportedCategoryIds: [electrical.id, itSupport.id],
        });
        const sana = await tx.createUser({
            fullName: 'Sana Iqbal',
            email: 'sana.tech@fixflow.test',
            passwordHash,
            role: entities_1.Role.TECHNICIAN,
            supportedCategoryIds: [plumbing.id, furniture.id],
        });
        await tx.createUser({
            fullName: 'Hamza Ali',
            email: 'hamza.tech@fixflow.test',
            passwordHash,
            role: entities_1.Role.TECHNICIAN,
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
            role: entities_1.Role.DISPATCHER,
        });
        const openRequest = await tx.createRequest({
            requesterId: amina.id,
            title: 'Flickering lights in computer lab',
            description: 'The ceiling lights flicker continuously and one socket sparks when used.',
            categoryId: electrical.id,
            building: 'Science Block',
            room: 'Lab 2',
            priority: entities_1.Priority.HIGH,
            status: entities_1.RequestStatus.OPEN,
        });
        await tx.addHistory({
            requestId: openRequest.id,
            fromStatus: null,
            toStatus: entities_1.RequestStatus.OPEN,
            actorId: amina.id,
            note: 'Request created',
        });
        const closedRequest = await tx.createRequest({
            requesterId: amina.id,
            title: 'Leaking pipe under kitchen sink',
            description: 'Water drips from the pipe under the sink and the cabinet floor stays wet.',
            categoryId: plumbing.id,
            building: 'Hostel A',
            room: 'Kitchen',
            priority: entities_1.Priority.MEDIUM,
            status: entities_1.RequestStatus.OPEN,
        });
        await tx.addHistory({
            requestId: closedRequest.id,
            fromStatus: null,
            toStatus: entities_1.RequestStatus.OPEN,
            actorId: amina.id,
            note: 'Request created',
        });
        await tx.updateRequest(closedRequest.id, {
            status: entities_1.RequestStatus.ASSIGNED,
            assignedTechnicianId: sana.id,
            updatedAt: new Date().toISOString(),
        });
        await tx.addHistory({
            requestId: closedRequest.id,
            fromStatus: entities_1.RequestStatus.OPEN,
            toStatus: entities_1.RequestStatus.ASSIGNED,
            actorId: 6,
            note: 'Assigned to Sana Iqbal',
        });
        await tx.updateRequest(closedRequest.id, {
            status: entities_1.RequestStatus.IN_PROGRESS,
            updatedAt: new Date().toISOString(),
        });
        await tx.addHistory({
            requestId: closedRequest.id,
            fromStatus: entities_1.RequestStatus.ASSIGNED,
            toStatus: entities_1.RequestStatus.IN_PROGRESS,
            actorId: sana.id,
            note: null,
        });
        const closedResolution = 'Replaced the worn pipe joint and sealed the connection. No leak after test run.';
        await tx.updateRequest(closedRequest.id, {
            status: entities_1.RequestStatus.RESOLVED,
            resolutionNote: closedResolution,
            updatedAt: new Date().toISOString(),
        });
        await tx.addHistory({
            requestId: closedRequest.id,
            fromStatus: entities_1.RequestStatus.IN_PROGRESS,
            toStatus: entities_1.RequestStatus.RESOLVED,
            actorId: sana.id,
            note: closedResolution,
        });
        await tx.updateRequest(closedRequest.id, {
            status: entities_1.RequestStatus.CLOSED,
            updatedAt: new Date().toISOString(),
        });
        await tx.addHistory({
            requestId: closedRequest.id,
            fromStatus: entities_1.RequestStatus.RESOLVED,
            toStatus: entities_1.RequestStatus.CLOSED,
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
        const assignedRequest = await tx.createRequest({
            requesterId: amina.id,
            title: 'Projector in lecture hall will not turn on',
            description: 'The projector shows no power light and the remote has fresh batteries.',
            categoryId: itSupport.id,
            building: 'Main Academic Block',
            room: 'Hall 3',
            priority: entities_1.Priority.HIGH,
            status: entities_1.RequestStatus.OPEN,
        });
        await tx.addHistory({
            requestId: assignedRequest.id,
            fromStatus: null,
            toStatus: entities_1.RequestStatus.OPEN,
            actorId: amina.id,
            note: 'Request created',
        });
        await tx.updateRequest(assignedRequest.id, {
            status: entities_1.RequestStatus.ASSIGNED,
            assignedTechnicianId: usman.id,
            updatedAt: new Date().toISOString(),
        });
        await tx.addHistory({
            requestId: assignedRequest.id,
            fromStatus: entities_1.RequestStatus.OPEN,
            toStatus: entities_1.RequestStatus.ASSIGNED,
            actorId: 6,
            note: 'Assigned to Usman Tariq',
        });
        const resolvedRequest = await tx.createRequest({
            requesterId: bilal.id,
            title: 'Broken chair in reading room',
            description: 'The backrest of chair 14 is loose and wobbles when someone sits on it.',
            categoryId: furniture.id,
            building: 'Central Library',
            room: 'Reading Room',
            priority: entities_1.Priority.LOW,
            status: entities_1.RequestStatus.OPEN,
        });
        await tx.addHistory({
            requestId: resolvedRequest.id,
            fromStatus: null,
            toStatus: entities_1.RequestStatus.OPEN,
            actorId: bilal.id,
            note: 'Request created',
        });
        await tx.updateRequest(resolvedRequest.id, {
            status: entities_1.RequestStatus.ASSIGNED,
            assignedTechnicianId: sana.id,
            updatedAt: new Date().toISOString(),
        });
        await tx.addHistory({
            requestId: resolvedRequest.id,
            fromStatus: entities_1.RequestStatus.OPEN,
            toStatus: entities_1.RequestStatus.ASSIGNED,
            actorId: 6,
            note: 'Assigned to Sana Iqbal',
        });
        await tx.updateRequest(resolvedRequest.id, {
            status: entities_1.RequestStatus.IN_PROGRESS,
            updatedAt: new Date().toISOString(),
        });
        await tx.addHistory({
            requestId: resolvedRequest.id,
            fromStatus: entities_1.RequestStatus.ASSIGNED,
            toStatus: entities_1.RequestStatus.IN_PROGRESS,
            actorId: sana.id,
            note: null,
        });
        const resolvedNote = 'Replaced the loose screws and reinforced the backrest mounting plate.';
        await tx.updateRequest(resolvedRequest.id, {
            status: entities_1.RequestStatus.RESOLVED,
            resolutionNote: resolvedNote,
            updatedAt: new Date().toISOString(),
        });
        await tx.addHistory({
            requestId: resolvedRequest.id,
            fromStatus: entities_1.RequestStatus.IN_PROGRESS,
            toStatus: entities_1.RequestStatus.RESOLVED,
            actorId: sana.id,
            note: resolvedNote,
        });
        const bilalOpen = await tx.createRequest({
            requesterId: bilal.id,
            title: 'No internet in hostel study room',
            description: 'Wi-Fi connects but no websites load in the hostel study room since morning.',
            categoryId: itSupport.id,
            building: 'Hostel B',
            room: 'Study Room',
            priority: entities_1.Priority.MEDIUM,
            status: entities_1.RequestStatus.OPEN,
        });
        await tx.addHistory({
            requestId: bilalOpen.id,
            fromStatus: null,
            toStatus: entities_1.RequestStatus.OPEN,
            actorId: bilal.id,
            note: 'Request created',
        });
    });
}
//# sourceMappingURL=seed-data.js.map