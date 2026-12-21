import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../lib/admin-auth';
import { jsonResponse } from '../../lib/support-api';
import { createRateLimiter, getClientIpKey } from '../../lib/rate-limit';
import { listFeedbacks, submitFeedback } from '../../lib/feedback-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const feedbackLimiter = createRateLimiter({ maxAttempts: 30, namespace: 'feedback' });

export async function GET(request) {
  const url = new URL(request.url);
  const feedbacks = await listFeedbacks({
    category: url.searchParams.get('category') || 'all',
    q: url.searchParams.get('q') || '',
    publishedOnly: true,
  });

  const rated = feedbacks.filter((f) => Number(f.rating) >= 1 && Number(f.rating) <= 5);
  const averageRating = rated.length
    ? Math.round((rated.reduce((sum, f) => sum + Number(f.rating), 0) / rated.length) * 10) / 10
    : 0;

  return jsonResponse(
    {
      ok: true,
      feedbacks,
      averageRating,
      ratingCount: rated.length,
      count: feedbacks.length,
    },
    200
  );
}

export async function POST(request) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);

  const limit = feedbackLimiter.consume(getClientIpKey(request));
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many feedback submissions. Please try again later.' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'X-Content-Type-Options': 'nosniff',
          'Retry-After': String(limit.retryAfter),
        },
      }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid_json' }, 400);

  const res = await submitFeedback(body);
  if (!res.ok) return jsonResponse({ ok: false, error: res.error }, res.status);

  return jsonResponse(
    {
      ok: true,
      feedback: {
        id: res.feedback.id,
        refNo: res.feedback.refNo,
        name: res.feedback.name,
        category: res.feedback.category,
        rating: res.feedback.rating,
        status: res.feedback.status,
        createdAt: res.feedback.createdAt,
      },
    },
    201
  );
}
