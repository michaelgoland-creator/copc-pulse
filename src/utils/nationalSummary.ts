import type {
  NationalRegencyPriority,
  NationalRegencySummaryRecord,
} from '../types/copc';

function normalize(values: number[]): number[] {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  return values.map((value) => (range === 0 ? 0 : (value - min) / range));
}

function round4(value: number): number {
  return Number(value.toFixed(4));
}

export function scoreNationalRegencies(
  regencies: NationalRegencySummaryRecord[],
): NationalRegencyPriority[] {
  const htn = normalize(regencies.map((region) => region.htnPrevPct));
  const diabetes = normalize(
    regencies.map((region) => region.diabetesPrevPct),
  );
  const undiagnosed = normalize(
    regencies.map((region) => region.undiagnosedGapPct),
  );
  const distance = normalize(regencies.map((region) => region.distanceKm));
  const posbindu = normalize(
    regencies.map((region) => region.posbinduCoveragePct),
  );
  const poverty = normalize(regencies.map((region) => region.povertyRatePct));

  return regencies.map((region, index) => {
    const riskBurdenScore =
      0.4 * htn[index] + 0.2 * diabetes[index] + 0.4 * undiagnosed[index];
    const accessBarrierScore =
      0.55 * distance[index] + 0.45 * (1 - posbindu[index]);
    const deprivationScore = poverty[index];

    return {
      ...region,
      riskBurdenScore: round4(riskBurdenScore),
      accessBarrierScore: round4(accessBarrierScore),
      deprivationScore: round4(deprivationScore),
      cvSgi: round4(
        0.4 * riskBurdenScore +
          0.35 * accessBarrierScore +
          0.25 * deprivationScore,
      ),
    };
  });
}
