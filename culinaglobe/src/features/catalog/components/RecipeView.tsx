'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { useRecipeResume } from '@/features/resume/useRecipeResume';
import { notify } from '@/features/notify/notify';
import { useAuth } from '@/features/auth/AuthProvider';
import type { DishVideo } from '../data/dishVideo';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  ChefHat,
  Clock,
  Minus,
  Plus,
  ShoppingBag,
  Utensils,
  Wine,
} from 'lucide-react';
import { DishImage } from '@/components/patterns/DishImage';
import { AllergenNotice } from './AllergenNotice';
import { HealthNotice } from './HealthNotice';
import { RecipeVideo } from './RecipeVideo';
import { SubstitutesPanel } from './SubstitutesPanel';
import { SaveRecipeButton } from '@/features/kitchen/components/SaveRecipeButton';
import { useKitchen } from '@/features/kitchen/KitchenProvider';
import { scaleRecipe } from '@/lib/scaling/scaleRecipe';
import { formatQuantity, formatRange } from '@/lib/units/format';
import { cn, formatMinutes, pluralize } from '@/lib/utils';
import type { RecipeDetail, RecipeSummary } from '@/lib/data/types';

type Tab = 'method' | 'ingredients' | 'story';

const TABS: { id: Tab; label: string; icon: typeof Utensils }[] = [
  { id: 'method', label: 'Method', icon: Utensils },
  { id: 'ingredients', label: 'Ingredients', icon: ShoppingBag },
  { id: 'story', label: 'Story & pairings', icon: Wine },
];

