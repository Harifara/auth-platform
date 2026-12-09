export default function PublicationBlocks({ item }) {
  return (item?.media_blocks || []).map((block, index) => {
    const type = block.type || "image";
    if (type === "text" || type === "quote") {
      return type === "quote" ? (
        <blockquote className="public-editorial-quote" key={index}>
          <p>{block.text || block.caption}</p>
          {block.attribution && <cite>{block.attribution}</cite>}
        </blockquote>
      ) : (
        <section className="public-editorial-text" key={index}>
          {block.heading && <h2>{block.heading}</h2>}
          <p>{block.text || block.caption}</p>
        </section>
      );
    }
    if (type === "gallery" || type === "carousel" || type === "mosaic" || Array.isArray(block.images)) {
      const photos = block.images || [];
      const layout = block.layout || (type === "carousel" ? "carousel" : type === "mosaic" ? "mosaic" : "grid");
      const carousel = layout === "carousel";
      const tile = (photo, photoIndex, duplicate = false) => (
        <figure className="public-gallery-tile" key={(duplicate ? "copy-" : "") + photoIndex}>
          <img src={photo.image_url} alt={photo.caption || block.caption || item.title} loading="lazy" />
          {photo.caption && <figcaption className={block.caption_position === "overlay" ? "public-tile-overlay" : "public-tile-caption"}>{photo.caption}</figcaption>}
        </figure>
      );
      return (
        <section key={index} className={`public-gallery-block public-gallery-block--${layout} public-gallery-block--size-${block.image_size || "full"} public-gallery-block--align-${block.image_position || "center"} public-gallery-block--caption-${block.caption_position || "bottom"} ${block.autoplay && carousel ? "is-autoplay" : ""}`}>
          {block.overlay_text && <div className={`public-gallery-overlay public-overlay--${block.overlay_position || "bottom-left"} ${block.overlay_x != null || block.overlay_y != null ? "public-overlay-custom" : ""} public-overlay-color--${block.overlay_color || "light"} public-overlay-bg--${block.overlay_background || "dark"}`} style={{ "--overlay-x": block.overlay_x ?? 22, "--overlay-y": block.overlay_y ?? 82 }}><span>{block.overlay_text}</span></div>}
          <div className={`public-gallery-track public-gallery-track--${layout}`} style={{ "--gallery-columns": block.columns || 3 }} dir={block.direction === "rtl" ? "rtl" : "ltr"}>
            {photos.map((photo, photoIndex) => tile(photo, photoIndex))}
            {block.autoplay && carousel && photos.map((photo, photoIndex) => tile(photo, photoIndex, true))}
          </div>
          {block.caption && block.caption_position !== "overlay" && <p className="public-gallery-caption">{block.caption}</p>}
          {block.caption && block.caption_position === "overlay" && !block.overlay_text && <div className={`public-gallery-overlay public-overlay--${block.overlay_position || "bottom-left"} ${block.overlay_x != null || block.overlay_y != null ? "public-overlay-custom" : ""} public-overlay-color--${block.overlay_color || "light"} public-overlay-bg--${block.overlay_background || "dark"}`} style={{ "--overlay-x": block.overlay_x ?? 22, "--overlay-y": block.overlay_y ?? 82 }}><span>{block.caption}</span></div>}
        </section>
      );
    }
    const overlay = block.caption_position === "overlay" || type === "overlay" || type === "banner";
    return (
      <figure key={index} className={`public-media-block public-media-block--${block.image_size || "large"} public-media-block--align-${block.image_position || "center"} public-media-block--caption-${overlay ? "overlay" : block.caption_position || "bottom"} ${overlay ? "public-media-block--overlay" : ""}`}>
        {block.image_url && <img src={block.image_url} alt={block.caption || block.overlay_text || item.title} loading="lazy" />}
        {overlay && (block.overlay_text || block.caption) && <figcaption className={`public-photo-overlay public-overlay--${block.overlay_position || "bottom-left"} ${block.overlay_x != null || block.overlay_y != null ? "public-overlay-custom" : ""} public-overlay-color--${block.overlay_color || "light"} public-overlay-bg--${block.overlay_background || "dark"} public-overlay-align--${block.overlay_align || "left"}`} style={{ "--overlay-x": block.overlay_x ?? 22, "--overlay-y": block.overlay_y ?? 82 }}>{block.overlay_text || block.caption}</figcaption>}
        {!overlay && block.caption && <figcaption>{block.caption}</figcaption>}
      </figure>
    );
  });
}
