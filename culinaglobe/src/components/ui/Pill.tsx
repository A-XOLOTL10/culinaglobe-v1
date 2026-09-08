'use client';

import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

export interface PillProps {
  children: ReactNode;
  selected?: boolean;
  onClick?: () => void;
  href?: string;
  className?: string;
  size?: 'sm' | 'md';
}

/**
 * Selected state is signalled by colour AND a check glyph — never colour alone.
 */
export function Pill({ children, selected = false, onClick, className, size = 'md' }: PillProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium transition-colors',
        size === 'sm' ? 'px-3 py-1 text-[12.5px]' : 'px-4 py-2 text-sm',
        selected
          ? 'bg-accent text-text-on-accent'
          : 'bg-surface-2 text-text-muted hover:bg-surface-hover hover:text-text',
        className,
      )}
    >
      {selected ? <Check size={13} strokeWidth={3} aria-hidden /> : null}
      {children}
    </button>
  );
}
