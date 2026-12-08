"""
COPC-Pulse: Open-Data Cleaning, Calibrated Synthetic Population Generator,
and 1,000-Iteration Monte Carlo Outreach Policy Benchmark.

Outputs:
  - data/processed/cleaned_priors.csv
  - public/data/district_data.json
  - public/data/benchmark_summary.json
  - outputs/abstract_metrics_report.txt
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd
from scipy.optimize import brentq

# ---------------------------------------------------------------------------
# 1. Konfigurasi Global
# ---------------------------------------------------------------------------
SEED = 2026
TOTAL_SYNTHETIC_N = 15_000
N_ITERATIONS = 1_000
PRIMARY_CAPACITY = 0.20
SENSITIVITY_CAPACITIES = [0.10, 0.15, 0.20, 0.25, 0.30]
MIN_FLOOR_RATE = 0.05  # Lantai cakupan minimum 5% per kalurahan (Policy C)

# Bobot default CV-SGI
W_RISK = 0.40
W_ACCESS = 0.35
W_DEPRIVATION = 0.25

# Sensitivitas skrining lapangan kader/Posbindu ILP (Beta mean ~0.88)
SCREENING_SENS_ALPHA = 88.0
SCREENING_SENS_BETA = 12.0

ROOT = Path(__file__).resolve().parent.parent
RAW_CSV = ROOT / "data" / "raw" / "public_priors.csv"
CLEAN_CSV = ROOT / "data" / "processed" / "cleaned_priors.csv"
OUT_DISTRICT_JSON = ROOT / "public" / "data" / "district_data.json"
OUT_BENCHMARK_JSON = ROOT / "public" / "data" / "benchmark_summary.json"
OUT_REPORT_TXT = ROOT / "outputs" / "abstract_metrics_report.txt"


# ---------------------------------------------------------------------------
# 2. Fungsi Data Cleaning & Validasi
# ---------------------------------------------------------------------------
def clean_id_int(val: object) -> int:
    s = str(val).strip().replace(".", "").replace(" ", "")
    return int(s)


def clean_id_float(val: object) -> float:
    s = (
        str(val)
        .strip()
        .replace("%", "")
        .replace("km", "")
        .replace(" ", "")
        .replace(",", ".")
    )
    return float(s)


def minmax(series: pd.Series) -> pd.Series:
    denom = series.max() - series.min()
    if denom == 0:
        return pd.Series(np.zeros(len(series)), index=series.index)
    return (series - series.min()) / denom


def load_and_clean_priors(csv_path: Path) -> pd.DataFrame:
    df = pd.read_csv(csv_path, encoding="utf-8")

    df["pop_adult_est"] = df["pop_adult_est"].apply(clean_id_int)
    float_cols = [
        "poverty_rate_pct",
        "dist_puskesmas_km",
        "htn_prev_pct",
        "dm_prev_pct",
        "undiagnosed_gap_pct",
        "posbindu_coverage_pct",
    ]
    for col in float_cols:
        df[col] = df[col].apply(clean_id_float)

    # Validasi rentang nilai
    assert (df["pop_adult_est"] > 0).all(), "Populasi harus > 0"
    assert (df["dist_puskesmas_km"] > 0).all(), "Jarak ke Puskesmas harus > 0"
    for col in [
        "poverty_rate_pct",
        "htn_prev_pct",
        "dm_prev_pct",
        "undiagnosed_gap_pct",
        "posbindu_coverage_pct",
    ]:
        assert df[col].between(0, 100).all(), f"Kolom {col} di luar rentang 0-100%"

    # Normalisasi sub-komponen & perhitungan CV-SGI
    n_htn = minmax(df["htn_prev_pct"])
    n_dm = minmax(df["dm_prev_pct"])
    n_gap = minmax(df["undiagnosed_gap_pct"])
    n_dist = minmax(df["dist_puskesmas_km"])
    n_posbindu = minmax(df["posbindu_coverage_pct"])
    n_pov = minmax(df["poverty_rate_pct"])

    df["risk_burden_score"] = (0.40 * n_htn + 0.20 * n_dm + 0.40 * n_gap).round(4)
    df["access_barrier_score"] = (0.55 * n_dist + 0.45 * (1.0 - n_posbindu)).round(4)
    df["deprivation_score"] = n_pov.round(4)
    df["cv_sgi"] = (
        W_RISK * df["risk_burden_score"]
        + W_ACCESS * df["access_barrier_score"]
        + W_DEPRIVATION * df["deprivation_score"]
    ).round(4)

    # Estimasi prevalensi target kasus kardiometabolik risiko tinggi belum terdiagnosis
    # Koreksi overlap komorbiditas HTN & DM sebesar faktor 0.40
    p_htn = df["htn_prev_pct"] / 100.0
    p_dm = df["dm_prev_pct"] / 100.0
    p_any_ncd = p_htn + p_dm - 0.40 * (p_htn * p_dm)
    df["target_high_risk_prev"] = (p_any_ncd * (df["undiagnosed_gap_pct"] / 100.0)).round(5)

    # Alokasi ukuran populasi sintetis proporsional terhadap populasi publik (exact N=15.000)
    raw_n = df["pop_adult_est"] / df["pop_adult_est"].sum() * TOTAL_SYNTHETIC_N
    floored = np.floor(raw_n).astype(int)
    remainder = TOTAL_SYNTHETIC_N - floored.sum()
    top_idx = np.argsort(-(raw_n - floored))[:remainder]
    floored.iloc[top_idx] += 1
    df["synthetic_n"] = floored

    return df


# ---------------------------------------------------------------------------
# 3. Pembangkitan Populasi Sintetis Terkalibrasi (N = 15.000)
# ---------------------------------------------------------------------------
def sigmoid(x: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-x))


def generate_synthetic_population(
    df: pd.DataFrame, rng: np.random.Generator
) -> Tuple[List[Dict[str, np.ndarray]], np.ndarray]:
    """
    Menghasilkan individu sintetis per kalurahan dengan:
      - skor SES kontinu (lebih tinggi = lebih sejahtera, terkalibrasi poverty_rate_pct)
      - status high_risk biner (terkalibrasi exact via brentq ke target_high_risk_prev
        dengan gradien sosial-ekonomi realistis di dalam kalurahan)
    """
    ses_all = []
    hr_all = []
    v_ids = []

    for v_idx, row in df.iterrows():
        n_v = int(row["synthetic_n"])
        pov = float(row["poverty_rate_pct"]) / 100.0
        target_p = float(np.clip(row["target_high_risk_prev"], 0.01, 0.95))

        # Skor SES individu: rata-rata lebih rendah di kalurahan miskin
        ses_v = rng.normal(loc=1.0 - 2.2 * pov, scale=0.35, size=n_v)

        # Kalibrasi intercept logistik agar mean(P(high_risk)) == target_p
        # Koefisien negatif (-0.55) mencerminkan risiko tak terdiagnosis lebih tinggi pada SES rendah
        ses_std = (ses_v - ses_v.mean()) / (ses_v.std() + 1e-8)

        def mean_prob_diff(alpha: float) -> float:
            return float(sigmoid(alpha - 0.55 * ses_std).mean() - target_p)

        alpha_star = brentq(mean_prob_diff, -20.0, 20.0)
        probs = sigmoid(alpha_star - 0.55 * ses_std)
        hr_v = (rng.random(n_v) < probs).astype(np.int8)

        ses_all.append(ses_v)
        hr_all.append(hr_v)
        v_ids.append(np.full(n_v, v_idx, dtype=np.int32))

    ses_concat = np.concatenate(ses_all)
    hr_concat = np.concatenate(hr_all)
    v_concat = np.concatenate(v_ids)

    # Fractional socioeconomic rank r_i in (0, 1): 0 = termiskin, 1 = terkaya
    order = np.argsort(ses_concat, kind="mergesort")
    ranks = np.empty(len(ses_concat), dtype=np.float64)
    ranks[order] = (np.arange(len(ses_concat), dtype=np.float64) + 0.5) / len(ses_concat)
    rank_centered = ranks - 0.5

    # Kelompokkan kembali per kalurahan untuk akses cepat pada Monte Carlo
    village_arrays: List[Dict[str, np.ndarray]] = []
    for v_idx in range(len(df)):
        mask = v_concat == v_idx
        village_arrays.append(
            {
                "n": int(mask.sum()),
                "high_risk": hr_concat[mask],
                "rank_centered": rank_centered[mask],
                "rank": ranks[mask],
            }
        )

    return village_arrays, ranks


# ---------------------------------------------------------------------------
# 4. Algoritma Alokasi Kuota Outreach (3 Kebijakan)
# ---------------------------------------------------------------------------
def waterfill_allocate(
    weights: np.ndarray,
    caps: np.ndarray,
    total_budget: int,
    floors: np.ndarray | None = None,
) -> np.ndarray:
    """Distribusi kuota bulat eksak dengan lantai minimum (floor) dan batas populasi (cap)."""
    n_v = len(caps)
    alloc = np.zeros(n_v, dtype=np.int64) if floors is None else floors.astype(np.int64).copy()
    alloc = np.minimum(alloc, caps)

    remaining = int(total_budget - alloc.sum())
    if remaining <= 0:
        return alloc

    w = np.maximum(weights.astype(np.float64), 1e-9)

    while remaining > 0:
        headroom = caps - alloc
        active = headroom > 0
        if not np.any(active):
            break

        w_active = w * active
        if w_active.sum() <= 0:
            w_active = active.astype(np.float64)

        raw_add = remaining * (w_active / w_active.sum())
        add_floor = np.floor(raw_add).astype(np.int64)
        add_clipped = np.minimum(add_floor, headroom)

        if add_clipped.sum() == 0:
            # Bagikan sisa 1 per 1 berdasarkan largest remainder
            rem_scores = np.where(active, raw_add - add_floor, -1.0)
            best = np.argsort(-rem_scores)
            for idx in best:
                if remaining <= 0:
                    break
                if headroom[idx] > 0:
                    alloc[idx] += 1
                    headroom[idx] -= 1
                    remaining -= 1
            break

        alloc += add_clipped
        remaining -= int(add_clipped.sum())

    return alloc


def compute_policy_quotas(df: pd.DataFrame, capacity: float) -> Dict[str, np.ndarray]:
    caps = df["synthetic_n"].to_numpy(dtype=np.int64)
    total_k = int(round(capacity * caps.sum()))

    # Policy A: Equal Allocation (proporsi cakupan merata antar kalurahan)
    quotas_a = waterfill_allocate(weights=caps.astype(float), caps=caps, total_budget=total_k)

    # Policy B: Passive Clinic-Volume Allocation (Inverse Care Law: tinggi di akses mudah & rendah kemiskinan)
    passive_factor = (1.0 - df["access_barrier_score"].to_numpy() + 0.15) * (
        1.0 - 0.55 * df["deprivation_score"].to_numpy()
    )
    weights_b = caps * np.maximum(passive_factor, 0.05)
    quotas_b = waterfill_allocate(weights=weights_b, caps=caps, total_budget=total_k)

    # Policy C: COPC-Pulse Equity-Weighted Allocation + lantai minimum 5% per kalurahan
    floors_c = np.floor(MIN_FLOOR_RATE * caps).astype(np.int64)
    # Penekanan pangkat 1.5 pada CV-SGI mempertajam prioritas tanpa mengabaikan desa lantai 5%
    weights_c = caps * np.power(df["cv_sgi"].to_numpy() + 0.05, 1.5)
    quotas_c = waterfill_allocate(
        weights=weights_c, caps=caps, total_budget=total_k, floors=floors_c
    )

    return {"policy_a": quotas_a, "policy_b": quotas_b, "policy_c": quotas_c}


# ---------------------------------------------------------------------------
# 5. Simulasi Monte Carlo (1.000 Iterasi) & Kurva Konsentrasi Ekuitas
# ---------------------------------------------------------------------------
def run_monte_carlo(
    village_arrays: List[Dict[str, np.ndarray]],
    quotas: np.ndarray,
    n_iter: int,
    rng: np.random.Generator,
    capture_lorenz: bool = False,
) -> Dict[str, object]:
    yields = np.empty(n_iter, dtype=np.float64)
    nns_vals = np.empty(n_iter, dtype=np.float64)
    outreach_cis = np.empty(n_iter, dtype=np.float64)
    case_cis = np.empty(n_iter, dtype=np.float64)
    detected_counts = np.empty(n_iter, dtype=np.float64)

    total_screened = int(quotas.sum())
    decile_outreach_accum = np.zeros(10, dtype=np.float64)
    decile_cases_accum = np.zeros(10, dtype=np.float64)

    for it in range(n_iter):
        sens = rng.beta(SCREENING_SENS_ALPHA, SCREENING_SENS_BETA)
        det_total = 0
        sum_rc_outreach = 0.0
        sum_rc_cases = 0.0

        for v_idx, k_v in enumerate(quotas):
            if k_v <= 0:
                continue
            v_data = village_arrays[v_idx]
            idx = rng.choice(v_data["n"], size=int(k_v), replace=False)

            hr_sel = v_data["high_risk"][idx]
            rc_sel = v_data["rank_centered"][idx]
            det_mask = (hr_sel == 1) & (rng.random(int(k_v)) < sens)

            det_n = int(det_mask.sum())
            det_total += det_n
            sum_rc_outreach += float(rc_sel.sum())
            if det_n > 0:
                sum_rc_cases += float(rc_sel[det_mask].sum())

            if capture_lorenz:
                r_sel = v_data["rank"][idx]
                dec_idx = np.minimum((r_sel * 10).astype(int), 9)
                decile_outreach_accum += np.bincount(dec_idx, minlength=10)
                if det_n > 0:
                    decile_cases_accum += np.bincount(dec_idx[det_mask], minlength=10)

        yld = det_total / total_screened
        yields[it] = yld * 100.0
        nns_vals[it] = (1.0 / yld) if yld > 0 else np.nan
        outreach_cis[it] = (2.0 / total_screened) * sum_rc_outreach
        case_cis[it] = (2.0 / det_total) * sum_rc_cases if det_total > 0 else 0.0
        detected_counts[it] = det_total

    def summarize(arr: np.ndarray, decimals: int = 2) -> Dict[str, float]:
        return {
            "mean": round(float(np.nanmean(arr)), decimals),
            "ui_low": round(float(np.nanpercentile(arr, 2.5)), decimals),
            "ui_high": round(float(np.nanpercentile(arr, 97.5)), decimals),
        }

    result: Dict[str, object] = {
        "total_screened": total_screened,
        "detected_cases": summarize(detected_counts, 1),
        "yield_pct": summarize(yields, 2),
        "nns": summarize(nns_vals, 2),
        "outreach_ci": summarize(outreach_cis, 3),
        "case_detection_ci": summarize(case_cis, 3),
    }

    if capture_lorenz:
        cum_outreach = np.cumsum(decile_outreach_accum) / decile_outreach_accum.sum() * 100.0
        cum_cases = np.cumsum(decile_cases_accum) / decile_cases_accum.sum() * 100.0
        result["concentration_curve"] = [
            {"pop_pct": 0, "cum_outreach_pct": 0.0, "cum_cases_pct": 0.0}
        ] + [
            {
                "pop_pct": (i + 1) * 10,
                "cum_outreach_pct": round(float(cum_outreach[i]), 2),
                "cum_cases_pct": round(float(cum_cases[i]), 2),
            }
            for i in range(10)
        ]

    return result


# ---------------------------------------------------------------------------
# 6. Eksekusi Utama & Ekspor Artefak
# ---------------------------------------------------------------------------
def main() -> None:
    rng = np.random.default_rng(SEED)

    print("[1/4] Membersihkan public_priors.csv & menghitung CV-SGI...")
    df = load_and_clean_priors(RAW_CSV)
    CLEAN_CSV.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(CLEAN_CSV, index=False, encoding="utf-8")

    print(f"[2/4] Membangkitkan populasi sintetis terkalibrasi (N={TOTAL_SYNTHETIC_N:,})...")
    village_arrays, _ = generate_synthetic_population(df, rng)

    # Hitung realisasi kasus high-risk di populasi sintetis untuk transparansi
    df["synthetic_high_risk_n"] = [int(v["high_risk"].sum()) for v in village_arrays]
    df["synthetic_high_risk_pct"] = (
        df["synthetic_high_risk_n"] / df["synthetic_n"] * 100.0
    ).round(2)

    primary_quotas = compute_policy_quotas(df, PRIMARY_CAPACITY)
    df["quota_20_policy_a"] = primary_quotas["policy_a"]
    df["quota_20_policy_b"] = primary_quotas["policy_b"]
    df["quota_20_policy_c"] = primary_quotas["policy_c"]

    print(f"[3/4] Menjalankan {N_ITERATIONS:,} iterasi Monte Carlo (20% & sensitivitas 10%-30%)...")
    policy_labels = {
        "policy_a": "Policy A: Equal Allocation",
        "policy_b": "Policy B: Passive Clinic-Volume",
        "policy_c": "Policy C: COPC-Pulse Equity-Weighted (5% Floor)",
    }

    primary_results: Dict[str, object] = {}
    for key, label in policy_labels.items():
        res = run_monte_carlo(
            village_arrays,
            primary_quotas[key],
            n_iter=N_ITERATIONS,
            rng=rng,
            capture_lorenz=True,
        )
        res["label"] = label
        primary_results[key] = res

    sensitivity_rows = []
    for cap in SENSITIVITY_CAPACITIES:
        q_map = compute_policy_quotas(df, cap)
        row_entry: Dict[str, object] = {"capacity_pct": int(round(cap * 100))}
        for key in ["policy_a", "policy_b", "policy_c"]:
            res_s = run_monte_carlo(
                village_arrays, q_map[key], n_iter=N_ITERATIONS, rng=rng, capture_lorenz=False
            )
            row_entry[key] = {
                "yield_mean": res_s["yield_pct"]["mean"],
                "yield_ui_low": res_s["yield_pct"]["ui_low"],
                "yield_ui_high": res_s["yield_pct"]["ui_high"],
                "nns_mean": res_s["nns"]["mean"],
                "outreach_ci_mean": res_s["outreach_ci"]["mean"],
                "detected_cases_mean": res_s["detected_cases"]["mean"],
            }
        sensitivity_rows.append(row_entry)

    # Hitung peningkatan relatif Policy C vs A & B pada kapasitas 20%
    pa = primary_results["policy_a"]
    pb = primary_results["policy_b"]
    pc = primary_results["policy_c"]
    rel_gain_vs_a = round(
        (pc["yield_pct"]["mean"] - pa["yield_pct"]["mean"]) / pa["yield_pct"]["mean"] * 100.0, 1
    )
    rel_gain_vs_b = round(
        (pc["yield_pct"]["mean"] - pb["yield_pct"]["mean"]) / pb["yield_pct"]["mean"] * 100.0, 1
    )
    extra_cases_vs_a = round(
        pc["detected_cases"]["mean"] - pa["detected_cases"]["mean"], 1
    )
    extra_cases_vs_b = round(
        pc["detected_cases"]["mean"] - pb["detected_cases"]["mean"], 1
    )

    print("[4/4] Mengekspor JSON web app & laporan metrik abstrak...")
    OUT_DISTRICT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_REPORT_TXT.parent.mkdir(parents=True, exist_ok=True)

    district_payload = {
        "metadata": {
            "project": "COPC-Pulse",
            "region_reference": "Special Region of Yogyakarta (DIY) — Calibrated Public Priors",
            "disclaimer": (
                "Synthetic population calibrated to publicly available aggregate indicators "
                "(BPS DIY, Open Data DIY, Profil Kesehatan DIY, SKI 2023). Not primary clinical data."
            ),
            "seed": SEED,
            "total_synthetic_n": TOTAL_SYNTHETIC_N,
            "total_high_risk_n": int(df["synthetic_high_risk_n"].sum()),
            "overall_high_risk_pct": round(
                float(df["synthetic_high_risk_n"].sum() / TOTAL_SYNTHETIC_N * 100.0), 2
            ),
            "default_weights": {
                "risk_burden": W_RISK,
                "access_barrier": W_ACCESS,
                "deprivation": W_DEPRIVATION,
            },
            "min_floor_pct": int(MIN_FLOOR_RATE * 100),
        },
        "villages": df.to_dict(orient="records"),
    }

    benchmark_payload = {
        "metadata": {
            "seed": SEED,
            "iterations": N_ITERATIONS,
            "primary_capacity_pct": int(PRIMARY_CAPACITY * 100),
            "min_floor_pct": int(MIN_FLOOR_RATE * 100),
            "screening_sensitivity_mean": round(
                SCREENING_SENS_ALPHA / (SCREENING_SENS_ALPHA + SCREENING_SENS_BETA), 2
            ),
        },
        "primary_20pct": primary_results,
        "comparisons_20pct": {
            "rel_yield_gain_c_vs_a_pct": rel_gain_vs_a,
            "rel_yield_gain_c_vs_b_pct": rel_gain_vs_b,
            "extra_cases_c_vs_a": extra_cases_vs_a,
            "extra_cases_c_vs_b": extra_cases_vs_b,
        },
        "sensitivity_analysis": sensitivity_rows,
    }

    with open(OUT_DISTRICT_JSON, "w", encoding="utf-8") as f:
        json.dump(district_payload, f, indent=2)

    with open(OUT_BENCHMARK_JSON, "w", encoding="utf-8") as f:
        json.dump(benchmark_payload, f, indent=2)

    # Tulis laporan siap salin untuk Abstrak (Bagian 5)
    report_lines = [
        "======================================================================",
        "COPC-PULSE: ABSTRACT & POSTER METRICS REPORT (SEED=2026, N_ITER=1,000)",
        "======================================================================",
        f"Synthetic Cohort        : N = {TOTAL_SYNTHETIC_N:,} residents across {len(df)} calibrated DIY kalurahan",
        f"Undiagnosed High-Risk   : {int(df['synthetic_high_risk_n'].sum()):,} ({district_payload['metadata']['overall_high_risk_pct']}%)",
        f"Primary Outreach Budget : 20% capacity (n = {pc['total_screened']:,} screened)",
        "",
        "--- PRIMARY BENCHMARK AT 20% OUTREACH CAPACITY ---",
        f"[Policy A - Equal]      Yield: {pa['yield_pct']['mean']:.1f}% (95% UI: {pa['yield_pct']['ui_low']:.1f}-{pa['yield_pct']['ui_high']:.1f}%) | "
        f"NNS: {pa['nns']['mean']:.2f} ({pa['nns']['ui_low']:.2f}-{pa['nns']['ui_high']:.2f}) | "
        f"Outreach CI: {pa['outreach_ci']['mean']:+.3f} | Cases: {pa['detected_cases']['mean']:.0f}",
        f"[Policy B - Passive]    Yield: {pb['yield_pct']['mean']:.1f}% (95% UI: {pb['yield_pct']['ui_low']:.1f}-{pb['yield_pct']['ui_high']:.1f}%) | "
        f"NNS: {pb['nns']['mean']:.2f} ({pb['nns']['ui_low']:.2f}-{pb['nns']['ui_high']:.2f}) | "
        f"Outreach CI: {pb['outreach_ci']['mean']:+.3f} | Cases: {pb['detected_cases']['mean']:.0f}",
        f"[Policy C - COPC-Pulse] Yield: {pc['yield_pct']['mean']:.1f}% (95% UI: {pc['yield_pct']['ui_low']:.1f}-{pc['yield_pct']['ui_high']:.1f}%) | "
        f"NNS: {pc['nns']['mean']:.2f} ({pc['nns']['ui_low']:.2f}-{pc['nns']['ui_high']:.2f}) | "
        f"Outreach CI: {pc['outreach_ci']['mean']:+.3f} | Cases: {pc['detected_cases']['mean']:.0f}",
        "",
        "--- RELATIVE GAINS (POLICY C) ---",
        f"Relative Yield Gain vs Policy A (Equal)   : +{rel_gain_vs_a:.1f}% (+{extra_cases_vs_a:.0f} cases detected)",
        f"Relative Yield Gain vs Policy B (Passive) : +{rel_gain_vs_b:.1f}% (+{extra_cases_vs_b:.0f} cases detected)",
        "",
        "--- COPY-PASTE PLACEHOLDER MAP FOR ENGLISH ABSTRACT ---",
        f"YIELD_C     = {pc['yield_pct']['mean']:.1f}",
        f"YIELD_C_LO  = {pc['yield_pct']['ui_low']:.1f}",
        f"YIELD_C_HI  = {pc['yield_pct']['ui_high']:.1f}",
        f"NNS_C       = {pc['nns']['mean']:.2f}",
        f"NNS_C_LO    = {pc['nns']['ui_low']:.2f}",
        f"NNS_C_HI    = {pc['nns']['ui_high']:.2f}",
        f"YIELD_A     = {pa['yield_pct']['mean']:.1f}",
        f"NNS_A       = {pa['nns']['mean']:.2f}",
        f"YIELD_B     = {pb['yield_pct']['mean']:.1f}",
        f"NNS_B       = {pb['nns']['mean']:.2f}",
        f"CI_A        = {pa['outreach_ci']['mean']:+.3f}",
        f"CI_B        = {pb['outreach_ci']['mean']:+.3f}",
        f"CI_C        = {pc['outreach_ci']['mean']:+.3f}",
        f"GAIN_VS_A   = {rel_gain_vs_a:.1f}",
        f"GAIN_VS_B   = {rel_gain_vs_b:.1f}",
        "======================================================================",
    ]

    with open(OUT_REPORT_TXT, "w", encoding="utf-8") as f:
        f.write("\n".join(report_lines) + "\n")

    print("\n".join(report_lines))


if __name__ == "__main__":
    main()