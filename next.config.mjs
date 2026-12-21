/**
 * Security headers applied to every response.
 *
 * The App Router streams its bootstrap payload as inline `<script>` tags and
 * uses inline styles on some UI controls, so `'unsafe-inline'` is retained for
 * `script-src` and `style-src`: removing it without per-request nonce plumbing
 * (incompatible with this static/ISR + `output: 'standalone'` deployment)
 * breaks RSC hydration. All other resource origins are restricted to the
 * specific hosts actually used: frames (Google Maps, YouTube, Vimeo only),
 * GCS (`storage.googleapis.com`) for images/media/connect, Unsplash/YouTube
 * thumbnails for images, plus base-URI, forms, plugins and framing. Framing
 * uses `frame-ancestors 'none'` (stricter than `'self'`, matching
 * `X-Frame-Options: DENY`).
 *
 * `Strict-Transport-Security` is ignored over plain HTTP (local development)
 * and enforced by browsers after the first HTTPS response from Cloud Run.
 */
const isDev = process.env.NODE_ENV === 'development';

const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      isDev ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'" : "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://storage.googleapis.com https://images.unsplash.com https://i.ytimg.com",
      "font-src 'self' data:",
      "connect-src 'self' https://storage.googleapis.com",
      "media-src 'self' blob: https://storage.googleapis.com",
      "worker-src 'self' blob:",
      "manifest-src 'self'",
      "frame-src 'self' https://www.google.com https://maps.google.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
    ].join('; '),
  },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  serverExternalPackages: ['pg'],
  trailingSlash: true,
  poweredByHeader: false,
  reactStrictMode: true,
  compress: true,
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2678400,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        source: '/media/gallery/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/(media|images)/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/(logo\\.png|hero-bg\\.jpg)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
    ];
  },
};

export default nextConfig;
