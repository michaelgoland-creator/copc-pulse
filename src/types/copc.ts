export interface DefaultWeights {
  risk_burden: number;
  access_barrier: number;
  deprivation: number;
}

export interface DistrictMetadata {
  project: string;
  region_reference: string;
  disclaimer: string;
  seed: number;
  total_synthetic_n: number;
  total_high_risk_n: number;
  overall_high_risk_pct: number;
  default_weights: DefaultWeights;
  min_floor_pct: number;
}

export interface VillageRecord {
  kalurahan_id: string;
  kalurahan_name: string;
  province_name: string;
  cluster_region: string;
  district_name: string;
  urban_rural: string;
  pop_adult_est: number;
  poverty_rate_pct: number;
  dist_puskesmas_km: number;
  htn_prev_pct: number;
  dm_prev_pct: number;
  undiagnosed_gap_pct: number;
  posbindu_coverage_pct: number;
  risk_burden_score: number;
  access_barrier_score: number;
  deprivation_score: number;
  cv_sgi: number;
  target_high_risk_prev: number;
  synthetic_n: number;
  synthetic_high_risk_n: number;
  synthetic_high_risk_pct: number;
  quota_20_policy_a: number;
  quota_20_policy_b: number;
  quota_20_policy_c: number;
}

export interface DistrictData {
  metadata: DistrictMetadata;
  villages: VillageRecord[];
}

export interface NationalRegion {
  code: string;
  name: string;
  population: number;
}

export interface NationalProvince extends NationalRegion {
  regencies: NationalRegion[];
}

export interface NationalRegionIndex {
  metadata: {
    administrativeSource: string;
    administrativeSourceUrl: string;
    populationSourceUrl: string;
    sourceLicense: string;
    populationCoverage: string;
    healthAndEconomicIndicators: string;
    countryPopulation: number;
    provinceCount: number;
    regencyCount: number;
    districtCount: number;
    villageCount: number;
  };
  provinces: NationalProvince[];
}

export interface NationalVillage extends NationalRegion {
  populationOrigin: 'simulasi';
  settlementType: string;
}

export interface NationalDistrict extends NationalRegion {
  populationOrigin: 'simulasi';
  villages: NationalVillage[];
}

export interface NationalRegencyData {
  regency: NationalRegion & { populationOrigin: 'source' };
  districts: NationalDistrict[];
}

export interface NationalRegencySummaryRecord {
  code: string;
  name: string;
  provinceCode: string;
  provinceName: string;
  population: number;
  simulatedHighRiskN: number;
  htnPrevPct: number;
  diabetesPrevPct: number;
  undiagnosedGapPct: number;
  povertyRatePct: number;
  distanceKm: number;
  posbinduCoveragePct: number;
}

export interface NationalRegencySummaryData {
  metadata: {
    countryPopulation: number;
    provinceCount: number;
    regencyCount: number;
    populationNote: string;
    indicatorNote: string;
  };
  regencies: NationalRegencySummaryRecord[];
}

export interface NationalRegencyPriority extends NationalRegencySummaryRecord {
  riskBurdenScore: number;
  accessBarrierScore: number;
  deprivationScore: number;
  cvSgi: number;
}

export interface MetricWithUI {
  mean: number;
  ui_low: number;
  ui_high: number;
}

export interface ConcentrationCurvePoint {
  pop_pct: number;
  cum_outreach_pct: number;
  cum_cases_pct: number;
}

export interface PolicyBenchmarkResult {
  total_screened: number;
  detected_cases: MetricWithUI;
  yield_pct: MetricWithUI;
  nns: MetricWithUI;
  outreach_ci: MetricWithUI;
  case_detection_ci: MetricWithUI;
  concentration_curve: ConcentrationCurvePoint[];
}

export interface SensitivityPolicyPoint {
  yield_mean: number;
  yield_ui_low: number;
  yield_ui_high: number;
  nns_mean: number;
  outreach_ci_mean: number;
  detected_cases_mean: number;
}

export interface SensitivityPoint {
  capacity_pct: number;
  policy_a: SensitivityPolicyPoint;
  policy_b: SensitivityPolicyPoint;
  policy_c: SensitivityPolicyPoint;
}

export interface BenchmarkMetadata {
  seed: number;
  iterations: number;
  primary_capacity_pct: number;
  min_floor_pct: number;
  screening_sensitivity_mean: number;
}

export interface Comparisons20Pct {
  rel_yield_gain_c_vs_a_pct: number;
  rel_yield_gain_c_vs_b_pct: number;
  extra_cases_c_vs_a: number;
  extra_cases_c_vs_b: number;
}

export interface BenchmarkSummary {
  metadata: BenchmarkMetadata;
  primary_20pct: {
    policy_a: PolicyBenchmarkResult;
    policy_b: PolicyBenchmarkResult;
    policy_c: PolicyBenchmarkResult;
  };
  comparisons_20pct: Comparisons20Pct;
  sensitivity_analysis: SensitivityPoint[];
}
