'use client';

import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { LOCKED_FEATURE_COPY, type LockedFeature } from '@/lib/auth/gate';
import { Button } from '@/components/ui/Button';
import { authConfigured } from '../config';
import { useAuth } from '../AuthProvider';

/**
 * Wrap a page or section that needs an account. Signed in: shows the
 * children. Signed out: a short explanation and one button — never a dead end,
 * and the rest of the site stays open. Accounts not configured: shows the
 * children (nothing is ever locked with no way in).
 */
export function AccountGate({
  feature,
  children,
}: {
  feature: LockedFeature;
  children: ReactNode;
}) {
  const { status, openSignUp } = useAuth();

  if (!authConfigured || status === 'signed-in') return <>{children}</>;

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6" aria-busy="true">
        <div className="bg-surface-2 h-40 animate-pulse rounded-(--radius-lg)" />
      </div>
    );
  }

  const copy = LOCKED_FEATURE_COPY[feature];
  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="border-line bg-surface rounded-(--radius-lg) border p-6 text-center sm:p-8">
        <span className="bg-accent-soft text-accent mx-auto grid h-12 w-12 place-items-center rounded-full">
          <Lock size={20} aria-hidden />
        </span>
        <h1 className="display-italic mt-4 text-[1.8rem] leading-tight">{copy.title}</h1>
        <p className="text-text-muted mx-auto mt-2 max-w-md text-[15px] leading-relaxed">
          {copy.body}
        </p>
        <Button size="lg" className="mt-6" onClick={() => openSignUp(feature)}>
          Create a free account
        </Button>
        <p className="text-text-dim mt-3 text-[13px]">
          Recipes and videos stay free to browse without one.
        </p>
      </div>
    </div>
  );
}
