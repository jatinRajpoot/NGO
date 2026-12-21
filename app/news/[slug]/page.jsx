import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, Newspaper } from 'lucide-react';
import PageHero from '../../components/PageHero';
import { listNews } from '../../lib/posts-store';
import '../../components/public-posts.css';

export const dynamic = 'force-dynamic';

function normalizeNewsImageUrl(src) {
  const clean = String(src || '').trim();
  if (!clean) return '';
  if (clean.startsWith('/api/') && !clean.endsWith('/') && !clean.includes('?')) {
    return `${clean}/`;
  }
  return clean;
}

function stripHtmlTags(input) {
  return String(input || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(iso);
  }
}

async function findPublishedArticle(slug) {
  const target = decodeURIComponent(String(slug || '')).trim().toLowerCase();
  if (!target) return null;
  try {
    const items = await listNews({ type: 'active' });
    return (
      items.find(
        (item) =>
          String(item.slug || '').trim().toLowerCase() === target ||
          String(item.id || '').trim().toLowerCase() === target
      ) || null
    );
  } catch (err) {
    console.warn('[news-detail] Failed to load news:', err?.message || err);
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const article = await findPublishedArticle(slug);
  if (!article) {
    return {
      title: 'News article | GSDD Foundation',
      description: `No public article has been published for ${slug}.`,
    };
  }
  return {
    title: `${article.title} | News | GSDD Foundation`,
    description: stripHtmlTags(article.description).slice(0, 160),
  };
}

export default async function NewsDetailPage({ params }) {
  const { slug } = await params;
  const article = await findPublishedArticle(slug);
  if (!article) {
    notFound();
  }

  const imgSrc = normalizeNewsImageUrl(article.image?.src);
  const bodyText = stripHtmlTags(article.description);

  return (
    <>
      <PageHero
        eyebrow="News & updates"
        title={article.title}
        description={`Published on ${formatDate(article.createdAt)}`}
      />
      <section className="section-pad public-listing-section">
        <div className="container" style={{ maxWidth: 860 }}>
          <div style={{ marginBottom: 20 }}>
            <Link href="/news/" className="btn btn-outline btn-sm">
              <ArrowLeft size={14} aria-hidden="true" /> Back to all news
            </Link>
          </div>
          <article className="post-feed-card">
            {imgSrc && (
              <div className="post-card-media">
                <div className="post-card-hero-btn" style={{ cursor: 'default' }}>
                  <img src={imgSrc} alt={article.title} />
                </div>
              </div>
            )}
            <div className="post-card-body">
              <div className="post-card-meta">
                <span className="post-type-badge is-news">
                  <Newspaper size={12} aria-hidden="true" /> News &amp; Update
                </span>
                <span className="post-card-date">
                  <Calendar size={12} aria-hidden="true" /> {formatDate(article.createdAt)}
                </span>
              </div>
              <h2 className="post-card-title">{article.title}</h2>
              <div className="post-richtext" style={{ whiteSpace: 'pre-line', lineHeight: 1.75 }}>
                {bodyText}
              </div>
            </div>
          </article>
        </div>
      </section>
    </>
  );
}
