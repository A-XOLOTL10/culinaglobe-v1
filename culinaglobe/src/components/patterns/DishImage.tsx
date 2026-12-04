import Image from 'next/image';
import { cn, stableId } from '@/lib/utils';

export interface DishImageProps {
  src?: string;
  alt: string;
  title: string;
  cuisineKey: string;
  aspect?: '4/3' | '16/9' | 'square';
  className?: string;
  /** Load straight away — only for the main image at the top of a page (LCP). */
  priority?: boolean;
  /** Width the image takes on screen, so phones download a small copy. */
  sizes?: string;
  /** Shows a small "AI illustration" label — honest about what it is. */
  illustration?: boolean;
}

const ASPECT: Record<NonNullable<DishImageProps['aspect']>, string> = {
  '4/3': 'aspect-[4/3]',
  '16/9': 'aspect-[16/9]',
  square: 'aspect-square',
};

/**
 * Recipe imagery, with a designed fallback rather than a broken-image icon.
 *
 * Photography is optional in V1 by design: set `heroImageUrl` on a recipe and
 * the photo appears; leave it unset and this renders a cuisine-tinted plate
 * with the dish initial. Nothing looks unfinished either way.
 */
export function DishImage({
  src,
  alt,
  title,
  cuisineKey,
  aspect = '4/3',
  className,
  priority = false,
  sizes = '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
  illustration = false,
}: DishImageProps) {
  const initial = title.trim().charAt(0).toUpperCase();
  // Deterministic per-dish variation so no two plates look identical.
  const seed = parseInt(stableId(title).slice(0, 4), 16);
  const angle = 120 + (seed % 120);
  const shiftX = 20 + (seed % 45);
  const shiftY = 25 + ((seed >> 4) % 40);

  if (src) {
    const label = illustration ? (
      <span className="absolute right-2 bottom-2 rounded-full bg-black/60 px-2 py-0.5 text-[10.5px] text-white/85 backdrop-blur-sm">
        AI illustration
      </span>
    ) : null;
    // Our own images (/images/dishes/…) go through Next's optimiser: right
    // size per screen, modern formats, lazy by default.
    if (src.startsWith('/')) {
      return (
        <div className={cn('bg-surface-2 relative overflow-hidden', ASPECT[aspect], className)}>
          <Image
            src={src}
            alt={alt}
            fill
            sizes={sizes}
            preload={priority}
            loading={priority ? 'eager' : 'lazy'}
            className="object-cover"
          />
          {label}
        </div>
      );
    }
    return (
      <div className={cn('bg-surface-2 relative overflow-hidden', ASPECT[aspect], className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="h-full w-full object-cover" loading="lazy" />
        {label}
      </div>
    );
  }

  return (
    <div
      data-cuisine={cuisineKey}
      role="img"
      aria-label={alt}
      className={cn('bg-surface-2 relative overflow-hidden', ASPECT[aspect], className)}
      style={{
        backgroundImage: `
          radial-gradient(55% 55% at ${shiftX}% ${shiftY}%, color-mix(in srgb, var(--cuisine) 55%, transparent), transparent 68%),
          radial-gradient(45% 45% at ${100 - shiftX}% ${100 - shiftY}%, color-mix(in srgb, var(--cuisine-2) 38%, transparent), transparent 70%),
          radial-gradient(120% 120% at 50% 50%, transparent 30%, rgb(0 0 0 / 0.55) 100%),
          linear-gradient(${angle}deg, #16130f 0%, #201b16 100%)`,
      }}
    >
      <span
        aria-hidden
        className="display-italic absolute inset-0 grid place-items-center text-[5.5rem] leading-none text-white/[0.13] select-none"
      >
        {initial}
      </span>
      <span
        aria-hidden
        className="absolute inset-0"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgb(255 255 255 / 0.014) 0 2px, transparent 2px 4px)',
        }}
      />
    </div>
  );
}
