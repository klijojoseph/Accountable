import type { ReactNode } from "react";
import type { Impact } from "../api";

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div
      className="scrim"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

const LABELS: Record<string, [string, string]> = {
  contacts: ["contact", "contacts"],
  deals: ["deal", "deals"],
  activities: ["activity", "activities"],
};

function countText(count: number, record: string): string {
  const [singular, plural] = LABELS[record] ?? [record, record];
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Plain sentences describing what a delete will do to linked records. */
export function impactLines(impact: Impact): string[] {
  return [
    ...impact.unlinks
      .filter((u) => u.count > 0)
      .map((u) => `${countText(u.count, u.record)} will stay, but lose the link to this record.`),
    ...impact.removes.filter((r) => r.count > 0).map((r) => `${countText(r.count, r.record)} will be deleted.`),
  ];
}

interface ConfirmDialogProps {
  title: string;
  message: string;
  impact?: Impact;
  confirmLabel: string;
  busy: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  message,
  impact,
  confirmLabel,
  busy,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const lines = impact ? impactLines(impact) : [];
  return (
    <Modal title={title} onClose={onCancel}>
      <p>{message}</p>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
      {error ? <p className="field error">{error}</p> : null}
      <div className="actions">
        <button type="button" className="button quiet" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="button danger" onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
