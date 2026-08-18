import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fetchPetsFull } from "../../api/petsApi";
import { fetchReminders } from "../../api/remindersApi";
import { displayName, getStoredUser } from "../../auth";
import { EmptyPetsState } from "../../components/dashboard/EmptyPetsState";
import { PetCard } from "../../components/dashboard/PetCard";
import { useLocale } from "../../context/LocaleContext";
import type { Pet, Reminder } from "../../types";
import {
  formatReminderDateTime,
  isReminderOverdue,
  petNamesLabel,
  reminderDisplayIso,
} from "../../utils/reminderUtils";
import { parsePetId } from "../../utils/petUtils";

export function HomePage() {
  const { tr, locale, trCount } = useLocale();
  const user = getStoredUser();
  const [pets, setPets] = useState<Pet[]>([]);
  const [upcoming, setUpcoming] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchPetsFull().catch(() => [] as Pet[]),
      fetchReminders("active").catch(() => [] as Reminder[]),
    ])
      .then(([petRows, reminderRows]) => {
        if (cancelled) return;
        setPets(petRows);
        const next = [...reminderRows].sort((a, b) =>
          reminderDisplayIso(a).localeCompare(reminderDisplayIso(b)),
        );
        setUpcoming(next.slice(0, 4));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const refreshUpcoming = () => {
      fetchReminders("active")
        .then((reminderRows) => {
          if (cancelled) return;
          const next = [...reminderRows].sort((a, b) =>
            reminderDisplayIso(a).localeCompare(reminderDisplayIso(b)),
          );
          setUpcoming(next.slice(0, 4));
        })
        .catch(() => {
          if (!cancelled) setUpcoming([]);
        });
    };

    const id = window.setInterval(refreshUpcoming, 60_000);
    const onVis = () => {
      if (document.visibilityState === "visible") refreshUpcoming();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const stats = useMemo(() => {
    const vaccines = pets.reduce(
      (acc, p) => acc + p.vaccinations.filter((v) => v.vaccine_name || v.date).length,
      0,
    );
    const treatments = pets.reduce(
      (acc, p) => acc + p.treatments.filter((t) => t.product || t.date).length,
      0,
    );
    return { vaccines, treatments };
  }, [pets]);

  const recentVaccines = useMemo(() => {
    return pets
      .flatMap((p) =>
        p.vaccinations
          .filter((v) => v.date || v.vaccine_name)
          .map((v) => ({ pet: p.name, ...v })),
      )
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice(0, 5);
  }, [pets]);

  if (loading) {
    return <p className="muted">{tr("loading")}</p>;
  }

  if (pets.length === 0) {
    return (
      <div className="home-page">
        <header className="page-header">
          <h1>{tr("greeting", { name: displayName(user) })}</h1>
        </header>
        <EmptyPetsState />
      </div>
    );
  }

  const previewPets = pets.slice(0, 4);

  return (
    <div className="home-page">
      <header className="page-header">
        <h1>{tr("greeting", { name: displayName(user) })}</h1>
      </header>

      <div className={`home-pets-row home-pets-row--count-${previewPets.length}`}>
        {previewPets.map((pet, i) => (
          <PetCard key={parsePetId(pet.id) ?? `pet-${i}`} pet={pet} index={i} compact />
        ))}
      </div>

      <div className="home-stats-grid">
        <motion.article
          className="card home-stat-card"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <span className="home-stat-card__value">{pets.length}</span>
          <span className="muted">{trCount("home_stats_pets", pets.length)}</span>
        </motion.article>
        <motion.article
          className="card home-stat-card"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <span className="home-stat-card__value">{stats.vaccines}</span>
          <span className="muted">{trCount("home_stats_vaccines", stats.vaccines)}</span>
        </motion.article>
        <motion.article
          className="card home-stat-card"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <span className="home-stat-card__value">{stats.treatments}</span>
          <span className="muted">{trCount("home_stats_treatments", stats.treatments)}</span>
        </motion.article>
      </div>

      <div className="home-panels">
        <motion.article
          className="card home-panel"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <div className="home-panel__head">
            <h3>{tr("home_upcoming")}</h3>
            <Link to="/app/reminders" className="home-panel__link">
              {tr("home_upcoming_all")}
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="muted">{tr("home_no_events")}</p>
          ) : (
            <ul className="home-upcoming-list">
              {upcoming.map((r) => (
                <li key={r.id}>
                  <Link
                    to="/app/reminders"
                    className={`home-upcoming-item ${isReminderOverdue(r) ? "home-upcoming-item--overdue" : ""}`}
                  >
                    <span className="home-upcoming-item__title">{r.title}</span>
                    <span className="home-upcoming-item__meta">
                      {petNamesLabel(r, tr("reminder_all_pets"))}
                      {" · "}
                      {formatReminderDateTime(reminderDisplayIso(r), locale)}
                      <span className="reminder-tz">{tr("reminder_msk")}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </motion.article>

        <motion.article
          className="card home-panel"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <div className="home-panel__head">
            <h3>{tr("home_recent_vaccines")}</h3>
          </div>
          {recentVaccines.length === 0 ? (
            <p className="muted">{tr("home_no_vaccines")}</p>
          ) : (
            <ul className="home-vaccine-list">
              {recentVaccines.map((v, i) => (
                <li key={`${v.pet}-${v.date}-${i}`}>
                  <strong>{v.vaccine_name || "—"}</strong>
                  <span className="muted">
                    {v.pet} · {v.date || "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </motion.article>
      </div>

      {pets.length > 4 ? (
        <div className="page-actions">
          <Link to="/app/pets" className="btn btn-secondary">
            {tr("nav_pets")}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
