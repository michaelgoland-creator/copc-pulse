import { useMemo, useState } from 'react';
import { Download, RotateCcw, Sliders } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DistrictData } from '../types/copc';
import {
  downloadOutreachScheduleCsv,
  runOutreachSimulation,
  SCREENING_SENSITIVITY,
} from '../utils/allocator';
import { ChartExportCard } from './ChartExportCard';

interface OutreachSimulatorProps {
  data: DistrictData;
}

export function OutreachSimulator({ data }: OutreachSimulatorProps) {
  const defaults = data.metadata.default_weights;
  const [capacityPct, setCapacityPct] = useState<number>(20);
  const [floorPct, setFloorPct] = useState<number>(data.metadata.min_floor_pct);
  const [w1, setW1] = useState<number>(defaults.risk_burden);
  const [w2, setW2] = useState<number>(defaults.access_barrier);
  const [w3, setW3] = useState<number>(defaults.deprivation);

  const handleReset = () => {
    setCapacityPct(20);
    setFloorPct(data.metadata.min_floor_pct);
    setW1(defaults.risk_burden);
    setW2(defaults.access_barrier);
    setW3(defaults.deprivation);
  };

  const simulation = useMemo(
    () =>
      runOutreachSimulation(
        data.villages,
        capacityPct,
        floorPct,
        { w1, w2, w3 },
        SCREENING_SENSITIVITY,
      ),
    [capacityPct, data.villages, floorPct, w1, w2, w3],
  );

  const chartData = useMemo(() => {
    return [...simulation.rows]
      .sort((a, b) => b.customCvSgi - a.customCvSgi)
      .map((r) => ({
        name: r.village.kalurahan_name
          .replace(/^Kalurahan\s+/i, '')
          .replace(/-Sim$/i, ''),
        policyA: Number(r.covPctA.toFixed(1)),
        policyB: Number(r.covPctB.toFixed(1)),
        policyC: Number(r.covPctC.toFixed(1)),
        cvSgi: r.customCvSgi.toFixed(3),
      }));
  }, [simulation.rows]);

  const yieldGainVsA =
    simulation.policyA.yieldPct > 0
      ? ((simulation.policyC.yieldPct - simulation.policyA.yieldPct) /
          simulation.policyA.yieldPct) *
        100
      : 0;
  const yieldGainVsB =
    simulation.policyB.yieldPct > 0
      ? ((simulation.policyC.yieldPct - simulation.policyB.yieldPct) /
          simulation.policyB.yieldPct) *
        100
      : 0;

  return (
    <div className="space-y-6">
      {/* Control Panel + Live KPIs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Interactive Sliders */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm lg:col-span-5">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-teal-700" />
              <h2 className="text-base font-semibold text-slate-900">
                Atur kapasitas dan prioritas kunjungan
              </h2>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Kembalikan pengaturan awal</span>
            </button>
          </div>

          <div className="space-y-5">
            {/* Capacity Slider */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label
                  htmlFor="capacity-slider"
                  className="font-semibold text-slate-800"
                >
                  Kapasitas kunjungan
                </label>
                <span className="rounded bg-teal-50 px-2 py-0.5 font-mono font-bold text-teal-800">
                  {capacityPct}% ({simulation.totalBudget.toLocaleString()} orang)
                </span>
              </div>
              <input
                id="capacity-slider"
                type="range"
                min={10}
                max={30}
                step={1}
                value={capacityPct}
                onChange={(e) => setCapacityPct(Number(e.target.value))}
                className="copc-slider w-full"
              />
              <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                <span>10%</span>
                <span>20% (Awal)</span>
                <span>30%</span>
              </div>
            </div>

            {/* Minimum Coverage Floor Slider */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label
                  htmlFor="floor-slider"
                  className="font-semibold text-slate-800"
                >
                  Jatah minimum untuk setiap desa (metode sesuai kebutuhan)
                </label>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-bold text-slate-800">
                  {floorPct}%
                </span>
              </div>
              <input
                id="floor-slider"
                type="range"
                min={0}
                max={10}
                step={1}
                value={floorPct}
                onChange={(e) => setFloorPct(Number(e.target.value))}
                className="copc-slider w-full"
              />
              <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                <span>0% (Tanpa minimum)</span>
                <span>5% (Awal)</span>
                <span>10%</span>
              </div>
            </div>

            {/* Auto-Normalized CV-SGI Weights */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Hal yang menentukan prioritas desa
                </span>
                <span className="font-mono text-[11px] font-semibold text-teal-700">
                  Sum = 100%
                </span>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="w1-slider" className="text-slate-700">
                    Risiko kesehatan (tekanan darah, diabetes, belum terdeteksi)
                  </label>
                  <span className="font-mono font-semibold text-slate-900">
                    {(simulation.normalizedWeights.w1 * 100).toFixed(1)}%
                  </span>
                </div>
                <input
                  id="w1-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={w1}
                  onChange={(e) => setW1(Number(e.target.value))}
                  className="copc-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="w2-slider" className="text-slate-700">
                    Hambatan akses (jarak dan layanan Posbindu)
                  </label>
                  <span className="font-mono font-semibold text-slate-900">
                    {(simulation.normalizedWeights.w2 * 100).toFixed(1)}%
                  </span>
                </div>
                <input
                  id="w2-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={w2}
                  onChange={(e) => setW2(Number(e.target.value))}
                  className="copc-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="w3-slider" className="text-slate-700">
                    Kondisi ekonomi (kemiskinan)
                  </label>
                  <span className="font-mono font-semibold text-slate-900">
                    {(simulation.normalizedWeights.w3 * 100).toFixed(1)}%
                  </span>
                </div>
                <input
                  id="w3-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={w3}
                  onChange={(e) => setW3(Number(e.target.value))}
                  className="copc-slider w-full"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Live Simulation Metrics Summary */}
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Hasil simulasi pembagian kunjungan
                </h2>
                <p className="text-xs text-slate-600">
                  Dihitung ulang saat pengaturan diubah. Setiap desa mendapat
                  jatah minimum {floorPct}%; maksimal 90% dari penduduk simulasi.
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  “Diperiksa per temuan” berarti rata-rata jumlah orang yang
                  perlu diperiksa untuk menemukan satu orang berisiko. Angka
                  negatif pada indeks pemerataan berarti lebih banyak kunjungan
                  diarahkan ke wilayah miskin.
                </p>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                Diperbarui otomatis
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                {
                  label: 'A — Dibagi rata',
                  subtitle: 'Seimbang menurut jumlah penduduk',
                  metrics: simulation.policyA,
                  border: 'border-slate-200 bg-slate-50/70',
                  accent: 'text-slate-900',
                },
                {
                  label: 'B — Wilayah mudah dijangkau',
                  subtitle: 'Lebih banyak alokasi ke wilayah dekat layanan',
                  metrics: simulation.policyB,
                  border: 'border-amber-200 bg-amber-50/50',
                  accent: 'text-amber-800',
                },
                {
                  label: 'C — Berdasarkan kebutuhan',
                  subtitle: 'Mempertimbangkan risiko, akses, dan ekonomi',
                  metrics: simulation.policyC,
                  border: 'border-teal-300 bg-teal-50/60',
                  accent: 'text-teal-800',
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className={`rounded-xl border p-3.5 ${card.border}`}
                >
                  <div className={`text-xs font-bold ${card.accent}`}>
                    {card.label}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {card.subtitle}
                  </div>

                  <div className="mt-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Persentase temuan risiko tinggi</span>
                      <span className="font-mono font-bold text-slate-900">
                        {card.metrics.yieldPct.toFixed(2)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Perkiraan orang ditemukan</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {card.metrics.expectedDetected.toFixed(1)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Diperiksa per temuan</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {card.metrics.nns.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-black/10 pt-1.5">
                      <span className="text-slate-600">Arah pemerataan (CI)</span>
                      <span
                        className={`font-mono font-bold ${
                          card.metrics.outreachCI < -0.02
                            ? 'text-emerald-700'
                            : card.metrics.outreachCI > 0.02
                              ? 'text-rose-700'
                              : 'text-slate-700'
                        }`}
                      >
                        {card.metrics.outreachCI.toFixed(3)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Relative Equity & Yield Callout + CSV Export */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-slate-900">
                Perbandingan hasil pada kapasitas {capacityPct}%
              </div>
              <div className="flex flex-wrap gap-2 text-slate-700">
                <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                  {yieldGainVsA >= 0 ? '+' : ''}
                  {yieldGainVsA.toFixed(1)}% temuan dibanding A
                </span>
                <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                  {yieldGainVsB >= 0 ? '+' : ''}
                  {yieldGainVsB.toFixed(1)}% temuan dibanding B
                </span>
                <span className="rounded bg-white px-2 py-0.5 border border-slate-200 font-medium text-slate-700">
                  {simulation.policyC.outreachCI < 0
                    ? 'Lebih menjangkau wilayah miskin (CI < 0)'
                    : 'Pembagian netral / lebih menjangkau wilayah mampu'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                downloadOutreachScheduleCsv(simulation, capacityPct, floorPct)
              }
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh jadwal kunjungan (CSV)</span>
            </button>
          </div>
        </section>
      </div>

      {/* Grouped Bar Chart Comparing Allocated Coverage (%) */}
      <ChartExportCard
        title="Perbandingan jatah kunjungan di setiap desa"
        subtitle={`Kapasitas ${capacityPct}% (${simulation.totalBudget.toLocaleString()} orang) • Jatah minimum ${floorPct}% • Desa diurutkan dari prioritas tertinggi.`}
        badge="Berubah otomatis"
        filename={`copc_pulse_allocation_cap${capacityPct}_floor${floorPct}`}
      >
        <div className="h-[420px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 12, right: 16, left: 4, bottom: 72 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="name"
                angle={-35}
                textAnchor="end"
                interval={0}
                height={72}
                tick={{ fontSize: 11, fill: '#334155' }}
              />
              <YAxis
                unit="%"
                tick={{ fontSize: 11, fill: '#475569' }}
                domain={[0, 100]}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '0.5rem',
                  borderColor: '#cbd5e1',
                  fontSize: '12px',
                }}
                formatter={(value, name) => [
                  `${Number(value ?? 0).toFixed(1)}%`,
                  String(name ?? ''),
                ]}
              />
              <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: '12px' }} />
              {floorPct > 0 ? (
                <ReferenceLine
                  y={floorPct}
                  stroke="#be123c"
                  strokeDasharray="4 4"
                  label={{
                    value: `Floor ${floorPct}%`,
                    position: 'insideTopRight',
                    fill: '#be123c',
                    fontSize: 11,
                  }}
                />
              ) : null}
              <Bar
                dataKey="policyA"
                name="A — Dibagi rata"
                fill="#94a3b8"
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="policyB"
                name="B — Wilayah mudah dijangkau"
                fill="#d97706"
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="policyC"
                name="C — Berdasarkan kebutuhan"
                fill="#0f766e"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartExportCard>

      {/* Live Custom Puskesmas Outreach Schedule Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Rencana kunjungan Puskesmas dan Pustu
            </h3>
            <p className="text-xs text-slate-600">
              Daftar ini mengikuti pengaturan saat ini dan diurutkan dari desa
              yang paling membutuhkan. Unduh sebagai CSV untuk dibuka di aplikasi
              spreadsheet.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-2.5 font-semibold">Desa / kalurahan</th>
                <th className="px-3 py-2.5 font-semibold">Penduduk</th>
                <th className="px-3 py-2.5 font-semibold">Skor prioritas</th>
                <th className="px-3 py-2.5 font-semibold">A — Rata</th>
                <th className="px-3 py-2.5 font-semibold">B — Dekat layanan</th>
                <th className="px-3 py-2.5 font-semibold text-teal-800">
                  C — Kebutuhan
                </th>
                <th className="px-3 py-2.5 font-semibold text-emerald-800">
                  Perkiraan temuan (C)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...simulation.rows]
                .sort((a, b) => b.customCvSgi - a.customCvSgi)
                .map((row) => (
                  <tr key={row.village.kalurahan_id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">
                        {row.village.kalurahan_name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {row.village.cluster_region} • Kemiskinan{' '}
                        {row.village.poverty_rate_pct}%
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700">
                      {row.village.synthetic_n.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${row.tier.badgeClass}`}
                      >
                        {row.customCvSgi.toFixed(3)} • {row.tier.label}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">
                      {row.quotaA} ({row.covPctA.toFixed(1)}%)
                    </td>
                    <td className="px-3 py-2.5 font-mono text-amber-700">
                      {row.quotaB} ({row.covPctB.toFixed(1)}%)
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-teal-800">
                      {row.quotaC} ({row.covPctC.toFixed(1)}%)
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-emerald-700">
                      {row.expectedCasesC.toFixed(1)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
