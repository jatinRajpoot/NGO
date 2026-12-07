export const metadata = {
  title: 'Forgot Password | GSDD Foundation',
  description: 'Request a single-use password reset code for your GSDD Foundation Member Portal account.',
  alternates: { canonical: '/forgot-password/' },
  robots: { index: false, follow: true },
};

export default function ForgotPasswordLayout({ children }) {
  return <>{children}</>;
}
