import type {
  DistrictData,
  NationalRegencyData,
  NationalVillage,
  VillageRecord,
} from '../types/copc';
import { waterFillWithFloorAndCap } from './allocator';
import { createSyntheticIndicators, hashUnit } from './nationalIndicators.js';

function normalize(values: number[]): number[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  return values.map((value) => (range === 0 ? 0 : (value - min) / range));
}

function round4(value: number): number {
  return Number(value.toFixed(4));
}

function buildVillageRecords(
  villages: NationalVillage[],
  regencyName: string,
  districtName: string,
  provinceName: string,
): VillageRecord[] {
  const priors = villages.map((village) => {
    return {
      village,
      ...createSyntheticIndicators(village.code),
    };
  });

  const htnNormalized = normalize(priors.map((row) => row.htnPrevPct));
  const diabetesNormalized = normalize(
    priors.map((row) => row.diabetesPrevPct),
  );
  const gapNormalized = normalize(priors.map((row) => row.undiagnosedGapPct));
  const distanceNormalized = normalize(priors.map((row) => row.distanceKm));
  const posbinduNormalized = normalize(
    priors.map((row) => row.posbinduCoveragePct),
  );
  const povertyNormalized = normalize(priors.map((row) => row.povertyRatePct));

  return priors.map((row, index) => {
    const riskBurdenScore =
      0.4 * htnNormalized[index] +
      0.2 * diabetesNormalized[index] +
      0.4 * gapNormalized[index];
    const accessBarrierScore =
      0.55 * distanceNormalized[index] +
      0.45 * (1 - posbinduNormalized[index]);
    const deprivationScore = povertyNormalized[index];
    const cvSgi =
      0.4 * riskBurdenScore +
      0.35 * accessBarrierScore +
      0.25 * deprivationScore;
    const population = row.village.population;
    const highRiskCount = Math.round(population * row.targetHighRiskPrev);

    return {
      kalurahan_id: row.village.code,
      kalurahan_name: row.village.name,
      province_name: provinceName,
      cluster_region: regencyName,
      district_name: districtName,
      urban_rural:
        row.village.settlementType === 'Kelurahan'
          ? 'Urban'
          : row.village.settlementType === 'Desa'
            ? 'Rural'
            : 'Rural',
      pop_adult_est: Math.round(
        population * (0.6 + hashUnit(`${row.village.code}:adult-share`) * 0.2),
      ),
      poverty_rate_pct: Number(row.povertyRatePct.toFixed(1)),
      dist_puskesmas_km: Number(row.distanceKm.toFixed(1)),
      htn_prev_pct: Number(row.htnPrevPct.toFixed(1)),
      dm_prev_pct: Number(row.diabetesPrevPct.toFixed(1)),
      undiagnosed_gap_pct: Number(row.undiagnosedGapPct.toFixed(1)),
      posbindu_coverage_pct: Number(row.posbinduCoveragePct.toFixed(1)),
      risk_burden_score: round4(riskBurdenScore),
      access_barrier_score: round4(accessBarrierScore),
      deprivation_score: round4(deprivationScore),
      cv_sgi: round4(cvSgi),
      target_high_risk_prev: Number(row.targetHighRiskPrev.toFixed(5)),
      synthetic_n: population,
      synthetic_high_risk_n: highRiskCount,
      synthetic_high_risk_pct:
        population > 0 ? Number(((highRiskCount / population) * 100).toFixed(2)) : 0,
      quota_20_policy_a: 0,
      quota_20_policy_b: 0,
      quota_20_policy_c: 0,
    };
  });
}

function addBenchmarkQuotas(villages: VillageRecord[]): VillageRecord[] {
  const populations = villages.map((village) => village.synthetic_n);
  const totalPopulation = populations.reduce((sum, value) => sum + value, 0);
  const budget = Math.round(totalPopulation * 0.2);
  const convenienceWeights = villages.map(
    (village) =>
      village.synthetic_n *
      Math.max(
        (1 - village.access_barrier_score + 0.15) *
          (1 - 0.55 * village.deprivation_score),
        0.05,
      ),
  );
  const priorityWeights = villages.map(
    (village) => village.synthetic_n * Math.pow(village.cv_sgi + 0.05, 1.5),
  );
  const quotasA = waterFillWithFloorAndCap(populations, populations, budget, 0, 1);
  const quotasB = waterFillWithFloorAndCap(
    populations,
    convenienceWeights,
    budget,
    0,
    1,
  );
  const quotasC = waterFillWithFloorAndCap(
    populations,
    priorityWeights,
    budget,
    5,
    0.9,
  );

  return villages.map((village, index) => ({
    ...village,
    quota_20_policy_a: quotasA[index],
    quota_20_policy_b: quotasB[index],
    quota_20_policy_c: quotasC[index],
  }));
}

export function createNationalDistrictData(
  data: NationalRegencyData,
  districtCode: string,
  villageCode = '',
  provinceName = 'Indonesia',
): DistrictData | null {
  const district = data.districts.find((item) => item.code === districtCode);
  if (!district) return null;

  const allVillages = addBenchmarkQuotas(
    buildVillageRecords(
      district.villages,
      data.regency.name,
      district.name,
      provinceName,
    ),
  );
  const villages = villageCode
    ? allVillages.filter((village) => village.kalurahan_id === villageCode)
    : allVillages;
  if (villages.length === 0) return null;

  const totalPopulation = villages.reduce(
    (sum, village) => sum + village.synthetic_n,
    0,
  );
  const totalHighRisk = villages.reduce(
    (sum, village) => sum + village.synthetic_high_risk_n,
    0,
  );

  return {
    metadata: {
      project: 'SOROT — Simulasi Nasional',
      region_reference: `${data.regency.name}, ${district.name}`,
      disclaimer:
        'Indikator kesehatan, ekonomi, dan populasi desa/kecamatan adalah sintetis. Populasi desa dibagi secara deterministik agar jumlahnya sama dengan total kabupaten/kota pada sumber agregat.',
      seed: 2026,
      total_synthetic_n: totalPopulation,
      total_high_risk_n: totalHighRisk,
      overall_high_risk_pct:
        totalPopulation > 0
          ? Number(((totalHighRisk / totalPopulation) * 100).toFixed(1))
          : 0,
      default_weights: {
        risk_burden: 0.4,
        access_barrier: 0.35,
        deprivation: 0.25,
      },
      min_floor_pct: 5,
    },
    villages,
  };
}
