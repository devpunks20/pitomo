import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { displayName, getStoredUser, logout } from "../../auth";
import { PitomoLogo } from "../Logo";
type AppShellProps = {
  children: React.ReactNode;
};

const navItems = [
  { id: "home", label: "Главная", icon: "🏠", to: "/app" },
  { id: "pets", label: "Питомцы", icon: "🐾", to: "/app" },
  { id: "reminders", label: "Напоминания", icon: "🔔", to: "/app" },
  { id: "settings", label: "Настройки", icon: "⚙️", to: "/app" },
];

export function AppShell({ children }: AppShellProps) {
  const navigate = useNavigate();
  const user = getStoredUser();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const onLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <div className="app-shell">
      <button
        type="button"
        className="app-shell__menu-toggle btn btn-icon"
        aria-label="Меню"
        onClick={() => setSidebarOpen((v) => !v)}
      >
        ☰
      </button>

      {sidebarOpen ? (
        <button
          type="button"
          className="app-shell__backdrop"
          aria-label="Закрыть меню"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <aside className={`app-sidebar ${sidebarOpen ? "app-sidebar--open" : ""}`}>
        <div className="app-sidebar__brand">
          <PitomoLogo size={34} />
        </div>

        <nav className="app-sidebar__nav" aria-label="Навигация кабинета">
          {navItems.map((item) => (
            <NavLink
              key={item.id}
              to={item.to}
              end={item.id === "home"}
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

        <div className="app-sidebar__user card">
          <div className="app-sidebar__avatar" aria-hidden="true">
            {user?.photo_url ? (
              <img src={user.photo_url} alt="" />
            ) : (
              <span>{displayName(user).charAt(0).toUpperCase()}</span>
            )}
          </div>
          <div className="app-sidebar__user-info">
            <strong>{displayName(user)}</strong>
            <span className="muted">Профиль — скоро</span>
          </div>
        </div>

      </aside>

      <div className="app-main">
        <header className="app-header">
          <div>
            <p className="section-label" style={{ marginBottom: "0.35rem" }}>
              Личный кабинет
            </p>
            <h1 className="app-header__title">Привет, {displayName(user)}!</h1>
          </div>
          <div className="app-header__actions">
            <span className="app-header__user">{displayName(user)}</span>
            <button type="button" className="btn btn-secondary" onClick={onLogout}>
              Выйти
            </button>
            <button type="button" className="btn btn-primary" disabled title="Скоро">
              Добавить питомца
            </button>
          </div>
        </header>

        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}
