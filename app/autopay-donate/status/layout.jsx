export const metadata = {
  title: 'Auto-Pay Mandate Status | GSDD Foundation',
  description: 'Check the status of your recurring Auto-Pay contribution mandate with GSDD Foundation.',
  alternates: { canonical: '/autopay-donate/status/' },
  robots: { index: false, follow: true },
};

export default function AutoPayStatusLayout({ children }) {
  return <>{children}</>;
}
