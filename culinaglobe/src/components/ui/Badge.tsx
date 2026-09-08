import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

const badge = cva(
  'inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap leading-none',
  {
    variants: {
      tone: {
        neutral: 'bg-surface-2 text-text-muted border border-line',
        solid: 'bg-black/70 text-text backdrop-blur-sm border border-white/10',
        accent: 'bg-accent text-text-on-accent',
        cuisine: 'bg-[--cuisine] text-[#160a02]',
        mint: 'bg-mint-soft text-mint border border-mint/25',
        danger: 'bg-danger-soft text-danger border border-danger/25',
        warn: 'bg-[#2a2109] text-warn border border-warn/25',
      },
      size: {
        xs: 'px-2 py-[3px] text-[10.5px]',
        sm: 'px-2.5 py-1 text-[11.5px]',
        md: 'px-3 py-1.5 text-[13px]',
      },
      mono: { true: 'font-mono tracking-wide', false: '' },
    },
    defaultVariants: { tone: 'neutral', size: 'sm', mono: false },
  },
);

export interface BadgeProps extends VariantProps<typeof badge> {
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}

export function Badge({ children, className, icon, tone, size, mono }: BadgeProps) {
  return (
    <span className={cn(badge({ tone, size, mono }), className)}>
      {icon}
      {children}
    </span>
  );
}
