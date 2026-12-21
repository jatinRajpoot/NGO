import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import PageHero from '../components/PageHero';
import ProjectGallery from '../components/ProjectGallery';
import PublicProjectTracker from '../components/PublicProjectTracker';
import { listProjects } from '../lib/operations-store';
import { projects } from '../data/site-data';

export const revalidate = 60;

export const metadata = {
  title: 'Projects | GSDD Foundation',
  description: 'Active & upcoming community projects by GSDD Foundation — Digital Literacy & Cyber Awareness, Women’s Skills & Livelihoods, the Swasthya Suraksha Health Card Mission, and Public Services & Rural Health Awareness across Araria, Bihar.',
  alternates: { canonical: '/projects/' },
};

// Confident, grounded programme copy keyed by the site-data project slug.
// Status pills shown on every card; the tracker below carries live budgets.
const PROGRAMME_COPY = {
  'digital-literacy-and-cyber-awareness': {
    title: 'Digital Literacy & Cyber Awareness',
    status: 'Active Project',
    objective: 'Free computer basics, safe internet use and government-portal guidance camps for students, youth and first-time smartphone users across Araria district.',
  },
  'womens-skills-and-livelihoods': {
    title: 'Women’s Skills & Livelihoods',
    status: 'Active Project',
    objective: 'Tailoring, vocational training and self-help group support that helps women build practical incomes and greater self-reliance.',
  },
  'health-and-hygiene-awareness': {
    title: 'Swasthya Suraksha Health Card Mission',
    status: 'Active Project',
    objective: 'The foundation’s flagship health mission — affordable Swasthya Suraksha Health Cards backed by a partner hospital, clinic and pharmacy network, plus preventive health and hygiene awareness.',
  },
  'public-services-awareness': {
    title: 'Public Services & Rural Health Awareness',
    status: 'Upcoming Project',
    objective: 'Village-level guidance on government welfare schemes, public services and rural preventive healthcare, delivered with district and block coordinators.',
  },
};

// Round 6A: 100% unique page photography — hero and each of the four
// programme cards use a distinct verified photo, never reused on this page.
const CARD_IMAGE_BY_SLUG = {
  'digital-literacy-and-cyber-awareness': '/images/computer-lab.jpg',
  'womens-skills-and-livelihoods': '/media/women-workshop.jpg',
  'health-and-hygiene-awareness': '/media/community-health.jpg',
  'public-services-awareness': '/media/community-gathering.jpg',
};

export default async function ProjectsPage() {
  const opsProjects = await listProjects({ tab: 'all' });

  return <>
    <PageHero eyebrow="Projects" title="Active & Upcoming Community Projects." description="From digital literacy camps and women’s livelihood training to the Swasthya Suraksha Health Card Mission, GSDD Foundation projects bring practical skills, health security and public-services awareness to communities across Araria, Bihar." image="/media/community-learning.jpg" imageAlt="Community learners gathered in a classroom session" actionLabel="Discuss a partnership" actionHref="/get-involved#partnerships" />
    <section className="section-pad projects-section">
      <div className="container">
        <div className="section-heading section-heading-row"><div><p className="eyebrow"><span /> Our programmes</p><h2>From awareness to practical support.</h2></div><p>Four foundation programmes — digital inclusion, women’s livelihoods, community health security and public-services awareness — tracked live below with budgets and expenditure.</p></div>
        <div className="projects-grid" style={{ alignItems: 'stretch' }}>
          {projects.map((project) => {
            const programme = PROGRAMME_COPY[project.slug] || {
              title: project.title,
              status: 'Active Project',
              objective: project.objective.replace(/^A concept for\s*/i, ''),
            };
            const isUpcoming = programme.status === 'Upcoming Project';
            const cardImage = CARD_IMAGE_BY_SLUG[project.slug] || project.image;
            const cardImageStyle = { objectFit: 'cover' };
            return <article className="project-card" key={project.number} style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <div className="project-card-image"><Image src={cardImage} alt={programme.title} fill sizes="(max-width: 700px) 100vw, 50vw" style={cardImageStyle} /><span className="project-number">{project.number}</span><span className="project-status" style={isUpcoming ? { color: '#075985', background: 'rgba(224,242,254,.95)' } : { color: '#14532d', background: 'rgba(220,252,231,.95)' }}>{programme.status}</span></div>
            <div className="project-card-copy" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}><span className="project-area">{project.area}</span><h3>{programme.title}</h3><p style={{ flex: 1 }}>{programme.objective}</p><Link className="text-link" href={`/projects/${project.slug}/`}>View programme details <ArrowRight size={15} aria-hidden="true" /></Link></div>
          </article>;
          })}
        </div>
      </div>
    </section>
    <section className="section-pad">
      <div className="container">
        <PublicProjectTracker initialProjects={opsProjects} />
      </div>
    </section>
    <section className="section-pad gallery-section">
      <div className="container">
        <div className="section-heading section-heading-row"><div><p className="eyebrow"><span /> Moments of transformation</p><h2>Focus areas in pictures.</h2></div><p>Browse community moments by programme theme, then follow official channels for GSDD Foundation updates.</p></div>
        <ProjectGallery />
        <div className="gallery-social-links"><a href="https://www.youtube.com/@gsddfoundation" target="_blank" rel="noopener noreferrer">Official YouTube updates <ArrowRight size={15} aria-hidden="true" /></a><a href="https://www.instagram.com/gsddfoundation" target="_blank" rel="noopener noreferrer">Official Instagram <ArrowRight size={15} aria-hidden="true" /></a></div>
      </div>
    </section>
  </>;
}
