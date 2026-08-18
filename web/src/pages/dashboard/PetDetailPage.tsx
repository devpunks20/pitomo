import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { deletePet, downloadPetPassport, fetchPet, updatePet, uploadPetPhoto } from "../../api/petsApi";
import { ConfirmDialog } from "../../components/dashboard/ConfirmDialog";
import { PetForm } from "../../components/dashboard/PetForm";
import { useLocale } from "../../context/LocaleContext";
import { useToast } from "../../context/ToastContext";
import type { Pet, PetPayload } from "../../types";
import { AuthedImg } from "../../components/ui/AuthedImg";
import { formatAge, formatHumanDate, parsePetId, speciesEmoji } from "../../utils/petUtils";

export function PetDetailPage() {
  const { id: routeIdParam } = useParams<{ id: string }>();
  const routePetId = parsePetId(routeIdParam);
  const { tr, locale } = useLocale();
  const { showSuccess, showError, showErrorFrom } = useToast();
  const navigate = useNavigate();

  const [pet, setPet] = useState<Pet | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  const petId = parsePetId(pet?.id) ?? routePetId;

  useEffect(() => {
    if (routePetId == null) {
      setPet(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchPet(routePetId)
      .then((row) => {
        if (!cancelled) setPet(row);
      })
      .catch((e) => {
        if (!cancelled) {
          setPet(null);
          showErrorFrom(e);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [routePetId, showErrorFrom]);

  const onSave = async (payload: PetPayload, photoFile?: File | null) => {
    if (!pet) return;
    if (petId == null) {
      showError("INVALID_ID");
      return;
    }
    setSaving(true);
    try {
      let updated = await updatePet(petId, payload);
      if (photoFile) {
        try {
          const url = await uploadPetPhoto(petId, photoFile);
          updated = { ...updated, photo_url: url };
        } catch (e) {
          showErrorFrom(e);
        }
      }
      setPet(updated);
      setEditing(false);
      showSuccess("saved");
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (petId == null) {
      showError("INVALID_ID");
      return;
    }
    try {
      await deletePet(petId);
      navigate("/app/pets", { replace: true });
    } catch (e) {
      showErrorFrom(e);
    }
  };

  const onDownloadPdf = async () => {
    if (!pet) return;
    if (petId == null) {
      showError("INVALID_ID");
      return;
    }
    setPdfLoading(true);
    try {
      await downloadPetPassport(petId, `${pet.name}-passport.pdf`);
    } catch (e) {
      showErrorFrom(e);
    } finally {
      setPdfLoading(false);
    }
  };

  if (loading) return <p className="muted">{tr("loading")}</p>;
  if (!pet) return <p className="muted">{tr("error_load")}</p>;

  if (editing) {
    return (
      <div className="pet-form-page">
        <header className="page-header page-header--row">
          <h1>{tr("pet_edit")}: {pet.name}</h1>
          <button type="button" className="btn btn-secondary pet-form-page__header-cancel" onClick={() => setEditing(false)}>
            {tr("cancel")}
          </button>
        </header>
        <PetForm
          initial={pet}
          onSubmit={onSave}
          onCancel={() => setEditing(false)}
          loading={saving}
        />
      </div>
    );
  }

  return (
    <div className="pet-detail-page">
      <header className="page-header pet-detail__header">
        <div className="pet-detail__heading">
          <Link to="/app/pets" className="page-back muted">
            ← {tr("back")}
          </Link>
          <div className="pet-detail__title-row">
            <h1>{pet.name}</h1>
            <button
              type="button"
              className="pet-detail__edit"
              onClick={() => setEditing(true)}
              aria-label={tr("edit_pet")}
              title={tr("edit_pet")}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M14.15 4.35 19.65 9.85a1.15 1.15 0 0 1 0 1.63L8.9 22.22H3.78v-5.12L14.15 6.73"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
                <path
                  d="M12.4 7.1 16.9 11.6"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
                <path
                  d="M3.78 22.22 6.7 19.3"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </div>
        <div className="pet-detail__actions">
          <button type="button" className="btn btn-secondary" onClick={onDownloadPdf} disabled={pdfLoading}>
            {tr("download_pdf")}
          </button>
        </div>
      </header>

      <div className="pet-detail">
        <article className="card pet-detail__hero">
          <div className="pet-detail__photo">
            {pet.photo_url ? (
              <AuthedImg src={pet.photo_url} alt="" />
            ) : (
              <span aria-hidden="true">{speciesEmoji(pet.species)}</span>
            )}
          </div>
          <div className="pet-detail__hero-copy">
            <p className="muted">
              {[pet.species, pet.breed].filter(Boolean).join(" · ") || "—"}
            </p>
            <dl className="pet-detail__stats">
              <div>
                <dt className="muted">{tr("field_sex")}</dt>
                <dd>{pet.sex || "—"}</dd>
              </div>
              <div>
                <dt className="muted">{tr("field_birth_date")}</dt>
                <dd>{formatHumanDate(pet.birth_date, locale)}</dd>
              </div>
              <div>
                <dt className="muted">{tr("field_weight")}</dt>
                <dd>{pet.weight ? `${pet.weight} kg` : "—"}</dd>
              </div>
              <div>
                <dt className="muted">{tr("field_age")}</dt>
                <dd>{formatAge(pet.birth_date, locale)}</dd>
              </div>
            </dl>
          </div>
        </article>

        <article className="card pet-detail__section">
          <h3>{tr("section_identification")}</h3>
          <dl className="pet-detail__list">
            <div><dt className="muted">{tr("field_microchip")}</dt><dd>{pet.microchip || "—"}</dd></div>
            <div><dt className="muted">{tr("field_tattoo")}</dt><dd>{pet.tattoo || "—"}</dd></div>
            <div><dt className="muted">{tr("field_passport_number")}</dt><dd>{pet.passport_number || "—"}</dd></div>
          </dl>
        </article>

        <article className="card pet-detail__section">
          <h3>{tr("section_vaccinations")}</h3>
          {pet.vaccinations.filter((v) => v.vaccine_name || v.date).length === 0 ? (
            <p className="muted">—</p>
          ) : (
            <ul className="pet-detail__records">
              {pet.vaccinations
                .filter((v) => v.vaccine_name || v.date)
                .map((v, i) => (
                  <li key={i}>
                    <strong>{v.vaccine_name || "—"}</strong>
                    <span className="muted">{[v.date, v.vet].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
            </ul>
          )}
        </article>

        <article className="card pet-detail__section">
          <h3>{tr("section_treatments")}</h3>
          {pet.treatments.filter((t) => t.product || t.date).length === 0 ? (
            <p className="muted">—</p>
          ) : (
            <ul className="pet-detail__records">
              {pet.treatments
                .filter((t) => t.product || t.date)
                .map((t, i) => (
                  <li key={i}>
                    <strong>{t.product || t.type || "—"}</strong>
                    <span className="muted">{[t.date, t.substance].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
            </ul>
          )}
        </article>

        {pet.surgeries.filter((s) => s.name || s.date).length > 0 ? (
          <article className="card pet-detail__section">
            <h3>{tr("section_surgeries")}</h3>
            <ul className="pet-detail__records">
              {pet.surgeries
                .filter((s) => s.name || s.date)
                .map((s, i) => (
                  <li key={i}>
                    <strong>{s.name || "—"}</strong>
                    <span className="muted">{[s.date, s.vet].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
            </ul>
          </article>
        ) : null}

        {pet.notes ? (
          <article className="card pet-detail__section">
            <h3>{tr("field_notes")}</h3>
            <p>{pet.notes}</p>
          </article>
        ) : null}
      </div>

      <div className="page-actions page-actions--danger pet-detail__danger">
        <button type="button" className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
          {tr("delete")}
        </button>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={tr("delete")}
        message={tr("confirm_delete_pet", { name: pet.name })}
        confirmLabel={tr("delete")}
        cancelLabel={tr("cancel")}
        onConfirm={onDelete}
        onCancel={() => setConfirmDelete(false)}
        danger
      />
    </div>
  );
}
