import { NavLink } from "react-router-dom";
import type { ResourceMeta } from "../types";

type Props = {
  resources: ResourceMeta[];
  onNavigate?: () => void;
  collapsed?: boolean;
};

export function SidebarNav({ resources, onNavigate, collapsed }: Props) {
  return (
    <nav className="flex flex-col gap-0.5">
      {resources.map((r) => (
        <NavLink
          key={r.name}
          to={`/r/${r.name}`}
          onClick={onNavigate}
          title={collapsed ? r.label : undefined}
          className={({ isActive }) =>
            [
              "rounded-lg text-sm border transition-colors min-h-[var(--touch-min)] md:min-h-0",
              collapsed
                ? "flex items-center justify-center px-2 py-2"
                : "flex flex-col justify-center px-3 py-2",
              isActive
                ? "admin-nav-active"
                : "border-transparent text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface2)]",
            ].join(" ")
          }
        >
          {collapsed ? (
            <span className="text-xs font-bold uppercase">{r.label.slice(0, 2)}</span>
          ) : (
            <>
              <span className="font-medium">{r.label}</span>
              <span className="block text-xs text-[var(--color-muted)] mt-0.5">{r.name}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
