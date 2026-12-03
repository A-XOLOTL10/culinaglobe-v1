'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Cookie } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { notify } from '@/features/notify/notify';
import { saveConsent, useConsent } from './consentClient';

/**
 * Asks once. Two equal buttons — "Accept" is not made bigger or brighter than
 * "Essential only", because regulators (EU, UK) treat a nudged choice as no
 * real choice. Until someone answers, nothing is tracked.
 */
export function ConsentBanner() {
  const consent = useConsent();
  const [saving, setSaving] = useState(false);

  // undefined = still hydrating; a choice = already answered.
  if (consent !== null) return null;

  async function choose(choice: 'all' | 'essential') {
    setSaving(true);
    await saveConsent(choice);
    setSaving(false);
    notify({
      id: 'consent',
      icon: 'info',
      title: choice === 'all' ? 'Cookie choice saved' : 'Essential cookies only',
      description:
        choice === 'all'
          ? 'Thank you. You can change this any time in the Privacy Notice or your account.'
          : 'Nothing is measured. You can change this any time in the Privacy Notice.',
    });
  }

  return (
    <section
      aria-label="Cookie choice"
      className="border-line bg-surface/95 fixed inset-x-3 bottom-3 z-(--z-toast) mx-auto max-w-3xl rounded-(--radius-lg) border p-4 shadow-2xl backdrop-blur-xl sm:inset-x-6 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Cookie size={22} className="text-accent hidden shrink-0 sm:block" aria-hidden />
        <p className="text-text-muted flex-1 text-[13.5px] leading-relaxed">
          We use essential cookies to keep you signed in. With your OK we also measure time on site
          and which dishes you open, to improve CulinaGlobe and, later, show relevant ads. Never
          your allergies or health info.{' '}
          <Link href="/privacy#cookies" className="text-text underline">
            Details
          </Link>
        </p>
        <div className="flex shrink-0 gap-2">
          <Button variant="secondary" disabled={saving} onClick={() => choose('essential')}>
            Essential only
          </Button>
          <Button variant="secondary" disabled={saving} onClick={() => choose('all')}>
            Accept
          </Button>
        </div>
      </div>
    </section>
  );
}
