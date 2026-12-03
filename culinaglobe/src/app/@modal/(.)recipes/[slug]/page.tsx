import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { getRepositories } from '@/lib/data/local/repositories';
import { RouteModal } from '@/components/patterns/RouteModal';
import { RecipeView } from '@/features/catalog/components/RecipeView';
import { getDishVideo } from '@/features/catalog/data/dishVideo';

/**
 * Clicking a recipe card from inside the app opens it here, over the grid the
 * user was browsing. The URL still changes to /recipes/[slug], so the back
 * button, sharing and a page refresh all behave — a refresh renders the real
 * page, not this (ADR-009).
 */
export default async function RecipeModal(props: PageProps<'/recipes/[slug]'>) {
  const { slug } = await props.params;
  const repos = getRepositories();

  const [recipeResult, siblingsResult, video] = await Promise.all([
    repos.recipes.getBySlug(slug),
    repos.recipes.siblingsInDishGroup(slug),
    getDishVideo(slug),
  ]);

  if (!recipeResult.ok) notFound();
  const recipe = recipeResult.value;

  return (
    <RouteModal label={recipe.title}>
      <RecipeView
        recipe={recipe}
        siblings={siblingsResult.ok ? siblingsResult.value : []}
        video={video}
      />
      <p className="border-line mt-8 border-t pt-5">
        <Link
          href={`/recipes/${recipe.slug}`}
          className="meta text-text-dim hover:text-accent inline-flex items-center gap-2 transition-colors"
        >
          <ExternalLink size={13} aria-hidden />
          Open the full page
        </Link>
      </p>
    </RouteModal>
  );
}
