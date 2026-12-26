import { Check } from 'lucide-react';
import { WorkflowStatus } from '../../types';
import { STATUS_CONFIG, WORKFLOW_STEPS } from '../../utils/format';

export function WorkflowTimeline({ status }: { status: WorkflowStatus }) {
  const isTerminalError = ['rejected', 'cancelled', 'expired'].includes(status);
  const activeIdx = WORKFLOW_STEPS.indexOf(status);

  if (isTerminalError) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-xs font-medium text-stone-700">
        <span>Workflow ended with status:</span>
        <strong className={STATUS_CONFIG[status]?.text}>{STATUS_CONFIG[status]?.label || status}</strong>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1 overflow-x-auto pb-1">
      {WORKFLOW_STEPS.map((step, idx) => {
        const done = activeIdx > idx || status === 'delivered';
        const current = activeIdx === idx && status !== 'delivered';
        return (
          <div key={step} className="flex items-center gap-1 shrink-0">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                done
                  ? 'bg-forest-900 text-white'
                  : current
                    ? 'bg-lime-200 text-forest-950 ring-1 ring-lime-500'
                    : 'bg-cream-100 text-stone-400'
              }`}
            >
              {done && <Check className="w-3 h-3 text-lime-300" />}
              <span>{STATUS_CONFIG[step].label}</span>
            </div>
            {idx < WORKFLOW_STEPS.length - 1 && (
              <div className={`h-0.5 w-3 rounded ${done ? 'bg-forest-800' : 'bg-cream-200'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
