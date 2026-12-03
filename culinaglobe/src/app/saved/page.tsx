import type { Metadata } from 'next';
import { getRepositories } from '@/lib/data/local/repositories';
import { SavedView } from '@/features/kitchen/components/SavedView';
import { AccountGate } from '@/features/auth/components/AccountGate';

export const revalidate = 3600;

// A device-local list. Nothing here is shared, so nothing here is indexable.
export const metadata: Metadata = {
  title: 'Saved recipes',
  robots: { index: false, follow: false },
};

export default async function SavedPage() {
  // The catalogue is small enough to ship whole and filter on the client, which
  // keeps this page static and the saved list entirely on the device (ADR-012).
  const result = await getRepositories().recipes.list({ pageSize: 500, sort: 'title' });
  return (
    <AccountGate feature="save">
      <SavedView catalogue={result.ok ? result.value.items : []} />
    </AccountGate>
  );
}
