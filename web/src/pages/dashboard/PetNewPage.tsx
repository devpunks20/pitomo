import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createPet, uploadPetPhoto } from "../../api/petsApi";
import { PetForm } from "../../components/dashboard/PetForm";
import { useLocale } from "../../context/LocaleContext";
import { useToast } from "../../context/ToastContext";
import type { PetPayload } from "../../types";

export function PetNewPage() {
  const { tr } = useLocale();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const onSubmit = async (payload: PetPayload, photoFile?: File | null) => {
    setLoading(true);
    try {
      let pet = await createPet(payload);
      if (photoFile) {
        try {
          const url = await uploadPetPhoto(pet.id, photoFile);
          pet = { ...pet, photo_url: url };
        } catch {
          showToast(tr("error_save"));
        }
      }
      navigate(`/app/pets/${pet.id}`, { replace: true });
    } catch {
      showToast(tr("error_save"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <h1>{tr("pet_new")}</h1>
      </header>
      <PetForm
        onSubmit={onSubmit}
        onCancel={() => navigate("/app/pets")}
        submitLabel={tr("add_pet")}
        loading={loading}
      />
    </div>
  );
}
