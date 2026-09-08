import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Minimal `asChild` implementation: merges our props onto the single child
 * element so a Button can render as a Next <Link> without an extra wrapper.
 */
export function Slot({
  children,
  className,
  ...props
}: { children?: ReactNode; className?: string } & Record<string, unknown>) {
  const child = Children.only(children);
  if (!isValidElement(child)) return null;

  const childProps = child.props as { className?: string };
  return cloneElement(child as ReactElement<Record<string, unknown>>, {
    ...props,
    className: cn(className, childProps.className),
  });
}
