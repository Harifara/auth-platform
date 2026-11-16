import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { useNotification } from "../NotificationContext.jsx";
import AuthLayout from "../components/AuthLayout.jsx";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const { notify } = useNotification();

  const token = params.get("token");
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState(
    "Vérification de votre adresse e-mail..."
  );

  useEffect(() => {
    let cancelled = false;

    const verify = async () => {
      if (!token) {
        const errorMessage =
          "Le lien de vérification ne contient aucun jeton.";

        setStatus("error");
        setMessage(errorMessage);

        notify({
          type: "error",
          title: "Vérification impossible !",
          message: errorMessage,
        });
        return;
      }

      try {
        const d = await api("/auth/email/verify/", {
          method: "POST",
          auth: false,
          body: { token },
        });

        if (!cancelled) {
          const successMessage =
            d.detail || "Votre adresse e-mail a été vérifiée.";

          setStatus("success");
          setMessage(successMessage);

          notify({
            type: "success",
            title: "Adresse e-mail vérifiée !",
            message: successMessage,
          });
        }
      } catch (err) {
        if (!cancelled) {
          const errorMessage =
            err.message || "Le lien de vérification est invalide ou expiré.";

          setStatus("error");
          setMessage(errorMessage);

          notify({
            type: "error",
            title: "Vérification impossible !",
            message: errorMessage,
          });
        }
      }
    };

    verify();

    return () => {
      cancelled = true;
    };
  }, [token, notify]);

  return (
    <AuthLayout
      eyebrow="VÉRIFICATION DE L'ADRESSE"
      title="Confirmation de votre e-mail"
      description="Nous vérifions le lien de confirmation associé à votre compte."
      footer={
        <>
          Besoin d'aide ?
          {" "}<Link to="/login">Retour à la connexion</Link>
        </>
      }
    >
      <div
        className={`form-alert ${
          status === "success"
            ? "success"
            : status === "error"
              ? "error"
              : ""
        }`}
      >
        {status === "loading" && <span>Vérification en cours...</span>}
        {status !== "loading" && (
          <strong>
            {status === "success"
              ? "Vérification réussie"
              : "Vérification impossible"}
          </strong>
        )}
        <p>{message}</p>
      </div>

      {status === "success" && (
        <Link className="auth-submit auth-action-link" to="/login">
          Se connecter <span>→</span>
        </Link>
      )}

      {status === "error" && (
        <Link className="auth-submit auth-action-link" to="/forgot-password">
          Retour à la récupération <span>→</span>
        </Link>
      )}
    </AuthLayout>
  );
}
