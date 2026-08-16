import { useLocale } from "../../context/LocaleContext";

export function RemindersPage() {
  const { tr } = useLocale();

  return (
    <div>
      <header className="page-header">
        <h1>{tr("nav_reminders")}</h1>
      </header>
      <article className="card dashboard-card">
        <p className="muted" style={{ margin: 0 }}>
          {tr("reminders_soon")}
        </p>
      </article>
    </div>
  );
}
