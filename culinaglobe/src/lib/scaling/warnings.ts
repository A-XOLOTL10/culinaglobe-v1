export type ScalingWarningCode =
  | 'FIXED_INGREDIENT'
  | 'NONLINEAR_INGREDIENT'
  | 'PARTIAL_COUNT'
  | 'TIMING_ADVISORY'
  | 'CLAMPED_SERVINGS';

export interface ScalingWarning {
  code: ScalingWarningCode;
  ingredientSlug?: string;
  message: string;
}

export const WARNING_TEXT: Record<ScalingWarningCode, (name?: string) => string> = {
  FIXED_INGREDIENT: (name) =>
    `${name ?? 'This ingredient'} does not scale — the original amount is still right.`,
  NONLINEAR_INGREDIENT: (name) =>
    `${name ?? 'This ingredient'} has been scaled, but it does not scale cleanly. Add most of it, taste, then adjust.`,
  PARTIAL_COUNT: (name) =>
    `You need a part of a whole ${name ?? 'item'}. Round to what makes sense in your kitchen.`,
  TIMING_ADVISORY: () =>
    'Cooking times are for the original quantity. A bigger batch can take longer to heat through and may not fit one pan.',
  CLAMPED_SERVINGS: () =>
    'That is outside the range this recipe works at, so it has been adjusted.',
};
