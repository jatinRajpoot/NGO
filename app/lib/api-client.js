// Use the same Next.js verification and authenticated account APIs as the site.
// Default is `no-store` for admin/portal mutations and private data. Public
// read fetches opt in via { publicRead: true } (or an explicit cache/next
// option) so they may use the HTTP/CDN cache headers set by public routes.
export async function apiFetch(url, { publicRead = false, cache, ...options } = {}) {
  return fetch(url, {
    cache: cache ?? (publicRead ? 'default' : 'no-store'),
    credentials: 'same-origin',
    ...options,
  });
}

async function request(url, options) {
  const response = await apiFetch(url, options);
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}
function certificate(document) {
  return { ...document, id: document.code, issue_date: document.date, is_verified_official: true };
}
export const apiClient = {
  async getCertificate(id) {
    const data = await request(`/api/certificates/verify/?code=${encodeURIComponent(id)}`);
    return data.verified && data.document ? { certificate: certificate(data.document) } : {};
  },
  async verifyCertificate({ id, code }) {
    const data = await request('/api/certificates/verify/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code || id }) });
    return { is_authentic: Boolean(data.verified), certificate: data.verified && data.document ? { certificate: certificate(data.document) } : null };
  },
  async getCertificatesByEmail(email) {
    const data = await request('/api/member/me/');
    if (!data.member || data.member.email.toLowerCase() !== email.trim().toLowerCase()) throw new Error('Sign in to your own account to view certificates');
    return { certificates: data.member.certificates || [] };
  },
  // Cache-friendly public reads (unauthenticated listing endpoints only).
  async getPublicPosts(filter = 'all') {
    const response = await apiFetch(`/api/posts/?filter=${encodeURIComponent(filter)}`, { publicRead: true });
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    return response.json();
  },
  async getPublicNews() {
    const response = await apiFetch('/api/news/', { publicRead: true });
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    return response.json();
  },
  async getPublicGallery(page = 1, pageSize = 24) {
    const response = await apiFetch(`/api/gallery/?page=${encodeURIComponent(page)}&pageSize=${encodeURIComponent(pageSize)}`, { publicRead: true });
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    return response.json();
  },
};
