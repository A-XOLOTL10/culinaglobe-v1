import Link from 'next/link';
import { Clock, Users, Play, BookOpen } from 'lucide-react';
import { DishImage } from '@/components/patterns/DishImage';
import { Badge } from '@/components/ui/Badge';
import { SaveRecipeButton } from '@/features/kitchen/components/SaveRecipeButton';
import { formatMinutes, cn, pluralize } from '@/lib/utils';
import type { RecipeSummary } from '@/lib/data/types';

const DIFFICULTY_LABEL: Record<RecipeSummary['difficulty'], string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export function RecipeCard({ recipe, className }: { recipe: RecipeSummary; className?: string }) {
  const href = `/recipes/${recipe.slug}`;

  return (
    <article
      data-cuisine={recipe.cuisine.themeKey}
      className={cn(
        'card-hover group relative flex flex-col overflow-hidden rounded-(--radius-lg)',
        'border-line bg-surface border',
        className,
      )}
    >
      <div className="relative">
        <DishImage
          src={recipe.heroImageUrl}
          alt={recipe.heroImageAlt ?? recipe.title}
          title={recipe.title}
          cuisineKey={recipe.cuisine.themeKey}
          aspect="4/3"
        />

        {/* Top overlay: category + video marker */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="solid" size="sm">
              <span className="meta text-text-dim">{recipe.cuisine.code}</span>
              {recipe.category.name}
            </Badge>
            {recipe.videoUrl ? (
              <Badge tone="accent" size="sm" icon={<Play size={10} fill="currentColor" />}>
                Video
              </Badge>
            ) : null}
            {/* Difficulty sits up here with the other badges rather than opposite
                the time strip — in a narrow column the two would collide. */}
            <Badge tone="solid" size="sm" mono className="text-text-muted">
              {DIFFICULTY_LABEL[recipe.difficulty]}
            </Badge>
          </div>
          <div className="pointer-events-auto">
            <SaveRecipeButton
              recipeSlug={recipe.slug}
              recipeTitle={recipe.title}
              kitchen={recipe.cuisine.themeKey}
              variant="overlay"
            />
          </div>
        </div>

        {/* Bottom overlay: the mono metadata strip */}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end">
          <span className="meta text-text inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-white/10 bg-black/70 px-2.5 py-1.5 text-[11px] whitespace-nowrap backdrop-blur-sm">
            <Clock size={12} className="text-accent shrink-0" aria-hidden />
            {formatMinutes(recipe.totalTimeMinutes)}
            <span className="text-text-dim">·</span>
            <Users size={12} className="text-mint shrink-0" aria-hidden />
            {recipe.servings} {pluralize(recipe.servings, 'serving')}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <p className="meta text-(--cuisine)">{recipe.subtitle}</p>
        <h3 className="display-italic line-clamp-2 text-[19px] leading-snug">
          {/* The whole card is clickable via this overlay link, which keeps the
              save button (an interactive element) out of the anchor. */}
          <Link href={href} className="after:absolute after:inset-0 after:content-['']">
            {recipe.title}
          </Link>
        </h3>
        <p className="text-text-muted line-clamp-2 text-[13.5px] leading-relaxed">
          {recipe.description}
        </p>

        <div className="border-line mt-auto flex gap-2 border-t pt-3.5">
          <span className="bg-accent text-text-on-accent group-hover:bg-accent-hot inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-(--radius-sm) text-sm font-medium transition-colors">
            <BookOpen size={15} aria-hidden />
            View recipe
          </span>
        </div>
      </div>
    </article>
  );
}