export function RecipeView({
  recipe,
  siblings,
  video = null,
}: {
  recipe: RecipeDetail;
  siblings: RecipeSummary[];
  /** Approved YouTube tutorial for this dish, if any (dish_videos). */
  video?: DishVideo | null;
}) {
  const [tab, setTab] = useState<Tab>('ingredients');
  const [servings, setServings] = useState(recipe.servings);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const { addItems, restoreList, shoppingItems } = useKitchen();
  const { requireAccount } = useAuth();
  const rootRef = useRef<HTMLElement>(null);

  // "Continue where you left off": remember position on this device, and
  // resume it when arriving from the prompt.
  const resumeInfo = useMemo(
    () => ({
      slug: recipe.slug,
      title: recipe.title,
      ...(recipe.heroImageUrl ? { imageUrl: recipe.heroImageUrl } : {}),
      cuisineKey: recipe.cuisine.themeKey,
      stepCount: recipe.instructions.length,
    }),
    [recipe],
  );
  const openMethod = useCallback(() => setTab('method'), []);
  const { videoStart, onVideoProgress } = useRecipeResume(resumeInfo, rootRef, {
    tab,
    openMethod,
  });

  const scaled = useMemo(() => scaleRecipe(recipe, servings), [recipe, servings]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof scaled.ingredients>();
    for (const line of scaled.ingredients) {
      const key = line.groupLabel ?? '';
      const list = map.get(key) ?? [];
      list.push(line);
      map.set(key, list);
    }
    // Ungrouped lines render first, under no heading. Validation keeps content
    // from getting into this state, but a stranded headless block in the middle
    // of a labelled list is the worst outcome, so the order is pinned here too.
    return [...map.entries()].sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : 0));
  }, [scaled]);

  const uniqueWarnings = useMemo(() => {
    const seen = new Set<string>();
    return scaled.warnings.filter((w) => {
      const key = `${w.code}:${w.ingredientSlug ?? ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [scaled]);

  function displayAmount(line: (typeof scaled.ingredients)[number]): string | null {
    if (line.isQualitative) return line.qualitativeText ?? null;
    const qty = line.scaledQuantity ?? line.quantity;
    if (qty === undefined || !line.unit) return null;
    const max = line.scaledQuantityMax ?? line.quantityMax;
    const f = max !== undefined ? formatRange(qty, max, line.unit) : formatQuantity(qty, line.unit);
    return `${f.amount} ${f.unit}`;
  }

  function addToList() {
    // The shopping list belongs to an account; signed-out visitors get the dialog.
    if (!requireAccount('list')) return;
    const before = shoppingItems;
    const alreadyListed = before.some((item) =>
      item.sources.some((s) => s.recipeSlug === recipe.slug),
    );
    const lines = scaled.ingredients.filter((line) => line.ingredient);
    addItems(
      lines.map((line) => ({
        id: `${recipe.slug}:${line.id}`,
        ingredientSlug: line.ingredient!.slug,
        displayName: line.ingredient!.name,
        ...(line.isQualitative
          ? { qualitativeText: line.qualitativeText ?? 'to taste' }
          : {
              quantity: line.scaledQuantity ?? line.quantity ?? 0,
              unit: line.unit ?? '',
            }),
        isChecked: false,
        aisle: line.ingredient!.category,
        ...(line.ingredient!.substitutes.length > 0
          ? { alternatives: line.ingredient!.substitutes.map((s) => s.name).slice(0, 5) }
          : {}),
        sources: [
          {
            recipeSlug: recipe.slug,
            recipeTitle: recipe.title,
            cuisineKey: recipe.cuisine.themeKey,
            servings,
            contributed: line.scaledQuantity ?? line.quantity ?? 0,
          },
        ],
      })),
    );
    // Adding the same dish twice adds its quantities again — say so, and
    // make it one tap to undo if that was a mistake.
    notify({
      id: `list:${recipe.slug}`,
      kitchen: recipe.cuisine.themeKey,
      icon: 'list',
      title: alreadyListed ? 'Added again — quantities increased' : 'Added to your shopping list',
      description: `${lines.length} ${lines.length === 1 ? 'ingredient' : 'ingredients'} for ${servings} ${
        servings === 1 ? 'serving' : 'servings'
      } of ${recipe.title}.`,
      action: alreadyListed
        ? { label: 'Undo', onClick: () => restoreList(before) }
        : { label: 'Open list', href: '/shopping-list' },
    });
  }

  return (
    <article ref={rootRef} data-cuisine={recipe.cuisine.themeKey} className="space-y-6">
      {/* Header */}
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="meta text-(--cuisine)">{recipe.subtitle}</p>
          <h1 className="display-italic mt-1.5 text-[clamp(1.75rem,4vw,2.6rem)] leading-tight">
            {recipe.title}
          </h1>
          <p className="meta text-text-dim mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link href={`/cuisines/${recipe.cuisine.slug}`} className="hover:text-(--cuisine)">
              {recipe.cuisine.name}
            </Link>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock size={12} aria-hidden />
              {formatMinutes(recipe.totalTimeMinutes)}
            </span>
            <span aria-hidden>·</span>
            <span className="capitalize">{recipe.difficulty}</span>
          </p>
        </div>
        <div className="shrink-0">
          <SaveRecipeButton
            recipeSlug={recipe.slug}
            recipeTitle={recipe.title}
            kitchen={recipe.cuisine.themeKey}
          />
        </div>
      </header>

      {recipe.safetyNotice ? (
        <div role="alert" className="border-warn/30 rounded-(--radius-md) border bg-[#2a2109] p-4">
          <p className="text-warn flex items-start gap-2 text-sm">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>{recipe.safetyNotice}</span>
          </p>
        </div>
      ) : null}

      <DishImage
        src={recipe.heroImageUrl}
        alt={recipe.heroImageAlt ?? recipe.title}
        title={recipe.title}
        cuisineKey={recipe.cuisine.themeKey}
        aspect="16/9"
        className="border-line max-h-[380px] rounded-(--radius-lg) border"
        sizes="(min-width: 896px) 896px, 100vw"
        priority
        {...(recipe.heroImageCaption ? { caption: recipe.heroImageCaption } : {})}
      />

      <p className="text-text-muted max-w-3xl text-[15.5px] leading-relaxed">
        {recipe.description}
      </p>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Recipe sections"
        className="border-line flex flex-wrap gap-2 border-b pb-3"
      >
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors',
              tab === id
                ? 'bg-accent text-text-on-accent'
                : 'bg-surface-2 text-text-muted hover:bg-surface-hover hover:text-text',
            )}
          >
            <Icon size={15} aria-hidden />
            {label}
            {id === 'ingredients' ? (
              <span className="meta opacity-70">({recipe.ingredients.length})</span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === 'ingredients' ? (
        <div className="space-y-5">
          {/* Portion scaler */}
          <div className="border-line bg-surface flex flex-wrap items-center justify-between gap-4 rounded-(--radius-lg) border p-4 sm:px-5">
            <div>
              <p className="eyebrow text-text-dim">Portion scaler</p>
              <p className="mt-1 text-[15px]">
                Cooking for{' '}
                <strong className="text-accent font-mono">
                  {scaled.targetServings}{' '}
                  {pluralize(scaled.targetServings, recipe.servingsNoun.replace(/s$/, ''))}
                </strong>
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="border-line bg-surface-2 flex items-center gap-1 rounded-full border p-1">
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.max(s - 1, recipe.minServings))}
                  disabled={servings <= recipe.minServings}
                  aria-label="Decrease servings"
                  className="text-text-muted hover:bg-surface-hover hover:text-text grid h-11 w-11 place-items-center rounded-full transition-colors disabled:opacity-40"
                >
                  <Minus size={16} aria-hidden />
                </button>
                <span
                  role="status"
                  aria-live="polite"
                  className="text-accent min-w-[3ch] text-center font-mono text-[15px] font-medium"
                >
                  {scaled.targetServings}
                </span>
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.min(s + 1, recipe.maxServings))}
                  disabled={servings >= recipe.maxServings}
                  aria-label="Increase servings"
                  className="text-text-muted hover:bg-surface-hover hover:text-text grid h-11 w-11 place-items-center rounded-full transition-colors disabled:opacity-40"
                >
                  <Plus size={16} aria-hidden />
                </button>
              </div>
              <button
                type="button"
                onClick={addToList}
                className="bg-mint inline-flex h-12 items-center gap-2 rounded-(--radius-sm) px-5 text-sm font-medium text-[#04140d] transition-all hover:brightness-110"
              >
                <ShoppingBag size={16} aria-hidden />
                Add to list
              </button>
            </div>
          </div>

          {uniqueWarnings.length > 0 ? (
            <ul className="border-warn/25 space-y-2 rounded-(--radius-md) border bg-[#221a08] p-4">
              {uniqueWarnings.map((w, i) => (
                <li key={`${w.code}-${i}`} className="text-warn flex items-start gap-2 text-[13px]">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />
                  {w.message}
                </li>
              ))}
            </ul>
          ) : null}

          <AllergenNotice allergens={recipe.allergens} />
          <HealthNotice cautions={recipe.cautions} />

          {/* Ingredient checklist */}
          <div className="space-y-5">
            {grouped.map(([group, lines]) => (
              <div key={group || 'main'}>
                {group ? <h3 className="eyebrow text-text-dim mb-2.5">{group}</h3> : null}
                <ul className="grid gap-2 sm:grid-cols-2">
                  {lines.map((line) => {
                    const isChecked = checked.has(line.id);
                    const amount = displayAmount(line);
                    const name = line.ingredient?.name ?? line.displayOverride ?? '';
                    return (
                      <li key={line.id}>
                        <button
                          type="button"
                          aria-pressed={isChecked}
                          onClick={() =>
                            setChecked((prev) => {
                              const next = new Set(prev);
                              if (next.has(line.id)) next.delete(line.id);
                              else next.add(line.id);
                              return next;
                            })
                          }
                          className={cn(
                            'flex w-full items-center gap-3 rounded-(--radius-sm) border px-3 py-3 text-start transition-colors',
                            isChecked
                              ? 'bg-surface-2 border-transparent opacity-55'
                              : 'border-line bg-surface hover:border-line-strong',
                          )}
                        >
                          <span
                            aria-hidden
                            className={cn(
                              'grid h-5 w-5 shrink-0 place-items-center rounded-[5px] border',
                              isChecked ? 'border-accent bg-accent' : 'border-line-strong',
                            )}
                          >
                            {isChecked ? (
                              <svg
                                width="11"
                                height="11"
                                viewBox="0 0 16 16"
                                fill="none"
                                stroke="#160a02"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M3 8.5 6.5 12 13 4.5" />
                              </svg>
                            ) : null}
                          </span>
                          <span
                            className={cn(
                              'min-w-0 flex-1 text-[14px]',
                              isChecked && 'line-through',
                            )}
                          >
                            {name}
                            {line.preparationNote ? (
                              <span className="text-text-dim block text-[12px]">
                                {line.preparationNote}
                              </span>
                            ) : null}
                          </span>
                          {line.isOptional ? (
                            <span className="meta bg-surface-3 text-text-dim shrink-0 rounded-full px-2 py-0.5 text-[10px]">
                              optional
                            </span>
                          ) : null}
                          {line.warning === 'NONLINEAR_INGREDIENT' ||
                          line.warning === 'FIXED_INGREDIENT' ? (
                            <AlertTriangle
                              size={13}
                              className="text-warn shrink-0"
                              aria-label="Scales unusually"
                            />
                          ) : null}
                          {amount ? (
                            <span className="meta shrink-0 text-(--cuisine)">{amount}</span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          <SubstitutesPanel lines={recipe.ingredients} />
        </div>
      ) : null}

      {tab === 'method' ? (
        <div className="space-y-4">
          <RecipeVideo
            title={recipe.title}
            {...(recipe.videoUrl ? { videoUrl: recipe.videoUrl } : {})}
            dishVideo={video}
            startAt={videoStart}
            onProgress={onVideoProgress}
          />
          <ol className="space-y-4">
            {recipe.instructions.map((step) => (
              <li
                key={step.id}
                data-step={step.stepNumber}
                className="border-line bg-surface scroll-mt-24 rounded-(--radius-lg) border p-5"
              >
                <div className="flex items-start gap-4">
                  <span className="bg-accent text-text-on-accent grid h-9 w-9 shrink-0 place-items-center rounded-full font-mono text-sm font-medium">
                    {step.stepNumber}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="display-italic text-[19px]">{step.title}</h3>
                      {step.durationMinutes ? (
                        <span className="meta text-text-dim inline-flex items-center gap-1.5">
                          <Clock size={12} aria-hidden />
                          {formatMinutes(step.durationMinutes)}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-text-muted mt-2 max-w-[68ch] text-[15px] leading-relaxed">
                      {step.body}
                    </p>
                    {step.tip ? (
                      <p className="border-accent/20 bg-accent-soft text-text mt-3 flex items-start gap-2 rounded-(--radius-sm) border p-3 text-[13.5px]">
                        <ChefHat size={15} className="text-accent mt-0.5 shrink-0" aria-hidden />
                        {step.tip}
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {tab === 'story' ? (
        <div className="space-y-4">
          <section className="border-line bg-surface rounded-(--radius-lg) border p-5">
            <h2 className="eyebrow flex items-center gap-2 text-(--cuisine)">
              <BookOpen size={13} aria-hidden />
              Where this dish comes from
            </h2>
            <p className="text-text-muted mt-3 max-w-[68ch] text-[15px] leading-relaxed">
              {recipe.heritage}
            </p>
          </section>

          <section className="border-line bg-surface rounded-(--radius-lg) border p-5">
            <h2 className="eyebrow text-mint flex items-center gap-2">
              <Wine size={13} aria-hidden />
              What to drink with it
            </h2>
            <p className="text-text-muted mt-3 text-[15px]">{recipe.pairing}</p>
          </section>

          <section className="border-accent/20 bg-accent-soft rounded-(--radius-lg) border p-5">
            <h2 className="eyebrow text-accent flex items-center gap-2">
              <ChefHat size={13} aria-hidden />
              What actually decides whether it works
            </h2>
            <ul className="mt-3 space-y-2.5">
              {recipe.secrets.map((secret) => (
                <li key={secret} className="flex items-start gap-2.5 text-[14.5px] leading-relaxed">
                  <span aria-hidden className="bg-accent mt-2 h-1 w-1 shrink-0 rounded-full" />
                  {secret}
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}

      {siblings.length > 0 ? (
        <section className="border-line border-t pt-6">
          <h2 className="eyebrow text-text-dim">Other versions of this dish</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {siblings.map((s) => (
              <li key={s.slug}>
                <Link
                  href={`/recipes/${s.slug}`}
                  data-cuisine={s.cuisine.themeKey}
                  className="border-line bg-surface hover:border-line-strong inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors"
                >
                  <span className="meta text-(--cuisine)">{s.cuisine.code}</span>
                  {s.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
