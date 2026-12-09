import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

export default function PublicHome() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api("/publications/public/", { auth: false })
      .then((data) => { if (active) setItems(Array.isArray(data) ? data : data.results || []); })
      .catch((err) => { if (active) setError(err.message || "Les publications ne sont pas disponibles pour le moment."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <main className="public-home">
      <header className="public-nav">
        <Link className="public-brand" to="/"><span className="public-brand-mark">E</span><span><strong>E.C.A.R.T</strong><small>Plateforme de gestion</small></span></Link>
        <Link className="public-login-button" to="/login">Se connecter <span aria-hidden="true">→</span></Link>
      </header>

      <section className="public-hero">
        <div className="public-hero-copy">
          <span className="public-eyebrow">ESPACE D'INFORMATION E.C.A.R.T</span>
          <h1>Les actualités et publications de nos organisations.</h1>
          <p>Retrouvez ici les annonces, actualités et informations partagées par les organisations présentes sur la plateforme E.C.A.R.T.</p>
          <a href="#publications" className="public-hero-link">Découvrir les publications <span aria-hidden="true">↓</span></a>
        </div>
        <div className="public-hero-art" aria-hidden="true"><span>EC</span><i>✦</i><b>INFORMER · PARTAGER · CONNECTER</b></div>
      </section>

      <section className="public-feed" id="publications">
        <div className="public-feed-heading"><div><span className="public-eyebrow">ACTUALITÉS</span><h2>Dernières publications</h2><p>Contenus publiés par les organisations E.C.A.R.T.</p></div><span className="public-feed-count">{items.length} publication(s)</span></div>
        {loading ? <div className="public-state">Chargement des publications…</div> : error ? <div className="public-state public-state-error">{error}</div> : !items.length ? (
          <div className="public-empty"><span>✦</span><h3>Aucune publication pour le moment</h3><p>Les nouvelles publications des organisations apparaîtront ici dès leur mise en ligne.</p></div>
        ) : (
          <div className="public-publication-grid">
            {items.map((item) => <Link className="public-publication-card" key={item.id} to={"/publications/" + item.id}>
              {item.image_url ? <img className="public-publication-image" src={item.image_url} alt="" loading="lazy" /> : <div className="public-publication-placeholder"><span>E.C.A.R.T</span></div>}
              <div className="public-publication-body">
                <div className="public-publication-meta"><span>{item.organization_name}</span>{item.category && <span>{item.category}</span>}</div>
                <h3>{item.title}</h3>
                <p>{item.excerpt || item.content}</p>
                <time dateTime={item.published_at}>{formatDate(item.published_at)}</time>
              </div>
            </Link>)}
          </div>
        )}
      </section>
      <footer className="public-footer"><Link className="public-brand" to="/"><span className="public-brand-mark">E</span><span><strong>E.C.A.R.T</strong><small>Plateforme de gestion</small></span></Link><span>© {new Date().getFullYear()} E.C.A.R.T. Tous droits réservés.</span><Link to="/login">Accès à la plateforme</Link></footer>
    </main>
  );
}
