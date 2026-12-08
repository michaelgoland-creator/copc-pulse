import type { VillageRecord } from '../types/copc';

export type CvSgiTierLabel = 'Rendah' | 'Sedang' | 'Tinggi' | 'Sangat tinggi';

export interface CvSgiTierStyle {
  label: CvSgiTierLabel;
  hex: string;
  badgeClass: string;
  tileClass: string;
  dotClass: string;
}

export const SCREENING_SENSITIVITY = 0.88;

export interface WeightParams {
  w1: number;
  w2: number;
  w3: number;
}

export interface NormalizedWeights {
  w1: number;
  w2: number;
  w3: number;
}

export interface VillageAllocationRow {
  village: VillageRecord;
  customCvSgi: number;
  tier: CvSgiTierStyle;
  quotaA: number;
  quotaB: number;
  quotaC: number;
  covPctA: number;
  covPctB: number;
  covPctC: number;
  expectedCasesA: number;
  expectedCasesB: number;
  expectedCasesC: number;
}

export interface PolicyAggregateMetrics {
  totalScreened: number;
  expectedDetected: number;
  yieldPct: number;
  nns: number;
  outreachCI: number;
}

export interface SimulationOutput {
  totalBudget: number;
  normalizedWeights: NormalizedWeights;
  rows: VillageAllocationRow[];
  policyA: PolicyAggregateMetrics;
  policyB: PolicyAggregateMetrics;
  policyC: PolicyAggregateMetrics;
}

/**
 * Classifies a CV-SGI score (0-1) into public-health priority tiers.
 */
export function getCvSgiTier(score: number): CvSgiTierStyle {
  if (score >= 0.7) {
    return {
      label: 'Sangat tinggi',
      hex: '#be123c',
      badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
      tileClass:
        'bg-rose-50/90 border-rose-300 hover:border-rose-500 text-rose-950',
      dotClass: 'bg-rose-600',
    };
  }
  if (score >= 0.5) {
    return {
      label: 'Tinggi',
      hex: '#d97706',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      tileClass:
        'bg-amber-50/90 border-amber-300 hover:border-amber-500 text-amber-950',
      dotClass: 'bg-amber-500',
    };
  }
  if (score >= 0.25) {
    return {
      label: 'Sedang',
      hex: '#0f766e',
      badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
      tileClass:
        'bg-teal-50/80 border-teal-300 hover:border-teal-500 text-teal-950',
      dotClass: 'bg-teal-600',
    };
  }
  return {
    label: 'Rendah',
    hex: '#059669',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    tileClass:
      'bg-emerald-50/80 border-emerald-300 hover:border-emerald-500 text-emerald-950',
    dotClass: 'bg-emerald-600',
  };
}

/**
 * Normalizes the three CV-SGI component weights to sum to 1.0.
 */
export function normalizeWeights(weights: WeightParams): NormalizedWeights {
  const sum = weights.w1 + weights.w2 + weights.w3;
  if (sum <= 0) {
    return { w1: 0.4, w2: 0.35, w3: 0.25 };
  }
  return {
    w1: weights.w1 / sum,
    w2: weights.w2 / sum,
    w3: weights.w3 / sum,
  };
}

/**
 * Constrained water-filling allocation with per-village minimum coverage floor,
 * per-village maximum cap, and Hamilton largest-remainder integer rounding.
 */
