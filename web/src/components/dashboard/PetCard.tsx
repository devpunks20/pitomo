import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import type { Pet } from "../../types";
import { AuthedImg } from "../ui/AuthedImg";
import { formatAge, speciesEmoji } from "../../utils/petUtils";
import { useLocale } from "../../context/LocaleContext";

type PetCardProps = {
  pet: Pet;
  index?: number;
};

export function PetCard({ pet, index = 0 }: PetCardProps) {
  const { locale } = useLocale();
  const age = formatAge(pet.birth_date, locale);
  const meta = [pet.species, age !== "—" ? age : ""].filter(Boolean).join(" · ");

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.3 }}
    >
      <Link to={`/app/pets/${pet.id}`} className="pet-card card card--interactive">
        <div className="pet-card__photo">
          {pet.photo_url ? (
            <AuthedImg src={pet.photo_url} alt="" />
          ) : (
            <span aria-hidden="true">{speciesEmoji(pet.species)}</span>
          )}
        </div>
        <div className="pet-card__body">
          <h3>{pet.name}</h3>
          <p className="muted pet-card__meta">{meta || "—"}</p>
        </div>
      </Link>
    </motion.div>
  );
}
