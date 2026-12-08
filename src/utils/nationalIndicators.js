export function hashUnit(value) {
  let hash = 2166136261;
  for (const character of value) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

export function createSyntheticIndicators(seed) {
  const htnPrevPct = 14 + hashUnit(`${seed}:htn`) * 23;
  const diabetesPrevPct = 2 + hashUnit(`${seed}:diabetes`) * 8;
  const undiagnosedGapPct = 30 + hashUnit(`${seed}:gap`) * 40;
  const distanceKm = 0.5 + hashUnit(`${seed}:distance`) * 19.5;
  const posbinduCoveragePct = 25 + hashUnit(`${seed}:posbindu`) * 65;
  const povertyRatePct = 5 + hashUnit(`${seed}:poverty`) * 35;
  const htnFraction = htnPrevPct / 100;
  const diabetesFraction = diabetesPrevPct / 100;
  const targetHighRiskPrev =
    (htnFraction +
      diabetesFraction -
      0.4 * htnFraction * diabetesFraction) *
    (undiagnosedGapPct / 100);

  return {
    htnPrevPct,
    diabetesPrevPct,
    undiagnosedGapPct,
    distanceKm,
    posbinduCoveragePct,
    povertyRatePct,
    targetHighRiskPrev,
  };
}
