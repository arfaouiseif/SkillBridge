// Average of the ratings, rounded to one decimal (null when there is no review)
export function averageRating(sum: number, count: number): number | null {
  return count === 0 ? null : Math.round((sum / count) * 10) / 10;
}

// Weighted rating used to rank teachers (formula in docs/openapi.yaml):
// a prior of 3 reviews at 3.5, so one lucky 5-star review does not beat many good ones.
// Used by the recommendations in the next step.
export const PRIOR_MEAN = 3.5;
export const PRIOR_WEIGHT = 3;

export function weightedRating(sum: number, count: number): number {
  return (sum + PRIOR_WEIGHT * PRIOR_MEAN) / (count + PRIOR_WEIGHT);
}