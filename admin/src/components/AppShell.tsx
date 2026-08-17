import { useMutation, useQuery, useQueryClient, useIsFetching } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  BarChart3,
  Sparkles,
  Database,
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  Search,
  Sun,
  Moon,
} from "lucide-react";
import * as api from "../api";
import { SidebarNav } from "./SidebarNav";
import { BrandWordmark } from "./BrandWordmark";
import { CommandPalette, useCommandPaletteHotkey } from "./CommandPalette";
import { useTheme } from "../theme";
import { useI18n, type Locale } from "../i18n";

const iconClass = "w-4 h-4 shrink-0";
const SIDEBAR_KEY = "pitomo-admin-sidebar-collapsed";

function navLinkClass({ isActive }: { isActive: boolean }, collapsed?: boolean) {
  return [
    "flex items-center rounded-lg text-sm border transition-colors mb-1 min-h-[var(--touch-min)] md:min-h-0",
    collapsed ? "justify-center px-2 py-2" : "gap-2 px-3 py-2",
    isActive
      ? "admin-nav-active"
      : "border-transparent text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface2)]",
  ].join(" ");
}

function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === "1";
    } catch {
      return false;
    }
  });
  const toggle = () => {
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  };
  return { collapsed, toggle };
}

function GlobalLoadingBar() {
  const isFetching = useIsFetching();
  if (!isFetching) return null;
  return (
    <div className="fixed top-0 left-0 right-0 h-0.5 z-50 overflow-hidden">
      <div className="h-full bg-[var(--color-accent)] animate-loading-bar" />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { t, locale, setLocale } = useI18n();
  const { resolved, toggle: toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const { collapsed, toggle: toggleCollapsed } = useSidebarCollapsed();

  const metaQ = useQuery({ queryKey: ["meta"], queryFn: () => api.getMeta() });

  const toggleCmd = useCallback(() => setCmdOpen((o) => !o), []);
  useCommandPaletteHotkey(toggleCmd);

  const lo = useMutation({
    mutationFn: () => api.logout(),
    onSuccess: () => {
      qc.clear();
      nav("/login");
    },
  });

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const resources = metaQ.data?.resources ?? [];
  const closeMobile = () => setMobileOpen(false);

  const NAV_ITEMS: {
    to?: string;
    href?: string;
    label: string;
    Icon: typeof LayoutDashboard;
    end?: boolean;
    external?: boolean;
  }[] = [
    { to: "/", label: t("nav.dashboard"), Icon: LayoutDashboard, end: true },
    { to: "/analytics", label: t("nav.analytics"), Icon: BarChart3 },
    { to: "/settings/ai", label: t("nav.ai_settings"), Icon: Sparkles },
  ];

  const langToggle = (
    <button
      type="button"
      className="text-xs px-2 py-1 rounded-lg border border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-fg)]"
      onClick={() => setLocale((locale === "ru" ? "en" : "ru") as Locale)}
      aria-label="Language"
    >
      {locale === "ru" ? t("lang.en") : t("lang.ru")}
    </button>
  );

  const themeBtn = (
    <button
      type="button"
      onClick={toggleTheme}
      className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface2)] min-h-[var(--touch-min)] min-w-[var(--touch-min)] md:min-h-0 md:min-w-0 flex items-center justify-center"
      aria-label={resolved === "dark" ? t("auth.theme_light") : t("auth.theme_dark")}
    >
      {resolved === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );

  const cmdBtn = (
    <button
      type="button"
      onClick={() => setCmdOpen(true)}
      className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface2)] min-h-[var(--touch-min)] md:min-h-0 text-xs"
      aria-label={t("cmd.open")}
      aria-keyshortcuts="Control+K Meta+K"
    >
      <Search className="w-4 h-4 shrink-0" aria-hidden />
      <span className="hidden sm:inline">{t("cmd.open_short")}</span>
      <kbd className="cmd-palette-kbd hidden md:inline-flex" aria-hidden>
        ⌘K
      </kbd>
    </button>
  );

  const logoutBtn = (
    <button
      type="button"
      className="text-sm px-3 py-1.5 rounded-lg border border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-fg)] shrink-0 w-full md:w-auto min-h-[var(--touch-min)] md:min-h-0"
      onClick={() => lo.mutate()}
    >
      {t("auth.logout")}
    </button>
  );

  const brand = (
    <NavLink to="/" className="min-w-0" onClick={closeMobile}>
      <BrandWordmark size={28} className="!gap-2" />
    </NavLink>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg)]">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <header className="md:hidden flex items-center gap-3 p-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] shrink-0">
        <button
          type="button"
          aria-label="Open menu"
          className="p-2 rounded-lg border border-[var(--color-border)] text-[var(--color-fg)] min-h-[var(--touch-min)] min-w-[var(--touch-min)]"
          onClick={() => setMobileOpen(true)}
        >
          <span className="block w-5 space-y-1" aria-hidden>
            <span className="block h-0.5 bg-current rounded" />
            <span className="block h-0.5 bg-current rounded" />
            <span className="block h-0.5 bg-current rounded" />
          </span>
        </button>
        <div className="flex-1 min-w-0">{brand}</div>
        {cmdBtn}
        {themeBtn}
      </header>

      {mobileOpen ? (
        <>
          <button
            type="button"
            aria-label="Close menu"
            className="md:hidden fixed inset-0 bg-black/50 z-40"
            onClick={closeMobile}
          />
          <div className="md:hidden fixed left-0 top-0 h-full w-[min(280px,85vw)] z-50 bg-[var(--color-surface)] border-r border-[var(--color-border)] shadow-xl flex flex-col">
            <div className="p-4 border-b border-[var(--color-border)] flex items-center justify-between gap-2">
              {brand}
              <button
                type="button"
                className="text-sm px-2 py-1 rounded-lg border border-[var(--color-border)] text-[var(--color-muted)]"
                onClick={closeMobile}
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map(({ to, href, label, Icon, end, external }) =>
                external && href ? (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={navLinkClass({ isActive: false })}
                    onClick={closeMobile}
                  >
                    <Icon className={iconClass} />
                    {label}
                  </a>
                ) : (
                  <NavLink
                    key={to}
                    end={end}
                    to={to!}
                    className={navLinkClass}
                    onClick={closeMobile}
                  >
                    <Icon className={iconClass} />
                    {label}
                  </NavLink>
                ),
              )}
              <div className="pt-2 mt-2 border-t border-[var(--color-border)] flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--color-muted)] px-3 mb-1">
                <Database className={iconClass} />
                {t("nav.records")}
              </div>
              {metaQ.isPending ? (
                <p className="text-sm text-[var(--color-muted)]">{t("common.loading")}</p>
              ) : metaQ.isError ? (
                <p className="text-sm text-[var(--color-danger)]">{(metaQ.error as Error).message}</p>
              ) : (
                <SidebarNav resources={resources} onNavigate={closeMobile} />
              )}
            </div>
            <div className="p-3 border-t border-[var(--color-border)] flex flex-col gap-2">
              <div className="flex gap-2">
                {langToggle}
                {themeBtn}
              </div>
              {logoutBtn}
            </div>
          </div>
        </>
      ) : null}

      <aside
        className={`hidden md:flex flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] shrink-0 transition-[width] duration-200 ${collapsed ? "w-14" : "w-72"}`}
      >
        <div className="p-3 border-b border-[var(--color-border)] flex items-center justify-between gap-1.5">
          {!collapsed && (
            <NavLink to="/" className="min-w-0 shrink group overflow-hidden">
              <BrandWordmark size={24} className="!gap-1.5 [&_.brand-wordmark-text]:text-[1.05rem]" />
            </NavLink>
          )}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface2)]"
              aria-label={t("cmd.open")}
              aria-keyshortcuts="Control+K Meta+K"
              title={t("cmd.open")}
            >
              <Search className="w-4 h-4" />
            </button>
            {!collapsed && themeBtn}
            <button
              type="button"
              onClick={toggleCollapsed}
              className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface2)]"
              aria-label={collapsed ? t("nav.expand") : t("nav.collapse")}
            >
              {collapsed ? <ChevronsRight className="w-4 h-4" /> : <ChevronsLeft className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {NAV_ITEMS.map(({ to, href, label, Icon, end, external }) =>
            external && href ? (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={navLinkClass({ isActive: false }, collapsed)}
                title={collapsed ? label : undefined}
              >
                <Icon className={iconClass} />
                {!collapsed && label}
              </a>
            ) : (
              <NavLink
                key={to}
                end={end}
                to={to!}
                className={(props) => navLinkClass(props, collapsed)}
                title={collapsed ? label : undefined}
              >
                <Icon className={iconClass} />
                {!collapsed && label}
              </NavLink>
            ),
          )}
          {!collapsed && (
            <div className="pt-2 mt-2 border-t border-[var(--color-border)] flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--color-muted)] px-3 mb-1">
              <Database className={iconClass} />
              {t("nav.records")}
            </div>
          )}
          {collapsed && (
            <div className="pt-2 mt-2 border-t border-[var(--color-border)] flex justify-center">
              <Database className="w-4 h-4 text-[var(--color-muted)]" />
            </div>
          )}
          {metaQ.isPending ? (
            !collapsed ? <p className="text-sm text-[var(--color-muted)]">{t("common.loading")}</p> : null
          ) : metaQ.isError ? (
            !collapsed ? (
              <p className="text-sm text-[var(--color-danger)]">{(metaQ.error as Error).message}</p>
            ) : null
          ) : (
            <SidebarNav resources={resources} collapsed={collapsed} />
          )}
        </div>
        <div className="p-2 border-t border-[var(--color-border)] space-y-2">
          {!collapsed && <div className="px-1">{langToggle}</div>}
          {collapsed ? (
            <button
              type="button"
              className="w-full flex justify-center p-2 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface2)]"
              onClick={() => lo.mutate()}
              aria-label={t("auth.logout")}
            >
              <LogOut className="w-4 h-4" />
            </button>
          ) : (
            logoutBtn
          )}
        </div>
      </aside>

      <main id="main" className="flex-1 p-4 md:p-6 overflow-x-hidden min-w-0">
        {children}
      </main>

      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} resources={resources} />
      <GlobalLoadingBar />
    </div>
  );
}
