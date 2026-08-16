const timelineItems = [
  { label: "Комплексная вакцинация", done: true },
  { label: "Обработка от блох", done: true },
  { label: "Прививка от бешенства", done: false },
  { label: "Осмотр у ветеринара", done: false },
];

const quickActions = [
  { icon: "📋", label: "Записи" },
  { icon: "🍽️", label: "Кормление" },
  { icon: "💊", label: "Здоровье" },
  { icon: "📊", label: "Статистика" },
];

export function DashboardCards() {
  return (
    <div className="dashboard-grid">
      <article className="card dashboard-card dashboard-card--photo">
        <div className="dashboard-photo-placeholder" aria-label="Фото питомца">
          <span aria-hidden="true">🐕</span>
          <p className="muted">Фото питомца</p>
        </div>
      </article>

      <article className="card dashboard-card dashboard-card--info">
        <h2 className="dashboard-card__title">Барни</h2>
        <p className="muted dashboard-card__subtitle">Золотистый ретriever · Самец</p>
        <dl className="dashboard-stats">
          <div>
            <dt className="muted">Порода</dt>
            <dd>Золотистый ретriever</dd>
          </div>
          <div>
            <dt className="muted">Вес</dt>
            <dd>28 кг</dd>
          </div>
          <div>
            <dt className="muted">Дата рождения</dt>
            <dd>12.03.2020</dd>
          </div>
          <div>
            <dt className="muted">Статус</dt>
            <dd className="dashboard-status">Здоров ✓</dd>
          </div>
        </dl>
        <div className="dashboard-progress">
          <div className="dashboard-progress__bar" style={{ width: "72%" }} />
        </div>
        <p className="muted" style={{ margin: "0.5rem 0 0", fontSize: "0.85rem" }}>
          Профиль заполнен на 72%
        </p>
      </article>

      <article className="card dashboard-card dashboard-card--actions">
        <h3 className="dashboard-card__heading">Быстрые действия</h3>
        <div className="dashboard-actions">
          {quickActions.map((action) => (
            <button key={action.label} type="button" className="dashboard-action-btn" title={action.label}>
              <span aria-hidden="true">{action.icon}</span>
              <span className="sr-only">{action.label}</span>
            </button>
          ))}
        </div>
      </article>

      <article className="card dashboard-card dashboard-card--timeline">
        <h3 className="dashboard-card__heading">История здоровья</h3>
        <ul className="dashboard-timeline">
          {timelineItems.map((item) => (
            <li key={item.label} className={item.done ? "dashboard-timeline__item--done" : ""}>
              <span className="dashboard-timeline__dot" aria-hidden="true">
                {item.done ? "✓" : "○"}
              </span>
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      </article>

      <article className="card dashboard-card dashboard-card--chart">
        <h3 className="dashboard-card__heading">Активность</h3>
        <div className="dashboard-chart" aria-hidden="true">
          <svg viewBox="0 0 320 120" preserveAspectRatio="none">
            <defs>
              <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <path
              d="M0,90 C40,70 60,95 100,60 S180,30 220,55 S280,20 320,40 L320,120 L0,120 Z"
              fill="url(#chartFill)"
            />
            <path
              d="M0,90 C40,70 60,95 100,60 S180,30 220,55 S280,20 320,40"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.5"
            />
          </svg>
        </div>
        <p className="muted" style={{ margin: "0.75rem 0 0", fontSize: "0.85rem" }}>
          График активности — скоро
        </p>
      </article>
    </div>
  );
}
