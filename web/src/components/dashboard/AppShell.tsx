import { useEffect, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { displayName, getStoredUser } from "../../auth";
import { useLocale } from "../../context/LocaleContext";
import { useKeyboardInset } from "../../hooks/useKeyboardInset";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { PHONE_MEDIA } from "../../ui/breakpoints";
import { InstallPrompt } from "../../pwa/InstallPrompt";
import { PitomoLogo } from "../Logo";

type AppShellProps = {
  children: ReactNode;
};

type NavItem = {
  id: string;
  label: string;
  icon: string;
  to: string;
  end?: boolean;
};

export function AppShell({ children }: AppShellProps) {
  const { tr } = useLocale();
  const user = getStoredUser();
  const isPhone = useMediaQuery(PHONE_MEDIA);
  useKeyboardInset();

  useEffect(() => {
    document.documentElement.classList.add("pitomo-app");
    return () => document.documentElement.classList.remove("pitomo-app");
  }, []);

  const navItems: NavItem[] = [
    { id: "home", label: tr("nav_home"), icon: "🏠", to: "/app", end: true },
    { id: "pets", label: tr("nav_pets"), icon: "🐾", to: "/app/pets" },
    { id: "reminders", label: tr("nav_reminders"), icon: "🔔", to: "/app/reminders", end: true },
    { id: "settings", label: tr("nav_settings"), icon: "⚙️", to: "/app/settings", end: true },
  ];

  const initial = displayName(user).charAt(0).toUpperCase();

  return (
    <div className={isPhone ? "app-shell app-shell--phone" : "app-shell"}>
      {isPhone ? (
        <header className="app-topbar">
          <NavLink to="/app" end className="app-topbar__brand" aria-label={tr("nav_home")}>
            <PitomoLogo size={28} />
          </NavLink>
          <NavLink
            to="/app/profile"
            className={({ isActive }) =>
              `app-topbar__profile ${isActive ? "app-topbar__profile--active" : ""}`
            }
            title={tr("nav_profile")}
            aria-label={tr("nav_profile")}
          >
            <span className="app-sidebar__avatar app-topbar__avatar" aria-hidden="true">
              {user?.photo_url ? <img src={user.photo_url} alt="" /> : <span>{initial}</span>}
            </span>
          </NavLink>
        </header>
      ) : (
        <aside className="app-sidebar">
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
          >
            <div className="app-sidebar__avatar" aria-hidden="true">
              {user?.photo_url ? <img src={user.photo_url} alt="" /> : <span>{initial}</span>}
            </div>
            <div className="app-sidebar__user-info">
              <strong>{displayName(user)}</strong>
              <span className="muted">{tr("nav_profile")}</span>
            </div>
          </NavLink>
        </aside>
      )}

      <div className="app-main">
        <main className="app-content">{children}</main>
      </div>

      <InstallPrompt />

      {isPhone ? (
        <nav className="app-tabbar" aria-label={tr("cabinet")}>
          {navItems.map((item) => (
            <NavLink
              key={item.id}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `app-tabbar__link ${isActive ? "app-tabbar__link--active" : ""}`
              }
            >
              <span className="app-tabbar__icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="app-tabbar__label">{item.label}</span>
            </NavLink>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
