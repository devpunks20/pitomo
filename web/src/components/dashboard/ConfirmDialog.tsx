type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  danger,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="confirm-dialog confirm-dialog--compact"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
    >
      <button type="button" className="confirm-dialog__backdrop" aria-label={cancelLabel} onClick={onCancel} />
      <div className="confirm-dialog__panel card">
        <div className="confirm-dialog__header">
          <h3 id="confirm-title">{title}</h3>
        </div>
        <div className="confirm-dialog__body">
          <p className="muted">{message}</p>
        </div>
        <div className="confirm-dialog__actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
