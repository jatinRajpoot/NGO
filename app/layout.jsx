import { Inter, Plus_Jakarta_Sans, DM_Sans, Noto_Sans_Devanagari, Newsreader, Instrument_Serif, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import './mobile-layout.css';
import './public-pages.css';
import './classic-portal.css';
import './redesign.css';
import './portal-redesign.css';
import './frontify-redesign.css';
import SiteHeader from './components/SiteHeader';
import SiteFooter from './components/SiteFooter';
import LanguageProvider from './components/LanguageProvider';
import FloatingWhatsApp from './components/FloatingWhatsApp';
import { organization } from './data/site-data';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-inter',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  display: 'swap',
  variable: '--font-display',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-dm-sans',
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '600', '700'],
  display: 'swap',
  preload: false,
  variable: '--font-devanagari',
});

const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  display: 'swap',
  variable: '--font-editorial',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-instrument-serif',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-mono',
});

const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: organization.legalName,
  alternateName: organization.shortName,
  url: 'https://gsddfoundation.org',
  email: organization.email,
  telephone: organization.phone,
  description: organization.tagline,
  address: {
    '@type': 'PostalAddress',
    streetAddress: organization.address,
    addressLocality: 'Raniganj, Araria',
    addressRegion: 'Bihar',
    addressCountry: 'IN',
  },
  identifier: [
    { '@type': 'PropertyValue', propertyID: 'CIN', value: organization.cin },
    { '@type': 'PropertyValue', propertyID: 'NITI Aayog NGO Darpan ID', value: organization.darpan },
    { '@type': 'PropertyValue', propertyID: 'Section 12A', value: organization.tax12a },
    { '@type': 'PropertyValue', propertyID: 'Section 80G', value: organization.tax80g },
    { '@type': 'PropertyValue', propertyID: 'PAN', value: organization.pan },
    { '@type': 'PropertyValue', propertyID: 'TAN', value: organization.tan },
    { '@type': 'PropertyValue', propertyID: 'MSME / Udyam', value: organization.udyam },
  ],
};

export const metadata = {
  metadataBase: new URL('https://gsddfoundation.org'),
  title: 'GSDD Foundation | Empowering People. Developing Skills.',
  description: 'Global Skills & Digital Development Foundation supports education, skill development, digital inclusion, health awareness, women’s empowerment and community welfare.',
  alternates: { canonical: '/' },
  icons: { icon: '/logo.png', apple: '/logo.png' },
  openGraph: {
    title: 'GSDD Foundation | Empowering People. Developing Skills.',
    description: 'Global Skills & Digital Development Foundation supports education, skill development, digital inclusion, health awareness, women’s empowerment and community welfare.',
    siteName: 'GSDD Foundation',
    type: 'website',
    locale: 'en_IN',
    images: [
      {
        url: '/media/community-classroom.jpg',
        width: 1600,
        height: 900,
        alt: 'Learners taking part in a GSDD Foundation classroom session',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GSDD Foundation | Empowering People. Developing Skills.',
    description: 'Empowering People. Developing Skills. Transforming Communities.',
    images: ['/media/community-classroom.jpg'],
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${plusJakartaSans.variable} ${dmSans.variable} ${notoSansDevanagari.variable} ${newsreader.variable} ${instrumentSerif.variable} ${jetBrainsMono.variable}`}
    >
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema).replace(/</g, '\\u003c') }} />
        <a className="skip-link" href="#main">Skip to content</a>
        <LanguageProvider>
          <div className="portal-wrapper">
            <SiteHeader />
            <main id="main">{children}</main>
            <SiteFooter />
          </div>
          <FloatingWhatsApp />
        </LanguageProvider>
      </body>
    </html>
  );
}
