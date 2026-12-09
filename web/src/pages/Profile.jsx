import { useState } from "react";
import { api, tokenStore } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { useNotification } from "../NotificationContext.jsx";

const statusLabels = {
  pending: "En attente de validation",
  approved: "Compte approuvé",
  rejected: "Compte rejeté",
  suspended: "Compte suspendu",
};

const roleLabels = {
  user: "Utilisateur",
  manager: "Gestionnaire",
  admin: "Administrateur",
};

export default function Profile() {
  const { user, updateProfile, updateAvatar, removeAvatar } = useAuth();
  const { notify } = useNotification();

  const [profile, setProfile] = useState({
    full_name: user.full_name || "",
    phone: user.phone || "",
  });

  const [pwd, setPwd] = useState({
    old_password: "",
    new_password: "",
  });

  const [profileBusy, setProfileBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileBusy(true);

    try {
      await updateProfile({
        full_name: profile.full_name.trim(),
        phone: profile.phone.trim(),
      });

      notify({
        type: "success",
        title: "Modification réussie !",
        message: "Vos informations personnelles ont été mises à jour avec succès.",
      });
    } catch (err) {
      notify({
        type: "error",
        title: "Modification impossible !",
        message: err.message || "Impossible de mettre à jour le profil.",
      });
    } finally {
      setProfileBusy(false);
    }
  };

  const changeAvatar = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      notify({ type: "error", title: "Format non accepté", message: "Choisissez une image JPG, PNG ou WEBP." });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify({ type: "error", title: "Image trop volumineuse", message: "La photo ne doit pas dépasser 5 Mo." });
      return;
    }
    setAvatarBusy(true);
    try {
      const data = new FormData();
      data.append("avatar", file);
      await updateAvatar(data);
      notify({ type: "success", title: "Photo mise à jour", message: "Votre photo de profil a été enregistrée." });
    } catch (err) {
      notify({ type: "error", title: "Envoi impossible", message: err.message || "Impossible d'enregistrer la photo." });
    } finally {
      setAvatarBusy(false);
    }
  };

  const deleteAvatar = async () => {
    setAvatarBusy(true);
    try {
      await removeAvatar();
      notify({ type: "success", title: "Photo supprimée", message: "Votre photo de profil a été supprimée." });
    } catch (err) {
      notify({ type: "error", title: "Suppression impossible", message: err.message || "Impossible de supprimer la photo." });
    } finally {
      setAvatarBusy(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPasswordBusy(true);

    try {
      const tokens = await api("/auth/password/change/", {
        method: "POST",
        body: pwd,
      });

      tokenStore.set(tokens);

      setPwd({
        old_password: "",
        new_password: "",
      });

      notify({
        type: "success",
        title: "Mot de passe modifié !",
        message: "Votre mot de passe a été modifié. Les autres sessions ont été déconnectées.",
      });
    } catch (err) {
      notify({
        type: "error",
        title: "Échec de modification !",
        message: err.message || "Impossible de modifier le mot de passe.",
      });
    } finally {
      setPasswordBusy(false);
    }
  };

  const resendVerification = async () => {
    setResendBusy(true);

    try {
      const response = await api("/auth/email/resend/", {
        method: "POST",
      });

      notify({
        type: "success",
        title: "E-mail envoyé !",
        message: response.detail || "Un e-mail de confirmation vient de vous être envoyé.",
      });
    } catch (err) {
      notify({
        type: "error",
        title: "Envoi impossible !",
        message: err.message || "Impossible de renvoyer l'e-mail.",
      });
    } finally {
      setResendBusy(false);
    }
  };

  return (
    <div className="profile-page">
      <header className="page-header">
        <div>
          <span className="page-eyebrow">ESPACE PERSONNEL</span>
          <h1>Mon profil</h1>
          <p>Consultez et gérez vos informations personnelles et votre sécurité.</p>
        </div>
      </header>

      <section className="profile-overview panel">
        <div className="profile-avatar-wrap">
          {user.avatar_url ? <img className="profile-avatar" src={user.avatar_url} alt="Photo de profil" /> : <div className="profile-avatar">{(user.full_name || user.email || "U").charAt(0).toUpperCase()}</div>}
          <div className="profile-avatar-actions">
            <label className="secondary profile-avatar-picker">
              {avatarBusy ? "En cours..." : user.avatar_url ? "Changer la photo" : "Ajouter une photo"}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={changeAvatar} disabled={avatarBusy} />
            </label>
            {user.avatar_url && <button type="button" className="secondary" onClick={deleteAvatar} disabled={avatarBusy}>Supprimer</button>}
            <small>JPG, PNG ou WEBP · 5 Mo maximum</small>
          </div>
        </div>

        <div className="profile-identity">
          <h2>{user.full_name || "Utilisateur"}</h2>
          <p>{user.email}</p>
          <div className="profile-tags">
            <span className="profile-tag">
              {roleLabels[user.role] || user.role}
            </span>
            <span
              className={`profile-tag ${
                user.account_status === "approved"
                  ? "tag-success"
                  : "tag-pending"
              }`}
            >
              {statusLabels[user.account_status] || user.account_status}
            </span>
          </div>
        </div>

        <div className="profile-account-date">
          <span>Compte créé le</span>
          <strong>
            {user.date_joined
              ? new Date(user.date_joined).toLocaleDateString("fr-FR")
              : "Non disponible"}
          </strong>
        </div>
      </section>

      {!user.is_email_verified && (
        <section className="profile-notice">
          <div>
            <strong>Adresse e-mail non confirmée</strong>
            <p>
              Confirmez votre adresse e-mail pour finaliser la vérification
              de votre compte.
            </p>
          </div>
          <button
            type="button"
            className="secondary"
            onClick={resendVerification}
            disabled={resendBusy}
          >
            {resendBusy ? "Envoi..." : "Renvoyer l'e-mail"}
          </button>
        </section>
      )}

      <div className="profile-grid">
        <section className="panel profile-section">
          <div className="section-heading">
            <div className="section-icon">01</div>
            <div>
              <h2>Informations personnelles</h2>
              <p>Modifiez les informations associées à votre compte.</p>
            </div>
          </div>

          <form onSubmit={saveProfile}>
            <div className="field">
              <label htmlFor="profile-name">Nom complet</label>
              <input
                id="profile-name"
                type="text"
                autoComplete="name"
                required
                value={profile.full_name}
                onChange={(e) =>
                  setProfile({ ...profile, full_name: e.target.value })
                }
              />
            </div>

            <div className="field">
              <label htmlFor="profile-email">Adresse e-mail</label>
              <input
                id="profile-email"
                type="email"
                value={user.email}
                disabled
              />
              <small>L'adresse e-mail ne peut pas être modifiée ici.</small>
            </div>

            <div className="field">
              <label htmlFor="profile-phone">Téléphone</label>
              <input
                id="profile-phone"
                type="tel"
                autoComplete="tel"
                placeholder="Votre numéro de téléphone"
                value={profile.phone}
                onChange={(e) =>
                  setProfile({ ...profile, phone: e.target.value })
                }
              />
            </div>

            <div className="form-actions">
              <button type="submit" disabled={profileBusy}>
                {profileBusy ? "Enregistrement..." : "Enregistrer les modifications"}
              </button>
            </div>
          </form>
        </section>

        <section className="panel profile-section">
          <div className="section-heading">
            <div className="section-icon">02</div>
            <div>
              <h2>Sécurité du compte</h2>
              <p>Choisissez un nouveau mot de passe pour votre compte.</p>
            </div>
          </div>

          <form onSubmit={changePassword}>
            <div className="field">
              <label htmlFor="old-password">Mot de passe actuel</label>
              <input
                id="old-password"
                type="password"
                autoComplete="current-password"
                placeholder="Saisissez votre mot de passe actuel"
                required
                value={pwd.old_password}
                onChange={(e) =>
                  setPwd({ ...pwd, old_password: e.target.value })
                }
              />
            </div>

            <div className="field">
              <label htmlFor="new-password">Nouveau mot de passe</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                placeholder="Saisissez votre nouveau mot de passe"
                minLength={8}
                required
                value={pwd.new_password}
                onChange={(e) =>
                  setPwd({ ...pwd, new_password: e.target.value })
                }
              />
              <small>Utilisez un mot de passe suffisamment robuste.</small>
            </div>

            <div className="form-actions">
              <button type="submit" disabled={passwordBusy}>
                {passwordBusy ? "Modification..." : "Modifier le mot de passe"}
              </button>
            </div>
          </form>
        </section>
      </div>

      <section className="panel profile-security-info">
        <div>
          <strong>Protection de votre compte</strong>
          <p>
            Ne communiquez jamais votre mot de passe. En cas de doute,
            modifiez-le immédiatement.
          </p>
        </div>
        <span className="security-symbol">✓</span>
      </section>
    </div>
  );
}
