export interface SyntheticIndicators {
  htnPrevPct: number;
  diabetesPrevPct: number;
  undiagnosedGapPct: number;
  distanceKm: number;
  posbinduCoveragePct: number;
  povertyRatePct: number;
  targetHighRiskPrev: number;
}

export function hashUnit(value: string): number;
export function createSyntheticIndicators(seed: string): SyntheticIndicators;
