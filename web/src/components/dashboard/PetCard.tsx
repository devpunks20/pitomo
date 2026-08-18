import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import type { Pet } from "../../types";
import { AuthedImg } from "../ui/AuthedImg";
import { formatAge, parsePetId, speciesEmoji } from "../../utils/petUtils";
import { useLocale } from "../../context/LocaleContext";

type PetCardProps = {
  pet: Pet;
  index?: number;
  compact?: boolean;
};

export function PetCard({ pet, index = 0, compact = false }: PetCardProps) {
  const { locale } = useLocale();
  const age = formatAge(pet.birth_date, locale);
  const meta = [pet.species, age !== "—" ? age : ""].filter(Boolean).join(" · ");
  const petId = parsePetId(pet.id);
  const className = `pet-card card card--interactive${compact ? " pet-card--compact" : ""}`;

  const inner = (
    <>
      <div className="pet-card__photo">
        <span aria-hidden="true">{speciesEmoji(pet.species)}</span>
        {pet.photo_url ? <AuthedImg src={pet.photo_url} alt="" /> : null}
      </div>
      <div className="pet-card__body">
        <h3>{pet.name}</h3>
        <p className="muted pet-card__meta">{meta || "—"}</p>
      </div>
    </>
  );

  return (
    <motion.div
      className="pet-card-wrap"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.3 }}
    >
      {petId != null ? (
        <Link to={`/app/pets/${petId}`} className={className}>
          {inner}
        </Link>
      ) : (
        <div className={className}>{inner}</div>
      )}
    </motion.div>
  );
}
