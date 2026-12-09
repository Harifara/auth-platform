import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import "../public-site.css";

const formatDate = (value) => value ? new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";

const fieldPhotos = [
  {
    src: "https://sites.google.com/sitesv-images-rt/APXyLQcL7Q8x4GeU1F4j6_lWRygYFfmUN8kTA6iFsKu_1-EGhoXJDA0nARNFPH9-HXAtTeREUNb-hbM3Uy3xPdPGMwScBGmgsihFqeF8Twu5tSOXLqoOaSketKL1BAEtLdxOMzhUKMSHWxsGf8E4puXIMlqC2H1Rzk0AdMmJPW7ls6JolikzP2RekeFva08B8qy94F-371xlWsXNjGfpw60SgRPe333EtJhh6M43_omv=w1280",
    caption: "Reboisement et conservation des ressources naturelles dans la région de l’Androy.",
    alt: "Activité de reboisement dans le Sud de Madagascar"
  },
  {
    src: "https://sites.google.com/sitesv-images-rt/APXyLQeDSjkLN3s8pT2Qzo2t_AEJTdJDUTnbsiL_wR76L83zxsadt6F9600_3Fs2uPOkAVlUD_qEJKDcIplddNX0MEb5rL7nRuLSTLKeziTNxQONHnNMxKnN_KOTq7yKpUhpfrM0v4Aideg1lbRTVxmfXbfaj5tm2lUdE71Aidd2RWy01WrtQnRxTMH97WsuweDVXRPhOuPv3MRQDc4ChUWr3SoUFFs4TQVQNYvvWh49AHw=w1280",
    caption: "Mise en œuvre des programmes de transfert monétaire au bénéfice des communautés.",
    alt: "Activité de transfert monétaire"
  },
  {
    src: "https://sites.google.com/sitesv-images-rt/APXyLQdJJIunjlWHauKvCk1d31c4baOa2NMPlBp-p3ad8utpLlD-8AlL_kjKuUKNc7LTTUspo5-1Yw5ofosNeDsLrKQIzumnEXrTbrILsz0ZSkw4RmzYrNypS19y6L_91k87t-DnmKRX-KQRBk8eVP0DLuZQKmTRFs-lTfkiL4_lfpbE06iT9HqujIqAtvSW8kSJ_3sfvlBLLZnUt6kXvZjTaTEcyWSASs43Vi5a-3HcsLM=w1280",
    caption: "Renforcement des capacités des structures locales et régionales.",
    alt: "Formation et accompagnement de structures locales"
  },
  {
    src: "https://sites.google.com/sitesv-images-rt/APXyLQdHvzfN1VF01OpIM4798O6WgHA4UWaOFlGlhw_vBY5OwyTLFXF_DmUozB3e-WZPdjgXskgpq8yJLSuOfeS0EHRwwbQNg7VTbLtzuYUJBxuF-XNmKn76JGz61RrqijyFmOuz92xdv174d06TvfsclvaxLPLTiK02uiyiGsu57Eaq3ywcM8ttkTI0TNp7gl3HHnh0B5VU_3Jxy8zQCYRkORJEpxXg0v6bMsfp6RD_Uec=w1280",
    caption: "Accompagnement rural et autonomisation économique des femmes.",
    alt: "Accompagnement des femmes en milieu rural"
  },
  {
    src: "https://sites.google.com/sitesv-images-rt/APXyLQeMdDK8zVSKlN9l7DxPqvWs8H53wEh817AsDF8KzyN0HcBUzwMRK6PSwk1SHEm7ZNf0f7NO57Tz780Llvtmbdu6ZrUI2UmZOioePfHYfAI2KegvTF9bmR2xbyUUBVb68_MGcICce4lZsC4Q_mZgRUfnl_Y-4sHy8fDnXd67uX46tf8oDmV73cjtn7fVgMCy723Z0GI6xwcFWcrrpXY5XB1iUqI5GtjFufPpZZPN_nU=w1280",
    caption: "Préparation des équipes d’agents enregistreurs pour les interventions de terrain.",
    alt: "Préparation d'une équipe d'agents de terrain"
  },
  {
    src: "https://sites.google.com/sitesv-images-rt/APXyLQcZA9x0b9D_ijkADCEK7bO9qr1FnaE1u5seTe81edbqa2da-EqHEiEVVGnLH6foGMOgwEIGhwrLjk8sHiZZLuDyGIXPegRbc-Doyz5WDugXW0njasKEJwHIslM5WB9-ar2yC9FbWLY4RPfqsF9OHZHCJCnyd60fKBR1giv_R12umXozk2UW7KnhEZBu1LgTSkDU1STth0m5f2fvdTO5lVDvV_LBF6LW9kUgIQQX=w1280",
    caption: "Collecte de données dans la région Sud de Madagascar.",
    alt: "Collecte de données sur le terrain"
  }
];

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
  const renderMedia = (item) => (item.media_blocks || []).map((block, index) => {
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
  });

  return (
    <main className="public-home">
      <header className="public-nav">
        <Link className="public-brand" to="/">
          <span className="public-brand-mark">E</span>
          <span><strong>E.C.A.R.T</strong><small>Association de développement</small></span>
        </Link>
        <nav className="public-nav-links" aria-label="Navigation principale">
          <a href="#mission">Notre mission</a>
          <a href="#actions">Nos actions</a>
          <a href="#galerie">Galerie</a>
          <a href="#contact">Contact</a>
        </nav>
        <Link className="public-login-button" to="/login">Espace membre <span aria-hidden="true">→</span></Link>
      </header>

      <section className="public-latest-wrap" id="actualites" aria-label="Dernière publication">
        {loading ? <div className="public-state">Chargement de la publication la plus récente…</div> :
          error ? <div className="public-state public-state-error">{error}</div> :
          !latest ? <div className="public-empty"><h2>Aucune publication pour le moment</h2><p>Les actualités et réalisations de l’association seront présentées ici.</p></div> :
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

      {!loading && older.length > 0 && <section className="public-older" id="archives">
        <div className="public-feed-heading"><div><span className="public-eyebrow">ACTUALITÉS</span><h2>Publications précédentes</h2></div><span className="public-feed-count">{older.length}</span></div>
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

      <section className="public-org-section" id="mission">
        <div className="public-mission">
          <div className="public-mission-copy">
            <span className="public-org-eyebrow">E.C.A.R.T · TSIHOMBE</span>
            <div className="public-org-heading">
              <h2>Notre mission</h2>
              <p>Contribuer au développement durable et solidaire des communautés vulnérables dans le Sud de Madagascar.</p>
            </div>
            <p>En tant qu’association de terrain, nous mettons en œuvre des projets confiés par nos partenaires institutionnels, les ONG et les bailleurs, dans les domaines de l’environnement, du soutien social et de la nutrition.</p>
            <p>Nous intervenons comme structure exécutante ou consultante. Notre équipe assure la coordination, le suivi, la collecte de données et la mobilisation communautaire, avec des actions concrètes adaptées aux réalités locales.</p>
            <div className="public-mission-quote">« Voir loin et viser plus haut »</div>
          </div>
          <img className="public-mission-photo" src={fieldPhotos[5].src} alt={fieldPhotos[5].alt} loading="lazy" />
        </div>
      </section>

      <section className="public-org-section" id="actions">
        <div className="public-org-heading">
          <span className="public-org-eyebrow">Nos domaines d’intervention</span>
          <h2>Agir avec les communautés, au plus près du terrain</h2>
          <p>Nous accompagnons les populations et les structures locales à travers des programmes adaptés aux besoins de chaque territoire.</p>
        </div>
        <div className="public-domain-grid">
          <article className="public-domain-card"><span className="public-domain-number">01</span><h3>Conservation de l’environnement</h3><p>Appui aux initiatives de reboisement, de préservation des ressources naturelles et de conservation dans le Sud.</p></article>
          <article className="public-domain-card"><span className="public-domain-number">02</span><h3>Transfert monétaire</h3><p>Mise en œuvre et supervision de programmes de protection sociale pour renforcer la résilience des ménages bénéficiaires.</p></article>
          <article className="public-domain-card"><span className="public-domain-number">03</span><h3>Renforcement des capacités</h3><p>Formation et accompagnement des comités et structures locales pour soutenir le développement socioéconomique.</p></article>
          <article className="public-domain-card"><span className="public-domain-number">04</span><h3>Accompagnement rural</h3><p>Appui aux producteurs et aux groupes communautaires, notamment en agriculture durable et en autonomisation économique.</p></article>
        </div>
        <div className="public-partners"><strong>Partenariats et projets :</strong> nos interventions présentées comprennent notamment des collaborations avec la Fondation TANY MEVA et le projet MIONJO, le FID ainsi que des programmes soutenus par la Banque mondiale.</div>
      </section>

      <section className="public-org-section" id="galerie">
        <div className="public-org-heading">
          <span className="public-org-eyebrow">Sur le terrain</span>
          <h2>Nos équipes en action</h2>
          <p>Quelques images des activités, des équipes et des communautés accompagnées par l’association.</p>
        </div>
        <div className="public-gallery-grid">
          {fieldPhotos.map((photo) => <figure className="public-gallery-item" key={photo.src}><img src={photo.src} alt={photo.alt} loading="lazy" /><figcaption>{photo.caption}</figcaption></figure>)}
        </div>
      </section>

      <section className="public-org-section" id="contact">
        <div className="public-contact">
          <div><span className="public-org-eyebrow">Échangeons</span><h2>Une question ou un partenariat ?</h2><p>L’équipe de l’association ECAR Tsihombe se fera un plaisir de vous répondre.</p></div>
          <div className="public-contact-links">
            <a href="mailto:ecarmada4@gmail.com">ecarmada4@gmail.com</a>
            <a href="tel:+261348089301">034 80 893 01</a>
            <span>Ambovombe, région Androy · Madagascar</span>
            <a href="https://www.facebook.com/profile.php?id=61571445054245" target="_blank" rel="noreferrer">Suivre notre page Facebook ↗</a>
          </div>
        </div>
      </section>

      <footer className="public-footer">
        <Link className="public-brand" to="/"><span className="public-brand-mark">E</span><span><strong>E.C.A.R.T</strong><small>Association de développement</small></span></Link>
        <span>© {new Date().getFullYear()} E.C.A.R.T. Tous droits réservés.</span>
        <Link to="/login">Accès à la plateforme</Link>
      </footer>
    </main>
  );
}
