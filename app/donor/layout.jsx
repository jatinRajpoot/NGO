import '../portal-responsive.css';

export const metadata = {
  title: 'Donor Portal | GSDD Foundation',
  description: 'Sign in or manage your GSDD Foundation donations, 80G tax receipts, and recurring mandates.',
  robots: { index: false, follow: false },
};

export default function DonorLayout({ children }) {
  return <>{children}</>;
}
