import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

const formatDate = (value) => value ? new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";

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

  const latest = items[0];
  const older = items.slice(1);
  const renderMedia = (item) => (item.media_blocks || []).map((block, index) => <figure className="public-media-block" key={index}>{block.image_url && <img src={block.image_url} alt={block.caption || item.title} loading="lazy" />}{block.caption && <figcaption>{block.caption}</figcaption>}</figure>);

  return (
    <main className="public-home">
      <header className="public-nav">
        <Link className="public-brand" to="/"><span className="public-brand-mark">E</span><span><strong>E.C.A.R.T</strong><small>Plateforme de gestion</small></span></Link>
        <Link className="public-login-button" to="/login">Se connecter <span aria-hidden="true">→</span></Link>
      </header>

      <section className="public-latest-wrap">
        {loading ? <div className="public-state">Chargement de la publication la plus récente…</div> :
          error ? <div className="public-state public-state-error">{error}</div> :
          !latest ? <div className="public-empty"><h2>Aucune publication pour le moment</h2><p>Les publications apparaîtront ici dès qu'une organisation en publiera une.</p></div> :
          <article className="public-latest">
            <div className="public-latest-heading">
              <div className="public-publication-meta"><span>{latest.organization_name}</span>{latest.category && <span>{latest.category}</span>}</div>
              <time>{formatDate(latest.published_at)}</time>
            </div>
            <h1>{latest.title}</h1>
            {latest.excerpt && <p className="public-latest-excerpt">{latest.excerpt}</p>}
            {latest.image_url && <img className="public-latest-cover" src={latest.image_url} alt={latest.title} />}
            <div className="public-featured-content">{latest.content}</div>
            {renderMedia(latest)}
            <Link className="public-read-more" to={"/publications/" + latest.id}>Lire la publication complète →</Link>
          </article>
        }
      </section>

      {!loading && older.length > 0 && <section className="public-older">
        <div className="public-feed-heading"><div><span className="public-eyebrow">ARCHIVES</span><h2>Publications précédentes</h2></div><span className="public-feed-count">{older.length}</span></div>
        <div className="public-publication-grid">
          {older.map((item) => <Link className="public-publication-card" key={item.id} to={"/publications/" + item.id}>
            {item.image_url ? <img className="public-publication-image" src={item.image_url} alt="" loading="lazy" /> : <div className="public-publication-placeholder"><span>E.C.A.R.T</span></div>}
            <div className="public-publication-body">
              <div className="public-publication-meta"><span>{item.organization_name}</span>{item.category && <span>{item.category}</span>}</div>
              <h3>{item.title}</h3><p>{item.excerpt || item.content}</p><time>{formatDate(item.published_at)}</time>
            </div>
          </Link>)}
        </div>
      </section>}

      <footer className="public-footer"><Link className="public-brand" to="/"><span className="public-brand-mark">E</span><span><strong>E.C.A.R.T</strong><small>Plateforme de gestion</small></span></Link><span>© {new Date().getFullYear()} E.C.A.R.T. Tous droits réservés.</span><Link to="/login">Accès à la plateforme</Link></footer>
    </main>
  );
}
