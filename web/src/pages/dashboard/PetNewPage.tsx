import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createPet, uploadPetPhoto } from "../../api/petsApi";
import { PassportScanBanner } from "../../components/dashboard/PassportScanBanner";
import { PetForm } from "../../components/dashboard/PetForm";
import { useLocale } from "../../context/LocaleContext";
import { useToast } from "../../context/ToastContext";
import type { PetPayload } from "../../types";
import { emptyPetPayload } from "../../utils/petUtils";

export function PetNewPage() {
  const { tr } = useLocale();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [formInitial, setFormInitial] = useState<PetPayload>(() => emptyPetPayload());
  const [initialPhotoFile, setInitialPhotoFile] = useState<File | null>(null);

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

  const handleScanPrefill = (payload: PetPayload, photoFile?: File) => {
    setFormInitial(payload);
    setInitialPhotoFile(photoFile ?? null);
    setFormKey((k) => k + 1);
  };

  return (
    <div>
      <header className="page-header">
        <h1>{tr("pet_new")}</h1>
      </header>
      <PassportScanBanner onPrefill={handleScanPrefill} disabled={loading} />
      <PetForm
        key={formKey}
        initial={formInitial}
        initialPhotoFile={initialPhotoFile}
        onSubmit={onSubmit}
        onCancel={() => navigate("/app/pets")}
        submitLabel={tr("add_pet")}
        loading={loading}
      />
    </div>
  );
}