export function waterFillWithFloorAndCap(
  nArr: number[],
  weights: number[],
  totalBudget: number,
  floorPct: number,
  capRatio = 0.9,
): number[] {
  const m = nArr.length;
  if (m === 0 || totalBudget <= 0) {
    return new Array<number>(m).fill(0);
  }

  const totalN = nArr.reduce((acc, n) => acc + n, 0);
  const clampedBudget = Math.min(Math.max(0, Math.round(totalBudget)), totalN);

  const effFloorRatio = Math.min(floorPct / 100, clampedBudget / Math.max(totalN, 1));
  const alloc = nArr.map((n) => effFloorRatio * n);
  const caps = nArr.map((n, i) => Math.max(alloc[i], Math.min(n, capRatio * n)));
  const capped = new Array<boolean>(m).fill(false);

  // Iteratively distribute remaining budget across uncapped villages
  for (let iter = 0; iter < m + 2; iter++) {
    const currentSum = alloc.reduce((acc, v) => acc + v, 0);
    const remaining = clampedBudget - currentSum;
    if (remaining <= 1e-7) break;

    let activeWeightSum = 0;
    for (let i = 0; i < m; i++) {
      if (!capped[i] && alloc[i] < caps[i] - 1e-9) {
        activeWeightSum += Math.max(0, weights[i]);
      }
    }

    const usePopFallback = activeWeightSum <= 1e-12;
    if (usePopFallback) {
      activeWeightSum = 0;
      for (let i = 0; i < m; i++) {
        if (!capped[i] && alloc[i] < caps[i] - 1e-9) {
          activeWeightSum += nArr[i];
        }
      }
    }

    if (activeWeightSum <= 1e-12) break;

    let anyNewlyCapped = false;
    for (let i = 0; i < m; i++) {
      if (capped[i] || alloc[i] >= caps[i] - 1e-9) continue;
      const w = usePopFallback ? nArr[i] : Math.max(0, weights[i]);
      const share = (remaining * w) / activeWeightSum;
      if (alloc[i] + share >= caps[i] - 1e-9) {
        alloc[i] = caps[i];
        capped[i] = true;
        anyNewlyCapped = true;
      } else {
        alloc[i] += share;
      }
    }

    if (!anyNewlyCapped) break;
  }

  // Hamilton largest-remainder integer rounding respecting [0, nArr[i]]
  const floored = alloc.map((val, i) => Math.min(nArr[i], Math.floor(val)));
  const remainders = alloc.map((val, i) => ({
    index: i,
    rem: val - floored[i],
  }));

  let deficit = clampedBudget - floored.reduce((acc, v) => acc + v, 0);
  if (deficit > 0) {
    remainders.sort((a, b) => b.rem - a.rem);
    for (let k = 0; k < remainders.length && deficit > 0; k++) {
      const idx = remainders[k].index;
      if (floored[idx] < nArr[idx]) {
        floored[idx] += 1;
        deficit -= 1;
      }
    }
  } else if (deficit < 0) {
    remainders.sort((a, b) => a.rem - b.rem);
    for (let k = 0; k < remainders.length && deficit < 0; k++) {
      const idx = remainders[k].index;
      if (floored[idx] > 0) {
        floored[idx] -= 1;
        deficit += 1;
      }
    }
  }

  return floored;
}

/**
 * Computes the Socioeconomic Concentration Index (CI) across villages ranked
 * from poorest to richest (poverty_rate_pct descending). Negative CI = pro-poor.
 */
export function computeOutreachCI(
  villages: VillageRecord[],
  quotas: number[],
): number {
  const totalPop = villages.reduce((acc, v) => acc + v.synthetic_n, 0);
  const totalOutreach = quotas.reduce((acc, q) => acc + q, 0);
  if (totalPop <= 0 || totalOutreach <= 0) return 0;

  const indexed = villages.map((v, idx) => ({
    village: v,
    quota: quotas[idx],
  }));

  indexed.sort((a, b) => {
    if (b.village.poverty_rate_pct !== a.village.poverty_rate_pct) {
      return b.village.poverty_rate_pct - a.village.poverty_rate_pct;
    }
    return b.village.deprivation_score - a.village.deprivation_score;
  });

  let prevP = 0;
  let prevL = 0;
  let ci = 0;

  for (const item of indexed) {
    const p = prevP + item.village.synthetic_n / totalPop;
    const l = prevL + item.quota / totalOutreach;
    ci += prevP * l - p * prevL;
    prevP = p;
    prevL = l;
  }

  return ci;
}

function summarizePolicy(
  villages: VillageRecord[],
  quotas: number[],
  sensitivity: number,
): PolicyAggregateMetrics {
  const totalScreened = quotas.reduce((acc, q) => acc + q, 0);
  let expectedDetected = 0;

  for (let i = 0; i < villages.length; i++) {
    const prev = villages[i].synthetic_high_risk_n / Math.max(villages[i].synthetic_n, 1);
    expectedDetected += quotas[i] * prev * sensitivity;
  }

  const yieldPct = totalScreened > 0 ? (expectedDetected / totalScreened) * 100 : 0;
  const nns = expectedDetected > 0 ? totalScreened / expectedDetected : 0;
  const outreachCI = computeOutreachCI(villages, quotas);

  return {
    totalScreened,
    expectedDetected,
    yieldPct,
    nns,
    outreachCI,
  };
}

/**
 * Runs real-time Policy A, Policy B, and Policy C simulation for custom
 * outreach capacity, floor, and CV-SGI weights.
 */
