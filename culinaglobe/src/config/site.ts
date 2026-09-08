export const SITE = {
  name: 'CulinaGlobe',
  tagline: 'Cook the world, one kitchen at a time.',
  description:
    'Find and cook the famous dishes of the world. Structured recipes that scale to your table and turn into one shopping list.',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  locale: 'en',
  contactEmail: 'hello@culinaglobe.com',
} as const;

/** The claim we never make, rendered on every recipe. ADR-022. */
export const ALLERGEN_DISCLAIMER =
  'Allergen information is derived from the published ingredient list and may be incomplete. Brands, substitutions and shared equipment can introduce allergens we cannot see. Always check the packaging of everything you use.';
