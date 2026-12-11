import { GridSkeleton } from '@/components/patterns/GridSkeleton';

// Kept off the root layout on purpose: a root loading screen makes every
// response stream, so missing pages could only return 200 instead of 404.
export default GridSkeleton;
