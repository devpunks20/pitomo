import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchPets } from "../../api/petsApi";
import { EmptyPetsState } from "../../components/dashboard/EmptyPetsState";
import { PetCard } from "../../components/dashboard/PetCard";
import { useLocale } from "../../context/LocaleContext";
import type { Pet } from "../../types";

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
    <div>
      <header className="page-header page-header--row">
        <h1>{tr("pets_title")}</h1>
        <Link to="/app/pets/new" className="btn btn-primary">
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
            <PetCard key={pet.id} pet={pet} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
