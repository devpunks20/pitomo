import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  Clock,
  Database,
  Hash,
  LayoutDashboard,
  Search,
  Sparkles,
} from "lucide-react";
import type { ResourceMeta } from "../types";
import { useI18n } from "../i18n";
import {
  loadRecentDestinations,
  pushRecentDestination,
  type RecentDestination,
} from "../lib/commandRecent";

export type CommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resources: ResourceMeta[];
};

type CommandItem = {
  id: string;
  to: string;
  label: string;
  hint?: string;
  group: "nav" | "resource" | "jump" | "recent";
  keywords?: string;
};

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const NUMERIC_ID_RE = /^\d{1,18}$/;

function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute("disabled") && el.getAttribute("aria-hidden") !== "true",
  );
}

function normalizeQuery(q: string): string {
  return q.trim().toLowerCase();
}

function matchesQuery(item: CommandItem, q: string): boolean {
  if (!q) return true;
  const hay = `${item.label} ${item.hint ?? ""} ${item.keywords ?? ""} ${item.to}`.toLowerCase();
  return hay.includes(q);
}

function GroupIcon({ group }: { group: CommandItem["group"] }) {
  const cls = "w-4 h-4 shrink-0 text-[var(--color-muted)]";
  switch (group) {
    case "nav":
      return <LayoutDashboard className={cls} aria-hidden />;
    case "resource":
      return <Database className={cls} aria-hidden />;
    case "jump":
      return <Hash className={cls} aria-hidden />;
    case "recent":
      return <Clock className={cls} aria-hidden />;
  }
}

function NavGlyph({ to }: { to: string }) {
  const cls = "w-4 h-4 shrink-0 text-[var(--color-muted)]";
  if (to === "/analytics") return <BarChart3 className={cls} aria-hidden />;
  if (to === "/settings/ai") return <Sparkles className={cls} aria-hidden />;
  if (to === "/") return <LayoutDashboard className={cls} aria-hidden />;
  return <Database className={cls} aria-hidden />;
}

