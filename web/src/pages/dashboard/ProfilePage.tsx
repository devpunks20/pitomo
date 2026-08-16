import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { fetchProfile, updateProfile } from "../../api/profileApi";
import { displayName, getStoredUser, logout, setStoredUser } from "../../auth";
import { useLocale } from "../../context/LocaleContext";
import { useToast } from "../../context/ToastContext";

export function ProfilePage() {
  const { tr } = useLocale();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const user = getStoredUser();

  const [firstName, setFirstName] = useState(user?.first_name ?? "");
  const [lastName, setLastName] = useState(user?.last_name ?? "");
  const [birthDate, setBirthDate] = useState(user?.birth_date ?? "");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchProfile()
      .then((u) => {
        setFirstName(u.first_name ?? "");
        setLastName(u.last_name ?? "");
        setBirthDate(u.birth_date ?? "");
        setEmail(u.email ?? "");
      })
      .catch(() => {});
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await updateProfile({
        first_name: firstName,
        last_name: lastName,
        birth_date: birthDate || null,
        email: email || undefined,
      });
      setStoredUser(updated);
      showToast(tr("save"));
    } catch {
      showToast(tr("error_save"));
    } finally {
      setSaving(false);
    }
  };

  const onLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  if (!user) return null;

  return (
    <div>
      <header className="page-header">
        <h1>{tr("profile_title")}</h1>
      </header>

      <form className="profile-form card" onSubmit={onSubmit}>
        <div className="profile-form__head">
          <div className="app-sidebar__avatar profile-form__avatar">
            {user.photo_url ? (
              <img src={user.photo_url} alt="" />
            ) : (
              <span>{displayName(user).charAt(0).toUpperCase()}</span>
            )}
          </div>
          <div>
            <strong>{displayName(user)}</strong>
            {user.username ? (
              <p className="muted">@{user.username}</p>
            ) : null}
          </div>
        </div>

        <div className="pet-form__grid">
          <label className="form-field">
            <span>{tr("profile_first_name")}</span>
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </label>
          <label className="form-field">
            <span>{tr("profile_last_name")}</span>
            <input value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </label>
          <label className="form-field">
            <span>{tr("profile_birth_date")}</span>
            <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
          </label>
          <label className="form-field">
            <span>{tr("profile_email")}</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="—" />
          </label>
          <label className="form-field">
            <span>{tr("profile_telegram")}</span>
            <input value={user.username ? `@${user.username}` : "—"} readOnly disabled />
          </label>
        </div>

        <div className="pet-form__actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? tr("saving") : tr("save")}
          </button>
        </div>
      </form>

      <div className="profile-logout">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onLogout}>
          {tr("logout")}
        </button>
      </div>
    </div>
  );
}
