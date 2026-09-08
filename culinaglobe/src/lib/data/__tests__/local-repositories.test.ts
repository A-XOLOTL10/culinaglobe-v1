import { getRepositories } from '../local/repositories';
import { runRepositoryContract } from './repository-contract';

// The V1 adapter, held to the same contract the V2 Supabase adapter will be.
runRepositoryContract('local seed adapter', () => getRepositories());
