import PortalHome from './components/PortalHome';

export const metadata = {
  title: 'GSDD Foundation | Official Website',
  description: 'Official website of Global Skills & Digital Development Foundation, a Section 8 nonprofit organisation based in Raniganj, Araria, Bihar.',
  alternates: { canonical: '/' },
};

export default function Home() {
  return <PortalHome />;
}
