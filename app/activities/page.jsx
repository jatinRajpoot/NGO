import GalleryPage from '../gallery/page';

export const metadata = {
  title: 'Activities & Community Media | GSDD Foundation',
  description: 'Explore photographs and community activity highlights from GSDD Foundation.',
  alternates: { canonical: '/activities/' },
};

export default function ActivitiesPage() {
  return <GalleryPage />;
}
