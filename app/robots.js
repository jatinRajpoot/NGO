export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/api/',
        '/member/dashboard/',
        '/donor/dashboard/',
        '/coordinator/portal/',
        '/team/portal/',
      ],
    },
    sitemap: 'https://gsddfoundation.org/sitemap.xml',
  };
}
