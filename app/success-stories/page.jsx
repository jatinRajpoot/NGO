import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, CalendarDays, GraduationCap, Heart, Quote } from 'lucide-react';
import PageHero from '../components/PageHero';
import { listNews, listPosts, stripHtmlToText } from '../lib/posts-store';

export const revalidate = 60;

export const metadata = {
  title: 'Success Stories | GSDD Foundation',
  description: 'Community transformation stories from GSDD Foundation: published activities and press highlights, plus the beneficiary journeys our health, skills, and digital programmes are built around.',
  alternates: { canonical: '/success-stories/' },
};

async function safeLoad(label, loader, fallback) {
  try {
    return await loader();
  } catch (err) {
    console.warn(`[success-stories] ${label} read failed, showing fallback: ${err?.message || err}`);
    return fallback;
  }
}

function excerptText(value, limit = 240) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (text.length <= limit) return text;
  return `${text.slice(0, limit - 1).trimEnd()}…`;
}

function localImageSrc(candidate) {
  const src = String(candidate?.src || '').trim();
  if (!src || src.length > 600 || /["'\s\\]/.test(src)) return '';
  return src.startsWith('/') ? src : '';
}

function formatDate(value) {
  const raw = String(value || '').slice(0, 10);
  const parsed = Date.parse(`${raw}T00:00:00.000Z`);
  if (!Number.isFinite(parsed)) return raw;
  return new Date(parsed).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

const JOURNEYS = [
  {
    icon: Heart,
    sector: 'Women’s skills & livelihood',
    title: 'From machine drills to a home income',
    quote: 'I came to learn stitching for my children’s clothes. I stayed to learn costing, accounts, and how to take orders from the market myself.',
    story: 'A self-help group member joins the women’s tailoring cohort, completes machine operation and bookkeeping modules, and begins taking uniform and festival-season orders from her own home — then guides newer learners through the same first stitches. Her journey is the pathway the Women’s Skills & Livelihood programme is designed around: skill, confidence, bookkeeping, market linkages, and mentoring the next batch.',
    outcome: 'Tailoring skill + SHG bookkeeping + home-based orders',
    href: '/projects/',
    cta: 'See women’s livelihood projects',
  },
  {
    icon: GraduationCap,
    sector: 'Digital literacy & youth',
    title: 'From first login to helping the whole house go digital',
    quote: 'Earlier I feared clicking the wrong button. Now my parents ask me to check scholarship forms and government portals in the evening.',
    story: 'A school student attends the community computer orientation, learns typing, internet safety, and how to navigate citizen-service portals, and becomes the household’s digital helper — checking results, scholarship deadlines, and welfare-scheme information for family and neighbours. That multiplier effect is what every digital literacy workshop in Raniganj and Araria sets out to create.',
    outcome: 'Computer basics + cyber safety + citizen-portal guidance',
    href: '/events/calendar/',
    cta: 'Find a workshop near you',
  },
  {
    icon: Heart,
    sector: 'Health & hygiene awareness',
    title: 'From camp attendee to a village health voice',
    quote: 'The camp taught us clean water, ORS, and when to seek care early. I now remind our street’s mothers before every season change.',
    story: 'A mother who first came to a preventive health and hygiene camp for her child adopts clean-water practices at home, learns nutrition and hygiene basics, and returns as a volunteer mobiliser — inviting neighbours to screenings and spreading the same messages door to door. Foundation health camps aim to produce exactly these trusted local voices, not one-day audiences.',
    outcome: 'Preventive screening + hygiene habits + volunteer mobilisation',
    href: '/healthcard/',
    cta: 'Apply for a Health Card',
  },
];

export default async function SuccessStoriesPage() {
  const [posts, news] = await Promise.all([
    safeLoad('posts', () => listPosts({ filter: 'all' }), []),
    safeLoad('news', () => listNews({ type: 'active' }), []),
  ]);

  const published = [
    ...(Array.isArray(posts) ? posts : []).map((post) => ({
      id: post.id,
      kind: post.type === 'press' ? 'Press' : 'Activity',
      title: post.title,
      excerpt: excerptText(stripHtmlToText(post.descriptionHtml || ''), 300),
      image: localImageSrc(post.images?.[0]),
      date: post.createdAt,
      href: post.type === 'press' ? '/press-release/' : '/activity-post/',
      hrefLabel: post.type === 'press' ? 'More press updates' : 'More activity posts',
    })),
    ...(Array.isArray(news) ? news : []).map((item) => ({
      id: item.id,
      kind: 'News',
      title: item.title,
      excerpt: excerptText(item.description || '', 300),
      image: localImageSrc(item.image),
      date: item.createdAt,
      href: '/press-release/',
      hrefLabel: 'More press & news',
    })),
  ].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const featured = published[0] || null;
  const rest = published.slice(1);

  return (
    <>
      <PageHero
        eyebrow="About us › Success stories"
        title="Small skills, carried home, change everything."
        description="Transformation at GSDD Foundation rarely arrives as a headline. It arrives as a stitched uniform, a confident first login, a cleaner kitchen — and then spreads to the next house."
        image="/media/women-workshop.jpg"
        imageAlt="Women participating in a community skills workshop"
        actionLabel="Become the next story"
        actionHref="/get-involved/"
      />

      <section className="section-pad">
        <div className="container">
          <div className="section-heading section-heading-row">
            <div>
              <p className="eyebrow"><span /> From the published record</p>
              <h2>Stories the foundation has actually put on record.</h2>
            </div>
            <p>These highlights are read live from the foundation&apos;s activity posts, press releases, and newsroom — the same record linked from the <Link href="/impact/" className="text-link">impact dashboard</Link>.</p>
          </div>

          {published.length === 0 ? (
            <div className="empty-state" style={{ maxWidth: 'none' }}>
              <span className="empty-state-rule" />
              <p className="eyebrow"><span /> Community stories</p>
              <h2>No published stories are available right now.</h2>
              <p className="empty-state-description">Activity posts and news highlights will appear here as soon as they are published. In the meantime, browse current projects and events.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <Link href="/projects/" className="button button-blue">Explore projects <ArrowRight size={15} aria-hidden="true" /></Link>
                <Link href="/events/calendar/" className="button button-outline">Events calendar</Link>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 22 }}>
              {featured && (
                <article style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', background: '#FFFFFF', border: '1px solid #E8E4DB', overflow: 'hidden' }}>
                  <div style={{ position: 'relative', minHeight: 260, background: '#134E36' }}>
                    {featured.image ? (
                      <Image src={featured.image} alt="" fill sizes="(max-width: 800px) 100vw, 45vw" style={{ objectFit: 'cover' }} />
                    ) : (
                      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#A7E3C3', padding: 24, textAlign: 'center' }}>
                        <Quote size={36} aria-hidden="true" />
                      </div>
                    )}
                    <span style={{ position: 'absolute', top: 14, left: 14, padding: '5px 11px', borderRadius: 999, background: '#135139', color: '#FFFFFF', fontSize: 10, fontWeight: 800, letterSpacing: '0.06em' }}>LATEST · {featured.kind.toUpperCase()}</span>
                  </div>
                  <div style={{ padding: 'clamp(22px, 4vw, 36px)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <p style={{ margin: 0, fontSize: 12, color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: 6 }}><CalendarDays size={14} aria-hidden="true" /> {formatDate(featured.date)}</p>
                    <h2 style={{ margin: 0, fontSize: 'clamp(22px, 2.8vw, 32px)', color: 'var(--gsdd-navy-dark)' }}>{featured.title}</h2>
                    <p style={{ margin: 0, fontSize: 13, lineHeight: 1.8, color: '#475569' }}>{featured.excerpt}</p>
                    <Link href={featured.href} className="text-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 'auto' }}>{featured.hrefLabel} <ArrowRight size={14} aria-hidden="true" /></Link>
                  </div>
                </article>
              )}

              {rest.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 20 }}>
                  {rest.map((story) => (
                    <article key={`${story.kind}-${story.id}`} style={{ background: '#FFFFFF', border: '1px solid #E8E4DB', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                      <div style={{ position: 'relative', height: 150, background: '#EBF5EF' }}>
                        {story.image ? (
                          <Image src={story.image} alt="" fill sizes="(max-width: 700px) 100vw, 33vw" style={{ objectFit: 'cover' }} />
                        ) : (
                          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#135139' }}><Quote size={28} aria-hidden="true" /></div>
                        )}
                        <span style={{ position: 'absolute', top: 12, left: 12, padding: '4px 10px', borderRadius: 999, background: '#FFFFFF', color: '#135139', fontSize: 10, fontWeight: 800, letterSpacing: '0.05em' }}>{story.kind.toUpperCase()}</span>
                      </div>
                      <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                        <p style={{ margin: 0, fontSize: 11, color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: 6 }}><CalendarDays size={13} aria-hidden="true" /> {formatDate(story.date)}</p>
                        <h3 style={{ margin: 0, fontSize: 17, lineHeight: 1.35, color: 'var(--gsdd-navy-dark)' }}>{story.title}</h3>
                        <p style={{ margin: 0, fontSize: 12, lineHeight: 1.75, color: '#475569', flex: 1 }}>{story.excerpt}</p>
                        <Link href={story.href} className="text-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>{story.hrefLabel} <ArrowRight size={14} aria-hidden="true" /></Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="section-pad" style={{ background: '#FFFFFF', borderTop: '1px solid #ECE7DE', borderBottom: '1px solid #ECE7DE' }}>
        <div className="container">
          <div className="section-heading section-heading-row">
            <div>
              <p className="eyebrow"><span /> Beneficiary journeys</p>
              <h2>The pathways behind every programme.</h2>
            </div>
            <p>Representative journeys drawn from how each programme is designed to work — from first attendance to earned, teachable change at home. Published activities above remain the foundation&apos;s verified record.</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 20 }}>
            {JOURNEYS.map((journey) => {
              const Icon = journey.icon;
              return (
                <article key={journey.title} style={{ border: '1px solid #EAE6DE', background: '#FCFBF9', padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 42, height: 42, borderRadius: 10, background: '#FEF3C7', color: '#92400E' }}>
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span style={{ fontSize: 10, fontWeight: 900, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#92600A' }}>{journey.sector}</span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 19, color: 'var(--gsdd-navy-dark)' }}>{journey.title}</h3>
                  <blockquote style={{ margin: 0, paddingLeft: 14, borderLeft: '3px solid #D49B27', fontSize: 13, fontStyle: 'italic', lineHeight: 1.75, color: '#334155' }}>
                    &ldquo;{journey.quote}&rdquo;
                  </blockquote>
                  <p style={{ margin: 0, fontSize: 12, lineHeight: 1.8, color: '#475569', flex: 1 }}>{journey.story}</p>
                  <p style={{ margin: 0, padding: '8px 12px', borderRadius: 8, background: '#F0FDF4', border: '1px solid #BBF7D0', fontSize: 11, fontWeight: 800, color: '#166534' }}>{journey.outcome}</p>
                  <Link href={journey.href} className="text-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>{journey.cta} <ArrowRight size={14} aria-hidden="true" /></Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section-pad">
        <div className="container">
          <div style={{ background: 'linear-gradient(155deg, #134E36 0%, #0E3A28 100%)', borderRadius: 14, padding: 'clamp(26px, 5vw, 44px)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 22, alignItems: 'center' }}>
            <div>
              <p className="eyebrow eyebrow-light"><span /> Write the next one</p>
              <h2 style={{ margin: '0 0 10px', fontSize: 'clamp(24px, 3vw, 34px)', color: '#FFFFFF' }}>Your support becomes someone&apos;s turning point.</h2>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.8, color: '#D7EAE0' }}>
                Donate to keep camps stocked and classrooms running, join as a volunteer or coordinator, or bring a workshop to your panchayat. Every published story on this page began with that first step.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <Link href="/donate/" className="button button-donate">Donate now <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link href="/get-involved/" className="button button-gold">Join Us</Link>
              <Link href="/impact/" className="button button-outline-light">See live impact counts</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
