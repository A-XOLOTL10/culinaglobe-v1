import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getRepositories } from '@/lib/data/local/repositories';
import { RecipeView } from '@/features/catalog/components/RecipeView';
import { getDishVideo } from '@/features/catalog/data/dishVideo';
import { recipeJsonLd } from '@/features/catalog/lib/recipeJsonLd';

export const revalidate = 3600;

// Every slug is known at build time (generateStaticParams). Any other slug is
// a real 404 from the router, before the page renders or streams.
export const dynamicParams = false;

export async function generateStaticParams() {
  const result = await getRepositories().recipes.listSlugs();
  return result.ok ? result.value.map((slug) => ({ slug })) : [];
}

export async function generateMetadata(props: PageProps<'/recipes/[slug]'>): Promise<Metadata> {
  const { slug } = await props.params;
  const result = await getRepositories().recipes.getBySlug(slug);
  if (!result.ok) return { title: 'Recipe not found' };
  const recipe = result.value;
  return {
    title: recipe.title,
    description: recipe.description,
    alternates: { canonical: `/recipes/${recipe.slug}` },
    openGraph: { title: recipe.title, description: recipe.description, type: 'article' },
  };
}

export default async function RecipePage(props: PageProps<'/recipes/[slug]'>) {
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
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Recipe rich results are the main organic channel for a site like this,
          which is why JSON-LD is a V1 requirement rather than a growth task. */}
      <script
        type="application/ld+json"

        // "<" is escaped so a title containing "</script>" cannot end the tag
        // early and inject HTML (Next.js JSON-LD guide).
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(recipeJsonLd(recipe)).replace(/</g, '\\u003c'),
        }}
      />
      <RecipeView
        recipe={recipe}
        siblings={siblingsResult.ok ? siblingsResult.value : []}
        video={video}
      />
    </div>
  );
}
