import { Check, XCircle } from 'lucide-react';
import type { RequestStatus } from '../types/fixflow';
import { formatStatusLabel } from '../utils/format';

const PIPELINE: RequestStatus[] = [
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
];

export function LifecycleStepper({ status }: { status: RequestStatus }) {
  if (status === 'CANCELLED') {
    return (
      <div
        className="card flex-row"
        style={{
          borderColor: 'var(--status-cancelled-border)',
          background: 'var(--status-cancelled-bg)',
          color: 'var(--status-cancelled-text)',
          padding: '14px 18px',
        }}
      >
        <XCircle size={18} />
        <div>
          <div style={{ fontWeight: 700, fontSize: 13 }}>Request Cancelled</div>
          <div style={{ fontSize: 12, opacity: 0.9 }}>
            This ticket was cancelled by the requester before dispatch.
          </div>
        </div>
      </div>
    );
  }

  const currentIdx = PIPELINE.indexOf(status);

  return (
    <div className="card" style={{ padding: '16px 20px' }}>
      <div className="stepper">
        {PIPELINE.map((step, idx) => {
          const isDone = idx < currentIdx || status === 'CLOSED';
          const isCurrent = idx === currentIdx && status !== 'CLOSED';
          return (
            <div
              key={step}
              className={`step-node ${isDone ? 'done' : ''} ${
                isCurrent ? 'current' : ''
              }`}
            >
              <div className="step-circle">
                {isDone ? <Check size={15} /> : idx + 1}
              </div>
              <span className="step-label">{formatStatusLabel(step)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
