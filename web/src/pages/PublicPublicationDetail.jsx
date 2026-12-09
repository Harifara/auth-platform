import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";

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
      <header className="public-nav"><Link className="public-brand" to="/"><span className="public-brand-mark">E</span><span><strong>E.C.A.R.T</strong><small>Plateforme de gestion</small></span></Link><Link className="public-login-button" to="/login">Se connecter <span aria-hidden="true">→</span></Link></header>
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
            {(item.media_blocks || []).map((block, index) => {
              if (block.type === "gallery" || block.type === "carousel" || Array.isArray(block.images)) {
                const photos = block.images || [];
                const tiles = (duplicate = false) => photos.map((photo, photoIndex) => <img key={(duplicate ? "copy-" : "") + photoIndex} src={photo.image_url} alt={photo.caption || block.caption || item.title} loading="lazy" />);
                return <section key={index} className={`public-gallery-block public-gallery-block--${block.layout || block.type || "grid"} public-gallery-block--size-${block.image_size || "full"} public-gallery-block--align-${block.image_position || "center"} public-gallery-block--caption-${block.caption_position || "bottom"} ${block.autoplay ? "is-autoplay" : ""}`}>
                  <div className={`public-gallery-track ${block.layout === "carousel" || block.type === "carousel" ? "public-gallery-track--carousel" : "public-gallery-track--grid"}`} style={{ "--gallery-columns": block.columns || 3 }} dir={block.direction === "rtl" ? "rtl" : "ltr"}>
                    {tiles()}
                    {block.autoplay && (block.layout === "carousel" || block.type === "carousel") && <>{tiles(true)}</>}
                  </div>
                  {block.caption && <p className="public-gallery-caption">{block.caption}</p>}
                </section>;
              }
              return <figure className={`public-media-block public-media-block--${block.image_size || "large"} public-media-block--align-${block.image_position || "center"} public-media-block--caption-${block.caption_position || "bottom"}`} key={index}>{block.caption && (block.caption_position === "top" || block.caption_position === "left") && <figcaption>{block.caption}</figcaption>}{block.image_url && <img src={block.image_url} alt={block.caption || item.title} loading="lazy" />}{block.caption && (block.caption_position === "bottom" || block.caption_position === "right" || !block.caption_position) && <figcaption>{block.caption}</figcaption>}</figure>;
            })}
          </div>
        </article>}
      </section>
      <footer className="public-footer"><Link className="public-brand" to="/"><span className="public-brand-mark">E</span><span><strong>E.C.A.R.T</strong><small>Plateforme de gestion</small></span></Link><span>© {new Date().getFullYear()} E.C.A.R.T. Tous droits réservés.</span><Link to="/login">Accès à la plateforme</Link></footer>
    </main>
  );
}
