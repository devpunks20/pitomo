import type { ReactNode } from "react";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state surface">
      <p className="font-display font-semibold text-[var(--color-fg)] mb-1">{title}</p>
      {description && <p className="text-sm mb-3">{description}</p>}
      {action}
    </div>
  );
}
