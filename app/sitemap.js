import { projects } from './data/site-data';

const publicPaths = [
  '', 'about', 'achievements', 'activities', 'activity-post', 'autopay-donate',
  'beneficiaries', 'beneficiaries/apply', 'campaigns', 'careers', 'check-status', 'complaints', 'contact', 'core-areas',
  'donate', 'donation-history', 'events', 'gallery', 'general-members', 'get-involved', 'internships',
  'internships/verify-certificate', 'management-body', 'member-verification', 'membership', 'news', 'press-release',
  'privacy-policy', 'projects', 'refund-policy', 'team', 'terms',
  'transparency', 'verify', 'visitor-certificate', 'work-sectors',
];

// New public routes (WS8): [path, priority, changeFrequency] — trailing
// slashes are applied by the URL template below, as for every other route.
const newPublicRoutes = [
  ['healthcard', 0.8, 'monthly'],
  ['medical/healthcard', 0.8, 'monthly'],
  ['healthcare-partners', 0.8, 'monthly'],
  ['partners', 0.8, 'monthly'],
  ['jobs', 0.9, 'weekly'],
  ['career-guidance', 0.8, 'monthly'],
  ['audit-report', 0.7, 'monthly'],
  ['our-certificates', 0.7, 'monthly'],
  ['hr-policy', 0.6, 'yearly'],
  ['podcast', 0.7, 'weekly'],
  ['advisor-board', 0.7, 'monthly'],
  ['feedback', 0.6, 'monthly'],
  ['video-gallery', 0.7, 'weekly'],
  ['id-card', 0.7, 'monthly'],
  ['donor-card', 0.7, 'monthly'],
  ['events/calendar', 0.8, 'weekly'],
  ['our-solution', 0.7, 'monthly'],
  ['impact', 0.8, 'monthly'],
  ['success-stories', 0.8, 'monthly'],
];

export default function sitemap() {
  const lastModified = new Date();
  const staticEntries = publicPaths.map((pathname) => ({
    url: `https://gsddfoundation.org/${pathname ? `${pathname}/` : ''}`,
    lastModified,
    priority: pathname === '' ? 1.0 : 0.7,
    changeFrequency: pathname === '' ? 'weekly' : 'monthly',
  }));
  const newEntries = newPublicRoutes.map(([pathname, priority, changeFrequency]) => ({
    url: `https://gsddfoundation.org/${pathname}/`,
    lastModified,
    priority,
    changeFrequency,
  }));
  const projectEntries = projects.map((project) => ({
    url: `https://gsddfoundation.org/projects/${project.slug}/`,
    lastModified,
    priority: 0.6,
    changeFrequency: 'monthly',
  }));
  return [...staticEntries, ...newEntries, ...projectEntries];
}
