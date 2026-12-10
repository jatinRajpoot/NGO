// Leaf loading state for the donation page.
export default function Loading() {
  return (
    <section className="section-pad public-listing-section" aria-busy="true">
      <div className="container">
        <div className="empty-state" role="status">
          <p className="eyebrow">
            <span aria-hidden="true" /> Support GSDD Foundation
          </p>
          <h1>Loading donation options…</h1>
          <p className="empty-state-description">Please wait while donation details load.</p>
        </div>
      </div>
    </section>
  );
}
