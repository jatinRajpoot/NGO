import { Playfair_Display } from 'next/font/google';
import './admin-dashboard.css';
import '../portal-responsive.css';

// DM_Sans (--font-dm-sans) is loaded once in RootLayout (app/layout.jsx) and
// inherited here so next/font does not fetch duplicate Google Font bundles.
const playfairDisplay = Playfair_Display({
  subsets: ['latin'],
  weight: ['600', '700'],
  display: 'swap',
  variable: '--font-playfair',
});

export default function AdminLayout({ children }) {
  return (
    <div className={playfairDisplay.variable}>
      {children}
    </div>
  );
}
