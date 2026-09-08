import type { Metadata } from 'next';
import { ShoppingListView } from '@/features/kitchen/components/ShoppingListView';

export const metadata: Metadata = {
  title: 'Shopping list',
  robots: { index: false, follow: false },
};

export default function ShoppingListPage() {
  return <ShoppingListView />;
}
