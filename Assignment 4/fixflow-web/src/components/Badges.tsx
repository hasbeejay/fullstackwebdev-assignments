import type { Priority, RequestStatus } from '../types/fixflow';
import { formatStatusLabel } from '../utils/format';

export function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`badge badge-${status.toLowerCase()}`}>
      {formatStatusLabel(status)}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={`badge priority-${priority.toLowerCase()}`}>{priority}</span>
  );
}
