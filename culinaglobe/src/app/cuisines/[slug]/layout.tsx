import { notFound } from 'next/navigation';
import { getRepositories } from '@/lib/data/local/repositories';

/**
 * Rejects unknown kitchens (/cuisines/nowhere) with a real 404.
 *
 * The kitchen page reads the filters in the address, so it renders on demand
 * inside its loading screen, and by then the 200 status has already been sent.
 * A layout sits outside its own segment's loading screen, so checking here
 * returns the 404 before anything streams.
 */
export default async function CuisineLayout(props: LayoutProps<'/cuisines/[slug]'>) {
  const { slug } = await props.params;
  const result = await getRepositories().cuisines.getBySlug(slug);
  if (!result.ok) notFound();
  return props.children;
}
