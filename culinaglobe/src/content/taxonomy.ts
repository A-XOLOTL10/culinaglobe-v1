import type { CategorySeed, TagSeed } from './types';

export const CATEGORIES: CategorySeed[] = [
  { slug: 'main', name: 'Main', sortOrder: 10 },
  { slug: 'rice-grains', name: 'Rice & Grains', sortOrder: 20 },
  { slug: 'street-food', name: 'Street Food', sortOrder: 30 },
  { slug: 'soup-stew', name: 'Soup/Stew', sortOrder: 40 },
  { slug: 'side', name: 'Side', sortOrder: 50 },
  { slug: 'starter', name: 'Starter', sortOrder: 60 },
  { slug: 'dessert', name: 'Dessert', sortOrder: 70 },
  { slug: 'breakfast', name: 'Breakfast', sortOrder: 80 },
];

export const TAGS: TagSeed[] = [
  { slug: 'vegetarian', name: 'Vegetarian', kind: 'dietary' },
  { slug: 'vegan', name: 'Vegan', kind: 'dietary' },
  { slug: 'gluten-free', name: 'Gluten-free', kind: 'dietary' },
  { slug: 'dairy-free', name: 'Dairy-free', kind: 'dietary' },
  { slug: 'grilled', name: 'Grilled', kind: 'technique' },
  { slug: 'fried', name: 'Fried', kind: 'technique' },
  { slug: 'braised', name: 'Braised', kind: 'technique' },
  { slug: 'baked', name: 'Baked', kind: 'technique' },
  { slug: 'one-pot', name: 'One pot', kind: 'technique' },
  { slug: 'stir-fried', name: 'Stir-fried', kind: 'technique' },
  { slug: 'weeknight', name: 'Weeknight', kind: 'occasion' },
  { slug: 'celebration', name: 'Celebration', kind: 'occasion' },
  { slug: 'comfort-food', name: 'Comfort food', kind: 'occasion' },
  { slug: 'spicy', name: 'Spicy', kind: 'texture' },
  { slug: 'creamy', name: 'Creamy', kind: 'texture' },
  { slug: 'crispy', name: 'Crispy', kind: 'texture' },
];
