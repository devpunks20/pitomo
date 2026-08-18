import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchPets } from "../../api/petsApi";
import { EmptyPetsState } from "../../components/dashboard/EmptyPetsState";
import { PetCard } from "../../components/dashboard/PetCard";
import { useLocale } from "../../context/LocaleContext";
import type { Pet } from "../../types";
import { parsePetId } from "../../utils/petUtils";

export function PetsPage() {
  const { tr } = useLocale();
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPets()
      .then(setPets)
      .catch(() => setPets([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="pets-page">
      <header className="page-header pets-page__header">
        <h1>{tr("pets_title")}</h1>
        <Link to="/app/pets/new" className="btn btn-primary pets-page__add">
          {tr("add_pet")}
        </Link>
      </header>

      {loading ? (
        <p className="muted">{tr("loading")}</p>
      ) : pets.length === 0 ? (
        <EmptyPetsState />
      ) : (
        <div className="pets-grid">
          {pets.map((pet, i) => (
            <PetCard key={parsePetId(pet.id) ?? `pet-${i}`} pet={pet} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
