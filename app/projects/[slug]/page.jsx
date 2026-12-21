import Link from 'next/link';
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react';
import { notFound } from 'next/navigation';
import PageHero from '../../components/PageHero';
import { projects } from '../../data/site-data';

export function generateStaticParams() {
  return projects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);
  return {
    title: project ? `${project.title} | GSDD Foundation` : 'Programme not found | GSDD Foundation',
    description: project?.objective || 'Community initiative by GSDD Foundation.',
  };
}

export default async function ProjectDetailPage({ params }) {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);

  if (!project) notFound();

  return (
    <>
      <PageHero
        eyebrow="Active Community Programme"
        title={project.title}
        description={project.objective}
        image={project.image}
        imageAlt={project.title}
        actionLabel={project.cta}
        actionHref="/get-involved/#partnerships"
      />
      <section className="section-pad project-detail-section">
        <div className="container project-detail-layout">
          <div className="project-detail-main">
            <p className="eyebrow"><span /> {project.area}</p>
            <h2>Programme overview</h2>
            <p>{project.objective}</p>
            <p>
              Delivered across Raniganj, Araria, and partner districts in Bihar with grassroots coordinators,
              community volunteers, and transparent 80G / 12A project reporting.
            </p>
            <Link className="text-link" href="/projects/">
              <ArrowLeft size={15} aria-hidden="true" /> Back to projects
            </Link>
          </div>
          <aside className="project-detail-facts" aria-label="Programme summary">
            <span className="project-detail-status">Active Programme</span>
            <h3>Programme Snapshot</h3>
            <p><MapPin size={16} aria-hidden="true" /> Raniganj, Araria &amp; Partner Districts, Bihar</p>
            <dl>
              <div><dt>Focus Area</dt><dd>{project.area}</dd></div>
              <div><dt>Governance</dt><dd>Section 8 · 12A &amp; 80G Registered</dd></div>
              <div><dt>Participation</dt><dd>Open to Volunteers, Partners &amp; CSR</dd></div>
            </dl>
            <div style={{ display: 'grid', gap: 10, marginTop: 14 }}>
              <Link className="button button-donate" href="/donate/">
                Support this programme <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link className="button button-outline-blue" href="/healthcard/">
                Swasthya Suraksha Health Card <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