export function CommandPalette({ open, onOpenChange, resources }: CommandPaletteProps) {
  const { t } = useI18n();
  const nav = useNavigate();
  const titleId = useId();
  const listId = useId();
  const inputId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [recent, setRecent] = useState<RecentDestination[]>([]);

  const close = useCallback(() => onOpenChange(false), [onOpenChange]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    setRecent(loadRecentDestinations());
    previouslyFocused.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tFocus = window.setTimeout(() => inputRef.current?.focus(), 0);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const list = focusableIn(panelRef.current);
      if (list.length === 0) {
        e.preventDefault();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !panelRef.current.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !panelRef.current.contains(document.activeElement)
      ) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(tFocus);
      window.removeEventListener("keydown", onKey, true);
      const restore = previouslyFocused.current;
      previouslyFocused.current = null;
      if (restore && typeof restore.focus === "function" && document.contains(restore)) {
        restore.focus();
      }
    };
  }, [open, close]);

  const baseItems = useMemo((): CommandItem[] => {
    const navItems: CommandItem[] = [
      {
        id: "nav-dashboard",
        to: "/",
        label: t("nav.dashboard"),
        hint: "/",
        group: "nav",
        keywords: "dashboard home дашборд",
      },
      {
        id: "nav-analytics",
        to: "/analytics",
        label: t("nav.analytics"),
        hint: "/analytics",
        group: "nav",
        keywords: "analytics метрики",
      },
      {
        id: "nav-ai-settings",
        to: "/settings/ai",
        label: t("nav.ai_settings"),
        hint: "/settings/ai",
        group: "nav",
        keywords: "ai ocr ии настройки openai ollama paddleocr",
      },
    ];

    const resourceItems: CommandItem[] = resources.map((r) => ({
      id: `res-${r.name}`,
      to: `/r/${r.name}`,
      label: r.label,
      hint: r.name,
      group: "resource" as const,
      keywords: r.name,
    }));

    return [...navItems, ...resourceItems];
  }, [resources, t]);

  const items = useMemo((): CommandItem[] => {
    const q = normalizeQuery(query);
    const trimmed = query.trim();

    const jump: CommandItem[] = [];
    if (UUID_RE.test(trimmed)) {
      jump.push({
        id: `jump-scan-${trimmed}`,
        to: `/r/passport_scans/${trimmed}`,
        label: t("cmd.jump_scan", { id: trimmed.slice(0, 8) }),
        hint: "passport_scans",
        group: "jump",
      });
    } else if (NUMERIC_ID_RE.test(trimmed)) {
      jump.push(
        {
          id: `jump-user-${trimmed}`,
          to: `/r/users/${trimmed}`,
          label: t("cmd.jump_user", { id: trimmed }),
          hint: "users",
          group: "jump",
        },
        {
          id: `jump-pet-${trimmed}`,
          to: `/r/pets/${trimmed}`,
          label: t("cmd.jump_pet", { id: trimmed }),
          hint: "pets",
          group: "jump",
        },
      );
    }

    const filtered = baseItems.filter((item) => matchesQuery(item, q));

    if (!q) {
      const recentItems: CommandItem[] = recent.map((r) => ({
        id: `recent-${r.to}`,
        to: r.to,
        label: r.label,
        hint: r.hint ?? r.to,
        group: "recent" as const,
      }));
      // Prefer recent first when idle, then static destinations (dedupe by path).
      const seen = new Set(recentItems.map((r) => r.to));
      return [...recentItems, ...filtered.filter((i) => !seen.has(i.to))];
    }

    return [...jump, ...filtered];
  }, [baseItems, query, recent, t]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (activeIndex >= items.length) {
      setActiveIndex(items.length > 0 ? items.length - 1 : 0);
    }
  }, [items.length, activeIndex]);

  useEffect(() => {
    if (!open) return;
    const el = document.getElementById(
      items[activeIndex] ? `${listId}-opt-${items[activeIndex].id}` : "",
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, items, listId, open]);

  const go = useCallback(
    (item: CommandItem) => {
      pushRecentDestination({ to: item.to, label: item.label, hint: item.hint });
      close();
      nav(item.to);
    },
    [close, nav],
  );

  const onInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (items.length === 0) return;
      setActiveIndex((i) => (i + 1) % items.length);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (items.length === 0) return;
      setActiveIndex((i) => (i - 1 + items.length) % items.length);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const item = items[activeIndex];
      if (item) go(item);
    }
  };

  if (!open || typeof document === "undefined") return null;

  const activeId = items[activeIndex] ? `${listId}-opt-${items[activeIndex].id}` : undefined;

  const groupLabel = (g: CommandItem["group"]) => {
    switch (g) {
      case "nav":
        return t("cmd.group_nav");
      case "resource":
        return t("cmd.group_resources");
      case "jump":
        return t("cmd.group_jump");
      case "recent":
        return t("cmd.group_recent");
    }
  };

  let lastGroup: CommandItem["group"] | null = null;

  return createPortal(
    <div className="cmd-palette-root" role="presentation">
      <button
        type="button"
        className="cmd-palette-backdrop"
        aria-label={t("cmd.close")}
        onClick={close}
      />
      <div
        ref={panelRef}
        className="cmd-palette-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h2 id={titleId} className="sr-only">
          {t("cmd.title")}
        </h2>
        <div className="cmd-palette-search">
          <Search className="w-4 h-4 shrink-0 text-[var(--color-muted)]" aria-hidden />
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            className="cmd-palette-input"
            placeholder={t("cmd.placeholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeId}
          />
          <kbd className="cmd-palette-kbd" aria-hidden>
            esc
          </kbd>
        </div>

        <ul
          id={listId}
          className="cmd-palette-list"
          role="listbox"
          aria-label={t("cmd.results")}
        >
          {items.length === 0 ? (
            <li className="cmd-palette-empty" role="presentation">
              {t("cmd.empty")}
            </li>
          ) : (
            items.map((item, index) => {
              const showGroup = item.group !== lastGroup;
              lastGroup = item.group;
              const selected = index === activeIndex;
              return (
                <li key={item.id} role="presentation">
                  {showGroup ? (
                    <div className="cmd-palette-group" aria-hidden>
                      {groupLabel(item.group)}
                    </div>
                  ) : null}
                  <button
                    type="button"
                    id={`${listId}-opt-${item.id}`}
                    role="option"
                    aria-selected={selected}
                    className={`cmd-palette-item${selected ? " cmd-palette-item--active" : ""}`}
                    onClick={() => go(item)}
                    onMouseEnter={() => setActiveIndex(index)}
                  >
                    <span className="cmd-palette-item-icon">
                      {item.group === "nav" ? (
                        <NavGlyph to={item.to} />
                      ) : (
                        <GroupIcon group={item.group} />
                      )}
                    </span>
                    <span className="cmd-palette-item-text">
                      <span className="cmd-palette-item-label">{item.label}</span>
                      {item.hint ? (
                        <span className="cmd-palette-item-hint">{item.hint}</span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="cmd-palette-footer" aria-hidden>
          <span>
            <kbd className="cmd-palette-kbd">↑</kbd>
            <kbd className="cmd-palette-kbd">↓</kbd> {t("cmd.hint_nav")}
          </span>
          <span>
            <kbd className="cmd-palette-kbd">↵</kbd> {t("cmd.hint_open")}
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Global ⌘K / Ctrl+K listener; call from AppShell. */
export function useCommandPaletteHotkey(onToggle: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key.toLowerCase() !== "k") return;
      // Ignore when composing (IME).
      if (e.isComposing) return;
      e.preventDefault();
      onToggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onToggle]);
}
