import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";
import PublicationBlocks from "../components/PublicationBlocks.jsx";

export default function PublicPublicationDetail() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api("/publications/public/" + id + "/", { auth: false })
      .then((data) => { if (active) setItem(data); })
      .catch((err) => { if (active) setError(err.message || "Cette publication est introuvable."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  return (
    <main className="public-home">
      <header className="public-nav"><Link className="public-brand" to="/"><img className="public-brand-logo" src="/ecart-logo.png" alt="Logo ECART" /><span><strong>E.C.A.R.T</strong><small>Plateforme de gestion</small></span></Link><Link className="public-login-button" to="/login">Se connecter <span aria-hidden="true">→</span></Link></header>
      <section className="public-detail-wrap">
        <Link to="/" className="public-back-link">← Retour aux publications</Link>
        {loading ? <div className="public-state">Chargement…</div> : error ? <div className="public-state public-state-error">{error}</div> : item && <article className="public-detail">
          {item.image_url && <img className="public-detail-image" src={item.image_url} alt="" />}
          <div className="public-detail-copy">
            <div className="public-publication-meta"><span>{item.organization_name}</span>{item.category && <span>{item.category}</span>}</div>
            <h1>{item.title}</h1>
            <time>{item.published_at ? new Date(item.published_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : ""}</time>
            {item.excerpt && <p className="public-detail-excerpt">{item.excerpt}</p>}
            <div className="public-detail-content">{item.content}</div>
            <PublicationBlocks item={item} />
          </div>
        </article>}
      </section>
      <footer className="public-footer"><Link className="public-brand" to="/"><img className="public-brand-logo" src="/ecart-logo.png" alt="Logo ECART" /><span><strong>E.C.A.R.T</strong><small>Plateforme de gestion</small></span></Link><span>© {new Date().getFullYear()} E.C.A.R.T. Tous droits réservés.</span><Link to="/login">Accès à la plateforme</Link></footer>
    </main>
  );
}
