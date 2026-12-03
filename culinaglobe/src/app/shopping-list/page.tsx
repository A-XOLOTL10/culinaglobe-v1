import type { Metadata } from 'next';
import { ShoppingListView } from '@/features/kitchen/components/ShoppingListView';
import { AccountGate } from '@/features/auth/components/AccountGate';

export const metadata: Metadata = {
  title: 'Shopping list',
  robots: { index: false, follow: false },
};

export default function ShoppingListPage() {
  return (
    <AccountGate feature="list">
      <ShoppingListView />
    </AccountGate>
  );
}
