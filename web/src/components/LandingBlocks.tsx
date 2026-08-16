import { motion } from "framer-motion";
import { PitomoLogo } from "./Logo";

type HeaderProps = {
  theme: "light" | "dark";
  onToggleTheme: () => void;
};

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0 },
};

const stagger = {
  visible: { transition: { staggerChildren: 0.08 } },
};

export function Header({ theme, onToggleTheme }: HeaderProps) {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a href="#" aria-label="Pitomo — на главную">
          <PitomoLogo size={38} />
        </a>
        <nav className="site-header__nav" aria-label="Основная навигация">
          <a href="#features">Возможности</a>
          <a href="#how">Как работает</a>
          <a href="#trust">Надёжность</a>
        </nav>
        <div className="site-header__actions">
          <button className="btn btn-icon" onClick={onToggleTheme} aria-label="Переключить тему">
            {theme === "light" ? "🌙" : "☀️"}
          </button>
          <a href="#cta" className="btn btn-primary">
            Начать
          </a>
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
            Pitomo распознаёт страницы бумажного паспорта, извлекает вакцинации и обработки
            и собирает историю здоровья вашего друга в одном красивом профиле.
          </motion.p>
          <motion.div className="hero-actions" variants={fadeUp} transition={{ duration: 0.6, delay: 0.15 }}>
            <a href="#cta" className="btn btn-primary">
              Попробовать бесплатно
            </a>
            <a href="#how" className="btn btn-secondary">
              Как это работает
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
            alt="Золотистый ретriever рядом с международным ветеринарным паспортом"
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
    title: "OCR международных паспортов",
    text: "GPT-4o-mini Vision читает рукописные и печатные записи на разных языках — от EU Pet Passport до локальных бланков.",
  },
  {
    icon: "💉",
    title: "История вакцинаций",
    text: "Все прививки, обработки и даты автоматически попадают в хронологию — больше не нужно листать бумажные страницы.",
  },
  {
    icon: "🐾",
    title: "Профиль каждого питомца",
    text: "Имя, порода, фото и медицинские заметки — всё в одном месте, доступном с телефона в любой момент.",
  },
  {
    icon: "✈️",
    title: "Готовность к путешествиям",
    text: "Перед рейсом быстро проверьте срок действия прививок и экспортируйте данные для ветконтроля.",
  },
  {
    icon: "🔐",
    title: "Telegram-вход",
    text: "Авторизация через бота за секунды — без паролей, длинных форм и потерянных писем подтверждения.",
  },
  {
    icon: "🌙",
    title: "Светлая и тёмная тема",
    text: "Мягкий фиолетовый интерфейс, который приятен глазам днём и ночью — как приложение, которым хочется пользоваться.",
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
            Pitomo превращает бумажный ветпаспорт в живой цифровой профиль с умным распознаванием и удобным доступом.
          </p>
        </motion.div>

        <div className="grid-3">
          {features.map((item, i) => (
            <motion.article
              key={item.title}
              className="card card--interactive"
              style={{ padding: "1.75rem" }}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: i * 0.06, duration: 0.45 }}
              whileHover={{ y: -4 }}
            >
              <div className="feature-icon" aria-hidden="true">
                {item.icon}
              </div>
              <h3 style={{ margin: "0 0 0.5rem", fontSize: "1.1rem" }}>{item.title}</h3>
              <p className="muted" style={{ margin: 0, lineHeight: 1.65 }}>
                {item.text}
              </p>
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
    text: "Нажмите кнопку входа — бот подтвердит сессию и создаст ваш аккаунт за пару секунд.",
  },
  {
    n: "02",
    title: "Загрузите страницы паспорта",
    text: "Сфотографируйте или загрузите сканы международного ветпаспорта — достаточно даже смартфона.",
  },
  {
    n: "03",
    title: "Получите цифровой профиль",
    text: "Worker извлекает данные, структурирует записи и пополняет карточку питомца автоматически.",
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
          <p className="section-label">Процесс</p>
          <h2 className="section-title">Три шага — и паспорт оцифрован</h2>
        </motion.div>

        <div className="grid-3" style={{ marginTop: "2rem" }}>
          {steps.map((step, i) => (
            <motion.div
              key={step.n}
              className="card card--interactive"
              style={{ padding: "1.75rem" }}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.45 }}
              whileHover={{ y: -3 }}
            >
              <div className="step-number">{step.n}</div>
              <h3 style={{ margin: "0 0 0.5rem" }}>{step.title}</h3>
              <p className="muted" style={{ margin: 0, lineHeight: 1.65 }}>
                {step.text}
              </p>
            </motion.div>
          ))}
        </div>

        <motion.div
          className="hero-image-wrap"
          style={{ marginTop: "2.5rem", maxWidth: 720, marginInline: "auto" }}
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
          <p className="section-label">Доверие</p>
          <h2 className="section-title">Создано для заботливых хозяев</h2>
          <p className="section-lead" style={{ marginBottom: "1rem" }}>
            Pitomo бережно хранит медицинские данные, работает на production-инфраструктуре
            и помогает не пропустить важные сроки прививок перед поездкой или визитом к ветеринару.
          </p>
          <ul className="muted" style={{ lineHeight: 1.9, paddingLeft: "1.2rem", margin: "0 0 1.5rem" }}>
            <li>Безопасная авторизация через Telegram</li>
            <li>Асинхронная обработка сканов в фоне</li>
            <li>Структурированные данные вместо рукописных записей</li>
          </ul>

          <div className="trust-stats">
            <div className="trust-stat">
              <strong>24/7</strong>
              <span className="muted">доступ к профилю</span>
            </div>
            <div className="trust-stat">
              <strong>AI</strong>
              <span className="muted">распознавание OCR</span>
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
  const botUsername = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || "YourPitomoBot";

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
          <h2 className="section-title" style={{ marginBottom: "0.75rem" }}>
            Готовы оцифровать паспорт?
          </h2>
          <p className="muted" style={{ maxWidth: "32rem", margin: "0 auto 1.75rem", lineHeight: 1.7 }}>
            Присоединяйтесь к Pitomo — загрузите первые страницы паспорта и получите цифровую карточку
            питомца уже сегодня. Бесплатно на старте.
          </p>
          <motion.button
            className="btn btn-primary"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              window.open(`https://t.me/${botUsername}`, "_blank", "noopener,noreferrer");
            }}
          >
            Войти через Telegram
          </motion.button>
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
          <a href="#cta">Начать</a>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
          © {new Date().getFullYear()} Pitomo · pitomo.go-rshok.ru
        </p>
      </div>
    </footer>
  );
}
