import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useLocale } from "../../context/LocaleContext";

const PHONE_MQ = "(max-width: 719px)";
const SWIPE_PX = 80;
const SWIPE_VELOCITY = 0.45;

type NotificationPreviewDialogProps = {
  open: boolean;
  title: string;
  petLabel: string;
  whenLabel: string;
  msk: string;
  body?: string;
  unread?: boolean;
  onRead?: () => void;
  onClose: () => void;
};

export function NotificationPreviewDialog({
  open,
  title,
  petLabel,
  whenLabel,
  msk,
  body,
  unread,
  onRead,
  onClose,
}: NotificationPreviewDialogProps) {
  const { tr } = useLocale();
  const panelRef = useRef<HTMLDivElement>(null);
  const startY = useRef(0);
  const startT = useRef(0);
  const dragging = useRef(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  useEffect(() => {
    if (open) return;
    setDragY(0);
    setIsDragging(false);
    dragging.current = false;
  }, [open]);

  if (!open) return null;

  const canSwipe = () => window.matchMedia(PHONE_MQ).matches;

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!canSwipe()) return;
    const target = e.target as HTMLElement;
    if (target.closest("button")) return;
    const panel = panelRef.current;
    const bodyEl = panel?.querySelector(".confirm-dialog__body");
    const fromHandle = Boolean(target.closest(".reminder-preview__handle-hit"));
    if (!fromHandle && bodyEl instanceof HTMLElement && bodyEl.scrollTop > 0) return;

    dragging.current = true;
    startY.current = e.clientY;
    startT.current = performance.now();
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    setDragY(Math.max(0, e.clientY - startY.current));
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    setIsDragging(false);
    const dy = Math.max(0, e.clientY - startY.current);
    const dt = Math.max(1, performance.now() - startT.current);
    if (dy >= SWIPE_PX || dy / dt >= SWIPE_VELOCITY) {
      onClose();
      return;
    }
    setDragY(0);
  };

  return (
    <div
      className="confirm-dialog reminder-preview"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-preview-title"
    >
      <button type="button" className="confirm-dialog__backdrop" aria-label={tr("cancel")} onClick={onClose} />
      <div
        ref={panelRef}
        className={`confirm-dialog__panel card reminder-preview__panel${
          isDragging ? " reminder-preview__panel--dragging" : ""
        }`}
        style={dragY ? { transform: `translateY(${dragY}px)` } : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="reminder-preview__handle-hit">
          <div className="reminder-preview__handle" aria-hidden="true" />
        </div>
        <div className="confirm-dialog__header">
          <h3 id="reminder-preview-title">{title}</h3>
        </div>
        <div className="confirm-dialog__body">
          <p className="muted">{petLabel}</p>
          <p className="muted">
            <span className="reminder-when">
              {whenLabel}
              <span className="reminder-tz">{msk}</span>
            </span>
          </p>
          {body ? <p className="reminder-preview__body">{body}</p> : null}
        </div>
        {unread && onRead ? (
          <div className="confirm-dialog__actions">
            <button type="button" className="btn btn-primary" onClick={onRead}>
              {tr("reminder_read")}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
