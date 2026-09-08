import type { RecipeSeed } from '../types';
import { WEST_AFRICA } from './west-africa';
import { EUROPE } from './europe';
import { ASIA } from './asia';
import { AMERICAS } from './americas';

export const ALL_RECIPE_SEEDS: RecipeSeed[] = [...WEST_AFRICA, ...ASIA, ...EUROPE, ...AMERICAS];
