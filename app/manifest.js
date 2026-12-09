export default function manifest() {
  return {
    name: 'Global Skills & Digital Development Foundation',
    short_name: 'GSDD Foundation',
    description: 'Empowering People. Developing Skills. Transforming Communities.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0b2a5b',
    icons: [
      {
        src: '/logo.png',
        sizes: '192x192',
        type: 'image/png',
      },
    ],
  };
}
