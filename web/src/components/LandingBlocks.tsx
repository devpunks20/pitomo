import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { trackEvent } from "../analytics";
import { isAuthenticated } from "../auth";
import { useTheme } from "../context/ThemeContext";
import { PitomoLogo } from "./Logo";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0 },
};

const stagger = {
  visible: { transition: { staggerChildren: 0.08 } },
};

export function Header() {
  const { theme, toggleTheme } = useTheme();
  const authed = isAuthenticated();

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link to="/" className="site-header__brand" aria-label="Pitomo — на главную">
          <PitomoLogo size={38} className="site-header__logo" />
        </Link>
        <nav className="site-header__nav" aria-label="Основная навигация">
          <a href="#features">Возможности</a>
          <a href="#how">Как работает</a>
          <a href="#trust">Надёжность</a>
        </nav>
        <div className="site-header__actions">
          <button className="btn btn-icon" onClick={toggleTheme} aria-label="Переключить тему">
            {theme === "light" ? "🌙" : "☀️"}
          </button>
          <Link to={authed ? "/app" : "/auth"} className="btn btn-primary">
            {authed ? "Кабинет" : "Начать"}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function Hero() {
  return (
    <section className="section section--hero">
      <div className="container hero-grid">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={stagger}
        >
          <motion.p className="section-label" variants={fadeUp} transition={{ duration: 0.5 }}>
            Международные ветпаспорта
          </motion.p>
          <motion.h1 className="hero-title" variants={fadeUp} transition={{ duration: 0.6, delay: 0.05 }}>
            Цифровой паспорт питомца — мягко, быстро, без бумажной суеты
          </motion.h1>
          <motion.p className="section-lead" variants={fadeUp} transition={{ duration: 0.6, delay: 0.1 }}>
            Pitomo читает страницы бумажного паспорта, собирает прививки и обработки
            и аккуратно складывает историю здоровья вашего друга в одном красивом профиле.
          </motion.p>
          <motion.div className="hero-actions" variants={fadeUp} transition={{ duration: 0.6, delay: 0.15 }}>
            <Link
              to="/auth"
              className="btn btn-primary"
              onClick={() => trackEvent("cta_click", { cta_id: "hero_try", cta_location: "hero" })}
            >
              Попробовать бесплатно
            </Link>
            <a href="#how" className="btn btn-secondary">
              Как работает
            </a>
          </motion.div>
        </motion.div>

        <motion.div
          className="hero-image-wrap"
          initial={{ opacity: 0, scale: 0.96, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15 }}
        >
          <img
            src="/images/hero-pet-passport.png"
            alt="Собака породы золотистый ретriever рядом с международным ветеринарным паспортом"
            width={640}
            height={400}
            loading="eager"
          />
        </motion.div>
      </div>
    </section>
  );
}

const features = [
  {
    icon: "📄",
    title: "Чтение ветпаспортов",
    text: "Pitomo аккуратно разбирает рукописные и печатные записи на разных языках — от европейского паспорта животного до привычных российских бланков.",
  },
  {
    icon: "💉",
    title: "История вакцинаций",
    text: "Все прививки, обработки от паразитов и даты сами попадают в хронологию — больше не нужно листать бумажные страницы.",
  },
  {
    icon: "🐾",
    title: "Профиль каждого питомца",
    text: "Имя, порода, фото и медицинские заметки — всё в одном месте, доступном с телефона в любой момент.",
  },
  {
    icon: "✈️",
    title: "Готовность к путешествиям",
    text: "Перед рейсом быстро проверьте срок действия прививок и подготовьте нужные сведения для ветконтроля.",
  },
  {
    icon: "🔔",
    title: "Напоминания — скоро",
    text: "Скоро Pitomo будет напоминать о прививках и обработках от блох, клещей и глистов — в нужный день, без пропущенных сроков.",
  },
  {
    icon: "💬",
    title: "Вход через Telegram",
    text: "Войдите за секунды через Telegram — без паролей, длинных форм и писем с кодами подтверждения.",
  },
];

export function Features() {
  return (
    <section className="section" id="features">
      <div className="container">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
        >
          <p className="section-label">Возможности</p>
          <h2 className="section-title">Всё для заботы о питомце — в одном сервисе</h2>
          <p className="section-lead">
            Pitomo превращает бумажный ветпаспорт в живой цифровой профиль — с понятной историей здоровья и доступом с телефона.
          </p>
        </motion.div>

        <div className="grid-3">
          {features.map((item, i) => (
            <motion.article
              key={item.title}
              className="card card--interactive landing-card"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: i * 0.06, duration: 0.45 }}
              whileHover={{ y: -4 }}
            >
              <div className="feature-icon" aria-hidden="true">
                {item.icon}
              </div>
              <h3 className="landing-card__title">{item.title}</h3>
              <p className="muted landing-card__text">{item.text}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}

const steps = [
  {
    n: "01",
    title: "Войдите через Telegram",
    text: "Нажмите «Войти через Telegram» — подтверждение займёт пару секунд, и ваш аккаунт будет готов.",
  },
  {
    n: "02",
    title: "Загрузите страницы паспорта",
    text: "Сфотографируйте или загрузите сканы международного ветпаспорта — достаточно даже смартфона.",
  },
  {
    n: "03",
    title: "Получите цифровой профиль",
    text: "Pitomo автоматически распознаёт записи и пополняет карточку питомца — прививки, обработки и даты уже в цифровом профиле.",
  },
];

export function HowItWorks() {
  return (
    <section className="section section--soft" id="how">
      <div className="container">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <p className="section-label">Как работает</p>
          <h2 className="section-title">Три шага — и паспорт в телефоне</h2>
        </motion.div>

        <div className="grid-3 steps-grid">
          {steps.map((step, i) => (
            <motion.div
              key={step.n}
              className="card card--interactive landing-card"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.45 }}
              whileHover={{ y: -3 }}
            >
              <div className="step-number">{step.n}</div>
              <h3 className="landing-card__title">{step.title}</h3>
              <p className="muted landing-card__text">{step.text}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          className="hero-image-wrap section-image-wrap"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55 }}
        >
          <img
            src="/images/digital-profile.png"
            alt="Цифровой профиль питомца с историей вакцинаций"
            width={720}
            height={540}
            loading="lazy"
          />
        </motion.div>
      </div>
    </section>
  );
}

export function Trust() {
  return (
    <section className="section" id="trust">
      <div className="container trust-grid">
        <motion.div
          className="trust-image"
          initial={{ opacity: 0, x: -24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55 }}
        >
          <img
            src="/images/happy-owner.png"
            alt="Счастливый владелец смотрит профиль питомца на телефоне"
            width={560}
            height={420}
            loading="lazy"
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55 }}
        >
          <p className="section-label">Надёжность</p>
          <h2 className="section-title">Создано для заботливых владельцев</h2>
          <p className="section-lead trust-lead">
            Pitomo бережно хранит медицинские данные, работает стабильно и без лишней суеты —
            и помогает не пропустить важные сроки прививок перед поездкой или визитом к ветеринару.
          </p>
          <ul className="muted trust-list">
            <li>Безопасный вход через Telegram — без паролей и длинных форм</li>
            <li>Фото паспорта обрабатываются в фоне — можно закрыть приложение и вернуться позже</li>
            <li>Чёткая хронология вместо рукописных записей</li>
          </ul>

          <div className="trust-stats">
            <div className="trust-stat">
              <strong>24/7</strong>
              <span className="muted">доступ к профилю</span>
            </div>
            <div className="trust-stat">
              <strong>📝</strong>
              <span className="muted">умное чтение записей</span>
            </div>
            <div className="trust-stat">
              <strong>🐾</strong>
              <span className="muted">несколько питомцев</span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export function CTA() {
  return (
    <section className="section" id="cta">
      <div className="container">
        <motion.div
          className="card cta-card"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="section-title cta-card__title">
            Готовы оцифровать паспорт?
          </h2>
          <p className="muted cta-card__lead">
            Присоединяйтесь к Pitomo — загрузите первые страницы паспорта и получите цифровую карточку
            питомца уже сегодня. Бесплатно на старте.
          </p>
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            <Link
              to={isAuthenticated() ? "/app" : "/auth"}
              className="btn btn-primary"
              onClick={() =>
                trackEvent("cta_click", {
                  cta_id: isAuthenticated() ? "cta_cabinet" : "cta_telegram",
                  cta_location: "cta_section",
                })
              }
            >
              {isAuthenticated() ? "Открыть кабинет" : "Войти через Telegram"}
            </Link>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <PitomoLogo size={32} />
        <div className="site-footer__links">
          <a href="#features">Возможности</a>
          <a href="#how">Как работает</a>
          <a href="#trust">Надёжность</a>
          <Link to="/auth">Начать</Link>
          <Link to="/privacy">Конфиденциальность</Link>
        </div>
        <p className="muted footer-copy">
          © {new Date().getFullYear()} Pitomo · pitomo.go-rshok.ru
        </p>
      </div>
    </footer>
  );
}
