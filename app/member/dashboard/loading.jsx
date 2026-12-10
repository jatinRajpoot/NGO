// Member portal route loading state. Server Component (no hooks).
export default function Loading() {
  return (
    <section className="section-pad public-listing-section" aria-busy="true">
      <div className="container">
        <div className="empty-state" role="status">
          <p className="eyebrow">
            <span aria-hidden="true" /> Member portal
          </p>
          <h1>Loading your member portal…</h1>
          <p className="empty-state-description">Please wait while your membership details load.</p>
        </div>
      </div>
    </section>
  );
}
