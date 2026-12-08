import { useMemo, useState } from 'react';
import { Award, BarChart3, Scale, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ErrorBar,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BenchmarkSummary } from '../types/copc';
import { ChartExportCard } from './ChartExportCard';

interface BenchmarkLabProps {
  benchmark: BenchmarkSummary;
}

type CurveMetricMode = 'outreach' | 'cases';

export function BenchmarkLab({ benchmark }: BenchmarkLabProps) {
  const [curveMode, setCurveMode] = useState<CurveMetricMode>('outreach');
  const { metadata, primary_20pct, comparisons_20pct, sensitivity_analysis } =
    benchmark;
  const primaryScreened = primary_20pct.policy_a.total_screened;
  const sensitivityCapacities = sensitivity_analysis.map(
    (point) => point.capacity_pct,
  );
  const sensitivityRange =
    sensitivityCapacities.length > 0
      ? {
          min: Math.min(...sensitivityCapacities),
          max: Math.max(...sensitivityCapacities),
        }
      : null;
  const sensitivityRangeLabel = sensitivityRange
    ? `${sensitivityRange.min}%–${sensitivityRange.max}%`
    : 'Tidak tersedia';

  const policyCards = useMemo(
    () => [
      {
        key: 'policy_a',
        title: 'A — Dibagi rata',
        subtitle: 'Porsi tiap desa mengikuti jumlah penduduknya',
        data: primary_20pct.policy_a,
        cardBorder: 'border-slate-200 bg-white',
        headerBadge: 'bg-slate-100 text-slate-700 border-slate-200',
        isHighlight: false,
      },
      {
        key: 'policy_b',
        title: 'B — Wilayah mudah dijangkau',
        subtitle: 'Lebih banyak kunjungan ke wilayah yang mudah dijangkau',
        data: primary_20pct.policy_b,
        cardBorder: 'border-amber-200 bg-white',
        headerBadge: 'bg-amber-50 text-amber-800 border-amber-200',
        isHighlight: false,
      },
      {
        key: 'policy_c',
        title: 'C — Berdasarkan kebutuhan',
        subtitle: 'Memprioritaskan risiko, akses, dan kondisi ekonomi',
        data: primary_20pct.policy_c,
        cardBorder: 'border-teal-400 bg-teal-50/30 ring-1 ring-teal-200',
        headerBadge: 'bg-teal-100 text-teal-800 border-teal-300',
        isHighlight: true,
      },
    ],
    [primary_20pct],
  );

  const yieldComparisonData = useMemo(() => {
    const entries = [
      { name: 'A\n(Dibagi rata)', d: primary_20pct.policy_a, fill: '#64748b' },
      { name: 'B\n(Dekat layanan)', d: primary_20pct.policy_b, fill: '#d97706' },
      {
        name: 'C\n(Berdasarkan kebutuhan)',
        d: primary_20pct.policy_c,
        fill: '#0f766e',
      },
    ];
    return entries.map((e) => ({
      name: e.name.replace('\n', ' '),
      yieldMean: e.d.yield_pct.mean,
      yieldErr: [
        Number((e.d.yield_pct.mean - e.d.yield_pct.ui_low).toFixed(2)),
        Number((e.d.yield_pct.ui_high - e.d.yield_pct.mean).toFixed(2)),
      ],
      yieldUiText: `${e.d.yield_pct.ui_low.toFixed(1)}–${e.d.yield_pct.ui_high.toFixed(1)}%`,
      nnsMean: e.d.nns.mean,
      nnsErr: [
        Number((e.d.nns.mean - e.d.nns.ui_low).toFixed(2)),
        Number((e.d.nns.ui_high - e.d.nns.mean).toFixed(2)),
      ],
      nnsUiText: `${e.d.nns.ui_low.toFixed(2)}–${e.d.nns.ui_high.toFixed(2)}`,
      fill: e.fill,
    }));
  }, [primary_20pct]);

  const concentrationCurveData = useMemo(() => {
    const curveA = primary_20pct.policy_a.concentration_curve;
    const curveB = primary_20pct.policy_b.concentration_curve;
    const curveC = primary_20pct.policy_c.concentration_curve;

    return curveA.map((pt, idx) => ({
      pop_pct: pt.pop_pct,
      equality: pt.pop_pct,
      policyA:
        curveMode === 'outreach'
          ? pt.cum_outreach_pct
          : pt.cum_cases_pct,
      policyB:
        curveMode === 'outreach'
          ? (curveB[idx]?.cum_outreach_pct ?? pt.pop_pct)
          : (curveB[idx]?.cum_cases_pct ?? pt.pop_pct),
      policyC:
        curveMode === 'outreach'
          ? (curveC[idx]?.cum_outreach_pct ?? pt.pop_pct)
          : (curveC[idx]?.cum_cases_pct ?? pt.pop_pct),
    }));
  }, [curveMode, primary_20pct]);

  const sensitivityChartData = useMemo(() => {
    return sensitivity_analysis.map((pt) => ({
      capacityLabel: `${pt.capacity_pct}%`,
      capacity_pct: pt.capacity_pct,
      yieldA: pt.policy_a.yield_mean,
      yieldB: pt.policy_b.yield_mean,
      yieldC: pt.policy_c.yield_mean,
      nnsA: pt.policy_a.nns_mean,
      nnsB: pt.policy_b.nns_mean,
      nnsC: pt.policy_c.nns_mean,
    }));
  }, [sensitivity_analysis]);

  return (
    <div className="space-y-6">
      <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950">
        <strong>Cakupan benchmark:</strong> Hasil tetap pada halaman ini
        dihitung dari dataset simulasi lama yang berisi 15 kalurahan di DIY.
        Hasil ini tidak mengikuti wilayah nasional yang dipilih dan bukan
        benchmark untuk seluruh Indonesia.
      </p>

      {/* Monte Carlo Simulation Metadata Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700">
          <BarChart3 className="h-4 w-4 text-teal-700 shrink-0" />
          <span>
            Uji simulasi berulang:{' '}
            <strong className="text-slate-900">
              {metadata.iterations.toLocaleString('id-ID')} iterasi per skenario
            </strong>{' '}
            • Seed simulasi{' '}
            <strong className="font-mono">{metadata.seed}</strong> •
            Kapasitas{' '}
            <strong>{metadata.primary_capacity_pct}%</strong> (
            {primaryScreened.toLocaleString('id-ID')} orang) • Sensitivitas
            skrining rata-rata{' '}
            <strong>
              {(metadata.screening_sensitivity_mean * 100).toFixed(0)}%
            </strong>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-semibold text-emerald-800">
            <TrendingUp className="h-3 w-3" />+
            {comparisons_20pct.rel_yield_gain_c_vs_a_pct}% temuan dibanding A
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-semibold text-emerald-800">
            <TrendingUp className="h-3 w-3" />+
            {comparisons_20pct.rel_yield_gain_c_vs_b_pct}% temuan dibanding B
          </span>
        </div>
      </div>

      <p className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-xs leading-relaxed text-sky-950">
        <strong>Cara membaca:</strong> A membagi kunjungan berdasarkan jumlah
        penduduk, B lebih banyak menyasar wilayah dekat layanan, dan C mengutamakan
        desa dengan kebutuhan lebih besar. “Orang diperiksa per temuan” adalah
        perkiraan jumlah pemeriksaan untuk menemukan satu orang berisiko; angka
        yang lebih kecil berarti pemeriksaan lebih efisien. B adalah pendekatan
        simulasi berbobot akses dan deprivasi, bukan data kunjungan klinik nyata.
        Semua hasil berasal dari simulasi, bukan jaminan hasil lapangan.
      </p>

      {/* 3 Policy Comparison Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {policyCards.map((card) => (
          <div
            key={card.key}
            className={`flex flex-col justify-between rounded-xl border p-5 shadow-sm ${card.cardBorder}`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${card.headerBadge}`}
                >
                  {card.isHighlight ? 'Rancangan SOROT' : 'Pembanding'}
                </span>
                {card.isHighlight ? (
                  <Award className="h-5 w-5 text-teal-700" />
                ) : null}
              </div>

              <h3 className="mt-2.5 text-base font-bold text-slate-900">
                {card.title}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">{card.subtitle}</p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200/80 bg-white p-3">
                  <div className="text-[11px] text-slate-500">
                    Persentase temuan risiko tinggi
                  </div>
                  <div className="mt-0.5 font-mono text-xl font-bold text-slate-900">
                    {card.data.yield_pct.mean.toFixed(2)}%
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                    Kisaran simulasi: {card.data.yield_pct.ui_low.toFixed(2)}–
                    {card.data.yield_pct.ui_high.toFixed(2)}%
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200/80 bg-white p-3">
                  <div className="text-[11px] text-slate-500">
                    Orang diperiksa per temuan
                  </div>
                  <div className="mt-0.5 font-mono text-xl font-bold text-slate-900">
                    {card.data.nns.mean.toFixed(2)}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                    Kisaran simulasi: {card.data.nns.ui_low.toFixed(2)}–
                    {card.data.nns.ui_high.toFixed(2)}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200/80 bg-white p-3">
                  <div className="text-[11px] text-slate-500">
                    Perkiraan temuan ({primaryScreened.toLocaleString('id-ID')}{' '}
                    orang)
                  </div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900">
                    {card.data.detected_cases.mean.toFixed(1)}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                    Kisaran simulasi: {card.data.detected_cases.ui_low.toFixed(0)}–
                    {card.data.detected_cases.ui_high.toFixed(0)}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200/80 bg-white p-3">
                  <div className="text-[11px] text-slate-500">
                    Indeks pemerataan kunjungan
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-base font-bold ${
                      card.data.outreach_ci.mean < -0.05
                        ? 'text-emerald-700'
                        : card.data.outreach_ci.mean > 0.05
                          ? 'text-rose-700'
                          : 'text-slate-800'
                    }`}
                  >
                    {card.data.outreach_ci.mean.toFixed(3)}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                    Kisaran simulasi: {card.data.outreach_ci.ui_low.toFixed(3)} sampai{' '}
                    {card.data.outreach_ci.ui_high.toFixed(3)}
                  </div>
                </div>
              </div>
            </div>

            {card.isHighlight ? (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-teal-200/80 pt-3 text-xs">
                <span className="rounded-md bg-emerald-600 px-2.5 py-1 font-semibold text-white">
                  +{comparisons_20pct.rel_yield_gain_c_vs_a_pct}% dibanding A (+
                  {comparisons_20pct.extra_cases_c_vs_a} temuan)
                </span>
                <span className="rounded-md bg-teal-700 px-2.5 py-1 font-semibold text-white">
                  +{comparisons_20pct.rel_yield_gain_c_vs_b_pct}% dibanding B (+
                  {comparisons_20pct.extra_cases_c_vs_b} temuan)
                </span>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {/* Chart 1: Yield (%) & NNS with 95% UI */}
      <ChartExportCard
        title="Perbandingan temuan risiko tinggi dan jumlah pemeriksaan"
        subtitle={`Kapasitas kunjungan ${metadata.primary_capacity_pct}% (${primaryScreened.toLocaleString('id-ID')} orang diperiksa per skenario). Rentang menunjukkan kisaran hasil dari percobaan berulang.`}
        badge={`Kapasitas ${metadata.primary_capacity_pct}%`}
        filename="copc_pulse_yield_nns_comparison"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
              Persentase orang berisiko yang ditemukan — lebih tinggi lebih baik
            </h4>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={yieldComparisonData}
                  margin={{ top: 16, right: 20, left: 0, bottom: 12 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#e2e8f0"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                  />
                  <YAxis
                    unit="%"
                    domain={[0, 30]}
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.5rem',
                      borderColor: '#cbd5e1',
                      fontSize: '12px',
                    }}
                    formatter={(value) => [
                      `${Number(value ?? 0).toFixed(2)}%`,
                      'Rata-rata temuan',
                    ]}
                  />
                  <Bar dataKey="yieldMean" barSize={54} radius={[6, 6, 0, 0]}>
                    {yieldComparisonData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                    <ErrorBar
                      dataKey="yieldErr"
                      width={8}
                      strokeWidth={2}
                      stroke="#0f172a"
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px] text-slate-600">
              {yieldComparisonData.map((d) => (
                <div
                  key={d.name}
                  className="rounded border border-slate-100 bg-slate-50 px-2 py-1"
                >
                  <div className="font-semibold text-slate-800">
                    {d.yieldMean.toFixed(2)}%
                  </div>
                  <div className="font-mono text-[10px]">
                    Kisaran: {d.yieldUiText}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
              Orang yang perlu diperiksa untuk 1 temuan — lebih rendah lebih baik
            </h4>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={yieldComparisonData}
                  margin={{ top: 16, right: 20, left: 0, bottom: 12 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#e2e8f0"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                  />
                  <YAxis
                    domain={[0, 8]}
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.5rem',
                      borderColor: '#cbd5e1',
                      fontSize: '12px',
                    }}
                    formatter={(value) => [
                      `${Number(value ?? 0).toFixed(2)}`,
                      'Rata-rata orang diperiksa per temuan',
                    ]}
                  />
                  <Bar dataKey="nnsMean" barSize={54} radius={[6, 6, 0, 0]}>
                    {yieldComparisonData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                    <ErrorBar
                      dataKey="nnsErr"
                      width={8}
                      strokeWidth={2}
                      stroke="#0f172a"
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px] text-slate-600">
              {yieldComparisonData.map((d) => (
                <div
                  key={d.name}
                  className="rounded border border-slate-100 bg-slate-50 px-2 py-1"
                >
                  <div className="font-semibold text-slate-800">
                    {d.nnsMean.toFixed(2)} orang/temuan
                  </div>
                  <div className="font-mono text-[10px]">
                    Kisaran: {d.nnsUiText}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </ChartExportCard>

      {/* Chart 2: Equity by community income */}
      <ChartExportCard
        title="Pemerataan kunjungan menurut kondisi ekonomi"
        subtitle={
          curveMode === 'outreach'
            ? 'Membandingkan bagian kunjungan yang diterima penduduk dari wilayah termiskin hingga terkaya. Garis di atas garis putus-putus berarti lebih banyak kunjungan menjangkau wilayah miskin.'
            : 'Membandingkan temuan risiko tinggi dari wilayah termiskin hingga terkaya.'
        }
        badge={
          curveMode === 'outreach'
            ? `Indeks metode C = ${primary_20pct.policy_c.outreach_ci.mean.toFixed(3)}`
            : `Indeks temuan metode C = ${primary_20pct.policy_c.case_detection_ci.mean.toFixed(3)}`
        }
        filename={`copc_pulse_concentration_curve_${curveMode}`}
        headerRight={
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setCurveMode('outreach')}
              className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                curveMode === 'outreach'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Kunjungan diterima
            </button>
            <button
              type="button"
              onClick={() => setCurveMode('cases')}
              className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                curveMode === 'cases'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Temuan risiko tinggi
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
          <div className="h-[380px] w-full lg:col-span-9">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={concentrationCurveData}
                margin={{ top: 16, right: 24, left: 8, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  dataKey="pop_pct"
                  domain={[0, 100]}
                  ticks={[0, 20, 40, 60, 80, 100]}
                  unit="%"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  label={{
                    value:
                      'Bagian penduduk (termiskin ke terkaya)',
                    position: 'insideBottom',
                    offset: -12,
                    fontSize: 11,
                    fill: '#334155',
                  }}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 20, 40, 60, 80, 100]}
                  unit="%"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  label={{
                    value:
                      curveMode === 'outreach'
                        ? 'Bagian kunjungan yang diterima'
                        : 'Bagian temuan risiko tinggi',
                    angle: -90,
                    position: 'insideLeft',
                    style: { textAnchor: 'middle', fontSize: 11, fill: '#334155' },
                  }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '0.5rem',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                  }}
                  labelFormatter={(label) =>
                    `${String(label)}% penduduk termiskin`
                  }
                  formatter={(value, name) => [
                    `${Number(value ?? 0).toFixed(1)}%`,
                    String(name ?? ''),
                  ]}
                />
                <Legend
                  verticalAlign="top"
                  height={32}
                  wrapperStyle={{ fontSize: '12px' }}
                />
                <Line
                  type="linear"
                  dataKey="equality"
                  name="Pembagian seimbang"
                  stroke="#94a3b8"
                  strokeDasharray="6 4"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="policyA"
                  name="A — Dibagi rata"
                  stroke="#475569"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="policyB"
                  name="B — Wilayah mudah dijangkau"
                  stroke="#d97706"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="policyC"
                  name="C — Berdasarkan kebutuhan"
                  stroke="#059669"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs lg:col-span-3">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Scale className="h-4 w-4 text-emerald-700" />
              <span>Cara membaca pemerataan</span>
            </div>
            <p className="leading-relaxed text-slate-600">
              Wilayah pada grafik diurutkan dari yang{' '}
              <strong>paling miskin ke paling mampu</strong>. Jika garis metode
              C berada <strong>di atas</strong> garis pembagian seimbang,
              artinya porsi kunjungan lebih banyak menjangkau wilayah miskin.
            </p>
            <div className="space-y-2 border-t border-slate-200 pt-2.5">
              <div className="flex justify-between">
                <span className="font-medium text-emerald-800">
                  C — Berdasarkan kebutuhan
                </span>
                <span className="font-mono font-bold text-emerald-700">
                  Indeks {primary_20pct.policy_c.outreach_ci.mean.toFixed(3)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-slate-700">
                  A — Dibagi rata
                </span>
                <span className="font-mono font-semibold text-slate-700">
                  Indeks {primary_20pct.policy_a.outreach_ci.mean.toFixed(3)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-amber-800">
                  B — Dekat layanan
                </span>
                <span className="font-mono font-bold text-rose-700">
                  Indeks +{primary_20pct.policy_b.outreach_ci.mean.toFixed(3)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </ChartExportCard>

      {/* Chart 3: Capacity comparison */}
      <ChartExportCard
        title="Dampak perubahan kapasitas kunjungan"
        subtitle={`Membandingkan hasil pada rentang kapasitas ${sensitivityRangeLabel}.`}
        badge={`Kapasitas ${sensitivityRangeLabel}`}
        filename={
          sensitivityRange
            ? `copc_pulse_sensitivity_${sensitivityRange.min}_to_${sensitivityRange.max}pct`
            : 'copc_pulse_sensitivity'
        }
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
              Persentase temuan risiko tinggi
            </h4>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={sensitivityChartData}
                  margin={{ top: 12, right: 20, left: 0, bottom: 12 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="capacityLabel"
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <YAxis
                    unit="%"
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.5rem',
                      borderColor: '#cbd5e1',
                      fontSize: '12px',
                    }}
                    formatter={(value, name) => [
                      `${Number(value ?? 0).toFixed(2)}%`,
                      String(name ?? ''),
                    ]}
                  />
                  <Legend
                    verticalAlign="top"
                    height={32}
                    wrapperStyle={{ fontSize: '12px' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="yieldA"
                    name="A — Dibagi rata"
                    stroke="#64748b"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="yieldB"
                    name="B — Wilayah mudah dijangkau"
                    stroke="#d97706"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="yieldC"
                    name="C — Berdasarkan kebutuhan"
                    stroke="#0f766e"
                    strokeWidth={3}
                    dot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
              Orang yang perlu diperiksa per temuan
            </h4>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={sensitivityChartData}
                  margin={{ top: 12, right: 20, left: 0, bottom: 12 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="capacityLabel"
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <YAxis
                    domain={[4, 7]}
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '0.5rem',
                      borderColor: '#cbd5e1',
                      fontSize: '12px',
                    }}
                    formatter={(value, name) => [
                      `${Number(value ?? 0).toFixed(2)}`,
                      String(name ?? ''),
                    ]}
                  />
                  <Legend
                    verticalAlign="top"
                    height={32}
                    wrapperStyle={{ fontSize: '12px' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="nnsA"
                    name="A — Dibagi rata"
                    stroke="#64748b"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="nnsB"
                    name="B — Wilayah mudah dijangkau"
                    stroke="#d97706"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="nnsC"
                    name="C — Berdasarkan kebutuhan"
                    stroke="#0f766e"
                    strokeWidth={3}
                    dot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </ChartExportCard>
    </div>
  );
}
