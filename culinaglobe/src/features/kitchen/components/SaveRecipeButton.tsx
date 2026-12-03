'use client';

import { Bookmark } from 'lucide-react';
import { useKitchen } from '../KitchenProvider';
import { track } from '@/features/activity/tracker';
import { notify } from '@/features/notify/notify';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/utils';

export interface SaveRecipeButtonProps {
  recipeSlug: string;
  recipeTitle: string;
  /** The recipe's kitchen (cuisine theme key): colours the notification. */
  kitchen?: string;
  variant?: 'overlay' | 'solid';
}

export function SaveRecipeButton({
  recipeSlug,
  recipeTitle,
  kitchen,
  variant = 'solid',
}: SaveRecipeButtonProps) {
  const { isSaved, toggleSaved, isHydrated, isDegraded } = useKitchen();
  const { requireAccount } = useAuth();
  const saved = isHydrated && isSaved(recipeSlug);

  function toggle() {
    // Saving needs an account; signed-out visitors get the sign-up dialog.
    if (!requireAccount('save')) return;
    track(saved ? 'dish_unsave' : 'dish_save', { dishSlug: recipeSlug });
    toggleSaved(recipeSlug);
    // One notification per dish: tapping again replaces it instead of stacking.
    const id = `save:${recipeSlug}`;
    if (saved) {
      notify({
        id,
        kitchen,
        icon: 'unsaved',
        title: 'Removed from saved',
        description: recipeTitle,
        action: { label: 'Undo', onClick: () => toggleSaved(recipeSlug) },
      });
    } else {
      notify({
        id,
        kitchen,
        icon: 'saved',
        title: 'Saved',
        description: isDegraded
          ? `${recipeTitle} — this browser is blocking storage, so it will be forgotten when you close the tab.`
          : `${recipeTitle} is in your saved recipes, on all your devices.`,
        action: { label: 'View saved', href: '/saved' },
      });
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      aria-busy={!isHydrated}
      // Saved state is signalled by a filled icon AND the accessible name,
      // never by colour alone.
      aria-label={saved ? `Saved: ${recipeTitle}. Remove from saved.` : `Save ${recipeTitle}`}
      title={saved ? 'Saved to your account' : 'Save to your account'}
      className={cn(
        'grid h-11 w-11 place-items-center rounded-full transition-all',
        variant === 'overlay'
          ? 'border border-white/10 bg-black/70 backdrop-blur-sm'
          : 'border-line bg-surface-2 border',
        saved
          ? // The dish's kitchen colour (set by the surrounding data-cuisine).
            'border-transparent bg-[var(--cuisine,var(--color-accent))] text-[#0b0b0b]'
          : 'text-text-muted hover:text-text',
      )}
    >
      <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} aria-hidden />
    </button>
  );
}
