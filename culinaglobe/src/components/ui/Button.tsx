import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from './Slot';
import { cn } from '@/lib/utils';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

const button = cva(
  'inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap transition-colors ' +
    'disabled:pointer-events-none disabled:opacity-50 select-none',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-text-on-accent hover:bg-accent-hot',
        secondary:
          'bg-surface-2 text-text border border-line hover:bg-surface-hover hover:border-line-strong',
        ghost: 'text-text-muted hover:text-text hover:bg-surface-2',
        mint: 'bg-mint text-[#04140d] hover:brightness-110',
        outline: 'border border-line-strong text-text hover:bg-surface-2',
      },
      size: {
        sm: 'h-8 rounded-(--radius-xs) px-3 text-[13px]',
        md: 'h-10 rounded-(--radius-sm) px-4 text-sm',
        lg: 'h-12 rounded-(--radius-sm) px-6 text-[15px]',
      },
      block: { true: 'w-full', false: '' },
    },
    defaultVariants: { variant: 'primary', size: 'md', block: false },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> {
  asChild?: boolean;
  iconStart?: ReactNode;
  iconEnd?: ReactNode;
}

export function Button({
  className,
  variant,
  size,
  block,
  asChild = false,
  iconStart,
  iconEnd,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp className={cn(button({ variant, size, block }), className)} {...props}>
      {iconStart}
      {children}
      {iconEnd}
    </Comp>
  );
}
