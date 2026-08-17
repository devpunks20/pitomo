import { Link } from "react-router-dom";
import { ChevronRight, Home } from "lucide-react";

type Crumb = { label: string; to?: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-1 text-sm text-[var(--color-muted)] mb-3 flex-wrap"
    >
      <ol className="flex items-center gap-1 flex-wrap list-none m-0 p-0">
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          const isHome = i === 0 && (item.to === "/" || item.to === "");
          return (
            <li key={`${item.label}-${i}`} className="flex items-center gap-1 min-w-0">
              {i > 0 && <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden />}
              {isLast || !item.to ? (
                <span
                  className={`truncate max-w-[12rem] sm:max-w-xs ${isLast ? "text-[var(--color-fg)] font-medium" : ""}`}
                  aria-current={isLast ? "page" : undefined}
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  to={item.to}
                  className="inline-flex items-center gap-1 hover:text-[var(--brand-ink)] transition-colors truncate max-w-[10rem] sm:max-w-[14rem]"
                >
                  {isHome && <Home className="w-3.5 h-3.5 shrink-0" aria-hidden />}
                  <span className="truncate">{item.label}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
