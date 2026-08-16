import { motion } from "framer-motion";

type HeaderProps = {
  theme: "light" | "dark";
  onToggleTheme: () => void;
};

export function Header({ theme, onToggleTheme }: HeaderProps) {
  return (
    <header className="container" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "1.25rem 0" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", fontWeight: 700, fontSize: "1.1rem" }}>
        <span style={{ width: 36, height: 36, borderRadius: 12, background: "var(--accent-soft)", display: "grid", placeItems: "center" }}>🐾</span>
        Pitomo
      </div>
      <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
        <button className="btn btn-secondary" onClick={onToggleTheme} aria-label="Toggle theme">
          {theme === "light" ? "🌙" : "☀️"}
        </button>
        <a href="#cta" className="btn btn-primary">Начать</a>
      </div>
    </header>
  );
}

export function Hero() {
  return (
    <section className="section" style={{ paddingTop: "2rem", background: "var(--hero-glow)" }}>
      <div className="container" style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: "2rem", alignItems: "center" }}>
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <p className="muted" style={{ letterSpacing: "0.08em", textTransform: "uppercase", fontSize: "0.8rem", marginBottom: "1rem" }}>
            Международные ветпаспорта
          </p>
          <h1 style={{ fontSize: "clamp(2.4rem, 5vw, 4rem)", lineHeight: 1.05, margin: "0 0 1rem" }}>
            Цифровой паспорт вашего питомца — мягко, быстро, без бумажной суеты
          </h1>
          <p className="muted" style={{ fontSize: "1.1rem", lineHeight: 1.7, maxWidth: "38rem" }}>
            Pitomo распознаёт страницы бумажного паспорта, извлекает вакцинации и обработки и собирает историю здоровья в одном месте.
          </p>
          <div style={{ display: "flex", gap: "1rem", marginTop: "2rem", flexWrap: "wrap" }}>
            <a href="#cta" className="btn btn-primary">Попробовать бесплатно</a>
            <a href="#how" className="btn btn-secondary">Как это работает</a>
          </div>
        </motion.div>
        <motion.div
          className="card"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.1 }}
          style={{ padding: "1.5rem", minHeight: 360, position: "relative", overflow: "hidden" }}
        >
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(160deg, var(--accent-soft), transparent 60%)" }} />
          <div style={{ position: "relative" }}>
            <p className="muted">Предпросмотр карточки</p>
            <h3 style={{ marginTop: "0.5rem" }}>Барни · Golden Retriever</h3>
            <ul style={{ paddingLeft: "1.1rem", lineHeight: 1.8 }}>
              <li>Rabies — 12.03.2025</li>
              <li>DHPPi — 08.01.2025</li>
              <li>Anti-parasitic — 15.11.2024</li>
            </ul>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export function Features() {
  const items = [
    { title: "OCR международных паспортов", text: "GPT-4o-mini Vision читает рукописные и печатные записи на разных языках." },
    { title: "Структурированная история", text: "Вакцинации, обработки и подсказки о питомце сохраняются в профиле." },
    { title: "Telegram-вход", text: "Быстрая авторизация через бота — без паролей и длинных форм." },
  ];
  return (
    <section className="section" id="features">
      <div className="container">
        <h2 style={{ fontSize: "2rem", marginBottom: "1rem" }}>Почему Pitomo</h2>
        <p className="muted" style={{ maxWidth: "40rem", marginBottom: "2rem" }}>
          Мягкий интерфейс, тёмная и светлая темы, и инфраструктура, готовая к продакшену.
        </p>
        <div className="grid-3">
          {items.map((item, i) => (
            <motion.article
              key={item.title}
              className="card"
              style={{ padding: "1.5rem" }}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
            >
              <h3>{item.title}</h3>
              <p className="muted">{item.text}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  const steps = [
    { n: "01", title: "Войдите через Telegram", text: "Нажмите кнопку входа — бот подтвердит сессию." },
    { n: "02", title: "Загрузите страницы паспорта", text: "Сфотографируйте или загрузите сканы международного паспорта." },
    { n: "03", title: "Получите цифровую карту", text: "Worker извлекает данные и пополняет профиль питомца." },
  ];
  return (
    <section className="section" id="how">
      <div className="container">
        <h2 style={{ fontSize: "2rem", marginBottom: "2rem" }}>Как это работает</h2>
        <div className="grid-3">
          {steps.map((step) => (
            <div key={step.n} className="card" style={{ padding: "1.5rem" }}>
              <div className="muted" style={{ fontWeight: 700, marginBottom: "0.5rem" }}>{step.n}</div>
              <h3>{step.title}</h3>
              <p className="muted">{step.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CTA() {
  const botUsername = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || "YourPitomoBot";

  return (
    <section className="section" id="cta">
      <div className="container">
        <motion.div className="card" style={{ padding: "2.5rem", textAlign: "center" }} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <h2 style={{ fontSize: "2rem", marginBottom: "0.75rem" }}>Готовы оцифровать паспорт?</h2>
          <p className="muted" style={{ marginBottom: "1.5rem" }}>
            Авторизация через Telegram будет подключена к backend — пока это placeholder кнопки.
          </p>
          <button
            className="btn btn-primary"
            onClick={() => {
              window.open(`https://t.me/${botUsername}`, "_blank", "noopener,noreferrer");
            }}
          >
            Войти через Telegram
          </button>
        </motion.div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="container" style={{ padding: "2rem 0 3rem" }}>
      <p className="muted" style={{ margin: 0 }}>© {new Date().getFullYear()} Pitomo · pitomo.go-rshok.ru</p>
    </footer>
  );
}
