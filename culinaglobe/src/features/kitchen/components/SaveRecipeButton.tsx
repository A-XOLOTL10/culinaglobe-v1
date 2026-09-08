'use client';

import { Bookmark } from 'lucide-react';
import { useKitchen } from '../KitchenProvider';
import { cn } from '@/lib/utils';

export interface SaveRecipeButtonProps {
  recipeSlug: string;
  recipeTitle: string;
  variant?: 'overlay' | 'solid';
}

export function SaveRecipeButton({
  recipeSlug,
  recipeTitle,
  variant = 'solid',
}: SaveRecipeButtonProps) {
  const { isSaved, toggleSaved, isHydrated } = useKitchen();
  const saved = isHydrated && isSaved(recipeSlug);

  return (
    <button
      type="button"
      onClick={() => toggleSaved(recipeSlug)}
      aria-pressed={saved}
      aria-busy={!isHydrated}
      // Saved state is signalled by a filled icon AND the accessible name,
      // never by colour alone.
      aria-label={saved ? `Saved: ${recipeTitle}. Remove from saved.` : `Save ${recipeTitle}`}
      title={saved ? 'Saved on this device. Sign in to sync — coming soon.' : 'Save on this device'}
      className={cn(
        'grid h-11 w-11 place-items-center rounded-full transition-all',
        variant === 'overlay'
          ? 'border border-white/10 bg-black/70 backdrop-blur-sm'
          : 'border-line bg-surface-2 border',
        saved
          ? 'bg-accent text-text-on-accent border-transparent'
          : 'text-text-muted hover:text-text',
      )}
    >
      <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} aria-hidden />
    </button>
  );
}
