export enum RequestStatus {
  OPEN = 'OPEN',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
  CANCELLED = 'CANCELLED',
}

export const ACTIVE_REQUEST_STATUSES: ReadonlySet<RequestStatus> = new Set([
  RequestStatus.OPEN,
  RequestStatus.ASSIGNED,
  RequestStatus.IN_PROGRESS,
  RequestStatus.RESOLVED,
]);

export const TECHNICIAN_WORKLOAD_STATUSES: ReadonlySet<RequestStatus> = new Set([
  RequestStatus.ASSIGNED,
  RequestStatus.IN_PROGRESS,
]);
