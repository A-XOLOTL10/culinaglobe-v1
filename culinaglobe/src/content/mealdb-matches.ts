/**
 * Seed dishes that TheMealDB genuinely has — checked by hand on 2026-12-08.
 * Used only for each meal's PHOTO and YOUTUBE link (`pnpm mealdb:media`);
 * our own recipe text stays the source for ingredients and method.
 *
 * Matched by TheMealDB meal ID (stable). Near-misses are left out on purpose:
 * "Lamb Biryani" is not our chicken biryani, "Rogaliki" cookies are not a
 * croissant, "Teriyaki Chicken Casserole" is not chicken teriyaki.
 * None of our Nigerian or Ghanaian dishes exist in TheMealDB.
 */
export interface MealDbMatch {
  /** Our seed-dish slug. */
  slug: string;
  /** TheMealDB idMeal. */
  mealId: string;
  /** TheMealDB's name, for humans reading this file. */
  name: string;
}

export const MEALDB_MATCHES: readonly MealDbMatch[] = [
  { slug: 'pizza-margherita', mealId: '53014', name: 'Pizza Express Margherita' },
  { slug: 'spaghetti-carbonara', mealId: '52982', name: 'Spaghetti alla Carbonara' },
  { slug: 'lasagne-alla-bolognese', mealId: '52844', name: 'Lasagne' },
  { slug: 'osso-buco', mealId: '52810', name: 'Osso Buco alla Milanese' },
  { slug: 'chicken-karaage', mealId: '52831', name: 'Chicken Karaage' },
  { slug: 'sushi-platter', mealId: '53065', name: 'Sushi' },
  { slug: 'katsu-curry', mealId: '52820', name: 'Katsu Chicken curry' },
  { slug: 'churros', mealId: '53153', name: 'Churros' },
  { slug: 'dal-tadka', mealId: '52785', name: 'Dal fry' },
  { slug: 'rogan-josh', mealId: '52808', name: 'Lamb Rogan josh' },
  { slug: 'tandoori-chicken', mealId: '52806', name: 'Tandoori chicken' },
  { slug: 'tom-kha-gai', mealId: '53207', name: 'Tom kha gai' },
  { slug: 'pad-thai', mealId: '53191', name: 'Pad Thai' },
  { slug: 'thai-green-curry', mealId: '52814', name: 'Thai Green Curry' },
  { slug: 'tom-yum-goong', mealId: '53194', name: 'Tom yum soup with prawns' },
  { slug: 'massaman-curry', mealId: '52827', name: 'Massaman Beef curry' },
  { slug: 'khao-pad', mealId: '53198', name: 'Thai fried rice with prawns & peas' },
  { slug: 'panang-curry', mealId: '53192', name: 'Panang chicken curry (kaeng panang gai)' },
  { slug: 'soupe-a-loignon-gratinee', mealId: '52903', name: 'French Onion Soup' },
  { slug: 'coq-au-vin', mealId: '52832', name: 'Coq au vin' },
  { slug: 'ratatouille', mealId: '52908', name: 'Ratatouille' },
  { slug: 'creme-brulee', mealId: '52917', name: 'White chocolate creme brulee' },
  { slug: 'tarte-tatin', mealId: '52909', name: 'Tarte Tatin' },
];
