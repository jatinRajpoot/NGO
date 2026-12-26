import { DM_Sans, Playfair_Display } from 'next/font/google';
import './admin-dashboard.css';
import '../portal-responsive.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-dm-sans',
});

const playfairDisplay = Playfair_Display({
  subsets: ['latin'],
  weight: ['600', '700'],
  display: 'swap',
  variable: '--font-playfair',
});

export default function AdminLayout({ children }) {
  return (
    <div className={`${dmSans.variable} ${playfairDisplay.variable}`}>
      {children}
    </div>
  );
}