export function runOutreachSimulation(
  villages: VillageRecord[],
  capacityPct: number,
  floorPct: number,
  rawWeights: WeightParams,
  sensitivity = SCREENING_SENSITIVITY,
): SimulationOutput {
  const norm = normalizeWeights(rawWeights);
  const nArr = villages.map((v) => v.synthetic_n);
  const totalN = nArr.reduce((acc, n) => acc + n, 0);
  const totalBudget = Math.round((capacityPct / 100) * totalN);

  const customCvSgis = villages.map(
    (v) =>
      norm.w1 * v.risk_burden_score +
      norm.w2 * v.access_barrier_score +
      norm.w3 * v.deprivation_score,
  );

  // Policy A: Uniform proportional
  const quotasA = waterFillWithFloorAndCap(nArr, nArr, totalBudget, 0, 1.0);

  // Policy B: Facility/convenience-driven (scaled from baseline convenience pattern)
  const convenienceWeights = villages.map((v) => Math.max(v.quota_20_policy_b, 1));
  const quotasB = waterFillWithFloorAndCap(
    nArr,
    convenienceWeights,
    totalBudget,
    0,
    0.95,
  );

  // Policy C: COPC-Pulse equity-weighted
  const priorityWeights = villages.map((v, i) => v.synthetic_n * customCvSgis[i]);
  const quotasC = waterFillWithFloorAndCap(
    nArr,
    priorityWeights,
    totalBudget,
    floorPct,
    0.9,
  );

  const rows: VillageAllocationRow[] = villages.map((v, i) => {
    const prev = v.synthetic_high_risk_n / Math.max(v.synthetic_n, 1);
    const customCvSgi = customCvSgis[i];
    return {
      village: v,
      customCvSgi,
      tier: getCvSgiTier(customCvSgi),
      quotaA: quotasA[i],
      quotaB: quotasB[i],
      quotaC: quotasC[i],
      covPctA: (quotasA[i] / Math.max(v.synthetic_n, 1)) * 100,
      covPctB: (quotasB[i] / Math.max(v.synthetic_n, 1)) * 100,
      covPctC: (quotasC[i] / Math.max(v.synthetic_n, 1)) * 100,
      expectedCasesA: quotasA[i] * prev * sensitivity,
      expectedCasesB: quotasB[i] * prev * sensitivity,
      expectedCasesC: quotasC[i] * prev * sensitivity,
    };
  });

  return {
    totalBudget,
    normalizedWeights: norm,
    rows,
    policyA: summarizePolicy(villages, quotasA, sensitivity),
    policyB: summarizePolicy(villages, quotasB, sensitivity),
    policyC: summarizePolicy(villages, quotasC, sensitivity),
  };
}

/**
 * Generates and triggers a CSV download of the custom Puskesmas outreach schedule.
 */
export function downloadOutreachScheduleCsv(
  simulation: SimulationOutput,
  capacityPct: number,
  floorPct: number,
): void {
  const headers = [
    'ID_Kalurahan',
    'Nama_Desa',
    'Provinsi',
    'Kabupaten_Kota',
    'Kecamatan',
    'Jenis_Wilayah',
    'Penduduk_Simulasi',
    'Penduduk_Miskin_Persen',
    'Jarak_ke_Puskesmas_km',
    'Skor_Prioritas',
    'Tingkat_Prioritas',
    'A_Jatah_Dibagi_Rata',
    'A_Cakupan_Persen',
    'B_Jatah_Pola_Lama',
    'B_Cakupan_Persen',
    'C_Jatah_Sesuai_Kebutuhan',
    'C_Cakupan_Persen',
    'C_Perkiraan_Temuan_Berisiko',
  ];

  const sortedRows = [...simulation.rows].sort(
    (a, b) => b.customCvSgi - a.customCvSgi,
  );

  const escapeCsv = (val: string | number): string => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(','),
    ...sortedRows.map((r) =>
      [
        r.village.kalurahan_id,
        r.village.kalurahan_name,
        r.village.province_name,
        r.village.cluster_region,
        r.village.district_name,
        r.village.urban_rural,
        r.village.synthetic_n,
        r.village.poverty_rate_pct.toFixed(1),
        r.village.dist_puskesmas_km.toFixed(1),
        r.customCvSgi.toFixed(4),
        r.tier.label,
        r.quotaA,
        r.covPctA.toFixed(1),
        r.quotaB,
        r.covPctB.toFixed(1),
        r.quotaC,
        r.covPctC.toFixed(1),
        r.expectedCasesC.toFixed(1),
      ]
        .map(escapeCsv)
        .join(','),
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `copc_pulse_outreach_schedule_cap${capacityPct}_floor${floorPct}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
