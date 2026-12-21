import GalleryPage from '../gallery/page';

export const revalidate = 60;

export const metadata = {
  title: 'Activities & Community Media | GSDD Foundation',
  description: 'Explore photographs and community activity highlights from GSDD Foundation.',
  alternates: { canonical: '/gallery/' },
};

export default function ActivitiesPage() {
  return <GalleryPage />;
}
