// Leaf loading state for the photo gallery (does not wrap server-redirect or 404 routes).
export default function Loading() {
  return (
    <section className="section-pad public-listing-section" aria-busy="true">
      <div className="container">
        <div className="empty-state" role="status">
          <p className="eyebrow">
            <span aria-hidden="true" /> Photo Gallery
          </p>
          <h1>Loading gallery photos…</h1>
          <p className="empty-state-description">Please wait while the gallery loads.</p>
        </div>
      </div>
    </section>
  );
}
