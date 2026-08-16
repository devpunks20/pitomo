import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fetchPetsFull } from "../../api/petsApi";
import { displayName, getStoredUser } from "../../auth";
import { EmptyPetsState } from "../../components/dashboard/EmptyPetsState";
import { PetCard } from "../../components/dashboard/PetCard";
import { useLocale } from "../../context/LocaleContext";
import type { Pet } from "../../types";

export function HomePage() {
  const { tr } = useLocale();
  const user = getStoredUser();
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPetsFull()
      .then(setPets)
      .catch(() => setPets([]))
      .finally(() => setLoading(false));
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
      <div>
        <header className="page-header">
          <h1>{tr("greeting", { name: displayName(user) })}</h1>
        </header>
        <EmptyPetsState />
      </div>
    );
  }

  return (
    <div>
      <header className="page-header">
        <h1>{tr("greeting", { name: displayName(user) })}</h1>
      </header>

      <div className="home-pets-row">
        {pets.slice(0, 4).map((pet, i) => (
          <PetCard key={pet.id} pet={pet} index={i} />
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
          <span className="muted">{tr("home_stats_pets")}</span>
        </motion.article>
        <motion.article
          className="card home-stat-card"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <span className="home-stat-card__value">{stats.vaccines}</span>
          <span className="muted">{tr("home_stats_vaccines")}</span>
        </motion.article>
        <motion.article
          className="card home-stat-card"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <span className="home-stat-card__value">{stats.treatments}</span>
          <span className="muted">{tr("home_stats_treatments")}</span>
        </motion.article>
      </div>

      <div className="home-panels">
        <motion.article
          className="card home-panel"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <h3>{tr("home_upcoming")}</h3>
          <p className="muted">{tr("home_no_events")}</p>
        </motion.article>

        <motion.article
          className="card home-panel"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <h3>{tr("home_recent_vaccines")}</h3>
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
