import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { displayName, getStoredUser } from "../../auth";
import { useLocale } from "../../context/LocaleContext";
import { PitomoLogo } from "../Logo";

type AppShellProps = {
  children: React.ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  const { tr } = useLocale();
  const user = getStoredUser();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { id: "home", label: tr("nav_home"), icon: "🏠", to: "/app", end: true },
    { id: "pets", label: tr("nav_pets"), icon: "🐾", to: "/app/pets" },
    { id: "reminders", label: tr("nav_reminders"), icon: "🔔", to: "/app/reminders", end: true },
    { id: "settings", label: tr("nav_settings"), icon: "⚙️", to: "/app/settings", end: true },
  ];

  return (
    <div className="app-shell">
      <button
        type="button"
        className="app-shell__menu-toggle btn btn-icon"
        aria-label={tr("nav_home")}
        onClick={() => setSidebarOpen((v) => !v)}
      >
        ☰
      </button>

      {sidebarOpen ? (
        <button
          type="button"
          className="app-shell__backdrop"
          aria-label={tr("cancel")}
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <aside className={`app-sidebar ${sidebarOpen ? "app-sidebar--open" : ""}`}>
        <div className="app-sidebar__brand">
          <PitomoLogo size={34} />
        </div>

        <nav className="app-sidebar__nav" aria-label={tr("cabinet")}>
          {navItems.map((item) => (
            <NavLink
              key={item.id}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `app-sidebar__link ${isActive ? "app-sidebar__link--active" : ""}`
              }
              title={item.label}
              onClick={() => setSidebarOpen(false)}
            >
              <span aria-hidden="true">{item.icon}</span>
              <span className="app-sidebar__link-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <NavLink
          to="/app/profile"
          className={({ isActive }) =>
            `app-sidebar__user card ${isActive ? "app-sidebar__user--active" : ""}`
          }
          onClick={() => setSidebarOpen(false)}
        >
          <div className="app-sidebar__avatar" aria-hidden="true">
            {user?.photo_url ? (
              <img src={user.photo_url} alt="" />
            ) : (
              <span>{displayName(user).charAt(0).toUpperCase()}</span>
            )}
          </div>
          <div className="app-sidebar__user-info">
            <strong>{displayName(user)}</strong>
            <span className="muted">{tr("nav_profile")}</span>
          </div>
        </NavLink>
      </aside>

      <div className="app-main">
        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}
