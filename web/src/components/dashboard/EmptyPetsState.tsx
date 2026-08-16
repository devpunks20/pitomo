import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useLocale } from "../../context/LocaleContext";

type EmptyPetsStateProps = {
  compact?: boolean;
};

export function EmptyPetsState({ compact }: EmptyPetsStateProps) {
  const { tr } = useLocale();

  return (
    <motion.div
      className={`empty-pets ${compact ? "empty-pets--compact" : ""}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      <div className="empty-pets__art" aria-hidden="true">
        <img src="/images/digital-profile.png" alt="" />
        <span className="empty-pets__emoji">🐾</span>
      </div>
      <h2>{tr("empty_pets_title")}</h2>
      <p className="muted">{tr("empty_pets_text")}</p>
      <Link to="/app/pets/new" className="btn btn-primary">
        {tr("add_pet")}
      </Link>
    </motion.div>
  );
}
