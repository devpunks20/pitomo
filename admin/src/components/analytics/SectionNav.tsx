import { useEffect, useRef, useState } from "react";

interface NavItem {
  id: string;
  label: string;
}

export function SectionNav({ items }: { items: NavItem[] }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    observerRef.current = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        }
      },
      { rootMargin: "-80px 0px -60% 0px", threshold: 0.1 },
    );

    for (const item of items) {
      const el = document.getElementById(item.id);
      if (el) observerRef.current.observe(el);
    }

    return () => observerRef.current?.disconnect();
  }, [items]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <nav
      aria-label="Sections"
      className="sticky top-0 z-20 -mx-4 px-4 py-2 bg-[var(--color-bg)]/80 backdrop-blur supports-[backdrop-filter]:bg-[var(--color-bg)]/60 border-b border-[var(--color-border)]"
    >
      <ul className="flex gap-2 text-sm overflow-x-auto -mx-1 px-1">
        {items.map((it) => (
          <li key={it.id} className="shrink-0">
            <button
              type="button"
              onClick={() => scrollTo(it.id)}
              className={`inline-block px-2.5 py-1.5 rounded-md border transition whitespace-nowrap min-h-[36px] ${
                activeId === it.id
                  ? "border-[var(--color-accent)] text-[var(--brand-ink)] bg-[var(--brand-soft)]"
                  : "border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface2)]"
              }`}
            >
              {it.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
