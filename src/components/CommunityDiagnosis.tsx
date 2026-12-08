import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpDown,
  MapPin,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DistrictData, VillageRecord } from '../types/copc';
import { getCvSgiTier } from '../utils/allocator';
import { ChartExportCard } from './ChartExportCard';

interface CommunityDiagnosisProps {
  data: DistrictData;
}

type SortKey =
  | 'cv_sgi'
  | 'kalurahan_name'
  | 'synthetic_n'
  | 'htn_prev_pct'
  | 'dm_prev_pct'
  | 'undiagnosed_gap_pct'
  | 'poverty_rate_pct'
  | 'dist_puskesmas_km'
  | 'posbindu_coverage_pct';

const URBAN_RURAL_LABELS: Record<string, string> = {
  Urban: 'Perkotaan',
  'Peri-Urban': 'Pinggiran kota',
  Rural: 'Perdesaan',
  'Rural-Highland': 'Perdesaan dataran tinggi',
  'Rural-Remote': 'Perdesaan terpencil',
};

export function CommunityDiagnosis({ data }: CommunityDiagnosisProps) {
  const { metadata, villages } = data;
  const [selectedVillage, setSelectedVillage] = useState<VillageRecord | null>(
    null,
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [puskesmasFilter, setPuskesmasFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('cv_sgi');
  const [sortDesc, setSortDesc] = useState(true);

  const kpis = useMemo(() => {
    const estimatedUndiagnosedHighRisk = villages.reduce(
      (sum, v) =>
        sum + v.synthetic_high_risk_n * (v.undiagnosed_gap_pct / 100),
      0,
    );
    const weightedUndiagnosedGap =
      villages.reduce(
        (sum, v) => sum + v.undiagnosed_gap_pct * v.synthetic_high_risk_n,
        0,
      ) / Math.max(metadata.total_high_risk_n, 1);

    const highestVillage = [...villages].sort((a, b) => b.cv_sgi - a.cv_sgi)[0];

    const distances = villages.map((v) => v.dist_puskesmas_km);
    const meanDist =
      distances.reduce((sum, d) => sum + d, 0) / Math.max(distances.length, 1);
    const minDist = Math.min(...distances);
    const maxDist = Math.max(...distances);

    return {
      estimatedUndiagnosedHighRisk: Math.round(estimatedUndiagnosedHighRisk),
      weightedUndiagnosedGap,
      highestVillage,
      meanDist,
      minDist,
      maxDist,
    };
  }, [metadata.total_high_risk_n, villages]);

  const villagesByPuskesmas = useMemo(() => {
    const regions = Array.from(
      new Set(villages.map((village) => village.cluster_region)),
    ).sort((a, b) => a.localeCompare(b, 'id'));
    return regions.flatMap((region) => {
      const villagesInRegion = villages
        .filter((v) => v.cluster_region === region)
        .sort((a, b) => a.kalurahan_name.localeCompare(b.kalurahan_name, 'id'));

      return [1, 2]
        .map((groupNumber) => ({
          region,
          puskesmas: `Puskesmas Simulasi ${groupNumber}`,
          items: villagesInRegion
            .filter((_, index) => index % 2 === groupNumber - 1)
            .sort((a, b) => b.cv_sgi - a.cv_sgi),
        }))
        .filter((group) => group.items.length > 0);
    });
  }, [villages]);

  const puskesmasByVillageId = useMemo(() => {
    const assignments = new Map<string, string>();
    for (const group of villagesByPuskesmas) {
      for (const village of group.items) {
        assignments.set(village.kalurahan_id, group.puskesmas);
      }
    }
    return assignments;
  }, [villagesByPuskesmas]);

  const puskesmasOptions = useMemo(
    () =>
      Array.from(
        new Set(
          villagesByPuskesmas
            .filter((group) => group.items.length > 0)
            .map((group) => group.puskesmas),
        ),
      ),
    [villagesByPuskesmas],
  );

  const filteredPuskesmasGroups = useMemo(
    () =>
      villagesByPuskesmas.filter(
        (group) =>
          group.items.length > 0 &&
          (puskesmasFilter === 'ALL' ||
            group.puskesmas === puskesmasFilter),
      ),
    [puskesmasFilter, villagesByPuskesmas],
  );
  const filteredVillageCount = filteredPuskesmasGroups.reduce(
    (total, group) => total + group.items.length,
    0,
  );

  const rankedChartData = useMemo(() => {
    return [...villages]
      .sort((a, b) => b.cv_sgi - a.cv_sgi)
      .map((v) => ({
        name: v.kalurahan_name.replace(/^Kalurahan\s+/i, '').replace(/-Sim$/i, ''),
        fullName: v.kalurahan_name,
        region: v.cluster_region,
        cv_sgi: Number(v.cv_sgi.toFixed(4)),
        tier: getCvSgiTier(v.cv_sgi),
      }));
  }, [villages]);

  const filteredAndSorted = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return villages
      .filter((v) => {
        const puskesmas = puskesmasByVillageId.get(v.kalurahan_id) ?? '';
        if (puskesmasFilter !== 'ALL' && puskesmas !== puskesmasFilter) {
          return false;
        }
        if (!q) return true;
        return (
          v.kalurahan_name.toLowerCase().includes(q) ||
          v.kalurahan_id.toLowerCase().includes(q) ||
          v.province_name.toLowerCase().includes(q) ||
          v.cluster_region.toLowerCase().includes(q) ||
          v.district_name.toLowerCase().includes(q) ||
          puskesmas.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        if (typeof av === 'string' && typeof bv === 'string') {
          return sortDesc ? bv.localeCompare(av) : av.localeCompare(bv);
        }
        const diff = Number(av) - Number(bv);
        return sortDesc ? -diff : diff;
      });
  }, [
    puskesmasByVillageId,
    puskesmasFilter,
    searchTerm,
    sortDesc,
    sortKey,
    villages,
  ]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDesc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortDesc(key !== 'kalurahan_name');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Penduduk dalam simulasi
            </span>
            <div className="rounded-lg bg-teal-50 p-2 text-teal-700">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {metadata.total_synthetic_n.toLocaleString()} orang
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {villages.length} desa/kelurahan di {metadata.region_reference} •{' '}
            <span className="font-semibold text-teal-700">
              {metadata.total_high_risk_n.toLocaleString()} berisiko tinggi (
              {metadata.overall_high_risk_pct}%)
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Perkiraan risiko tinggi belum terdeteksi
            </span>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            ~{kpis.estimatedUndiagnosedHighRisk.toLocaleString()} orang
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Perkiraan bagian yang belum terdeteksi:{' '}
            <span className="font-semibold text-amber-700">
              {kpis.weightedUndiagnosedGap.toFixed(1)}%
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Desa dengan prioritas tertinggi
            </span>
            <div className="rounded-lg bg-rose-50 p-2 text-rose-700">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 truncate text-lg font-bold text-slate-900">
            {kpis.highestVillage?.kalurahan_name ?? '—'}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Skor prioritas{' '}
            <span className="font-semibold text-rose-700">
              {kpis.highestVillage?.cv_sgi.toFixed(3)}
            </span>{' '}
            • {kpis.highestVillage?.cluster_region}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Rata-rata jarak ke Puskesmas
            </span>
            <div className="rounded-lg bg-slate-100 p-2 text-slate-700">
              <MapPin className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {kpis.meanDist.toFixed(1)} km
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Rentang jarak:{' '}
            <span className="font-semibold text-slate-800">
              {kpis.minDist.toFixed(1)}–{kpis.maxDist.toFixed(1)} km
            </span>
          </p>
        </div>
      </div>

      {/* Choropleth-Style Regional Tile Grid */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900">
              Prioritas desa/kelurahan ({villages.length})
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Warna menunjukkan tingkat kebutuhan. Pilih desa untuk melihat
              risiko kesehatan, akses layanan, kondisi ekonomi, dan alasan
              penetapan prioritasnya.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Rendah (&lt;0.25)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 font-medium text-teal-800">
              <span className="h-2 w-2 rounded-full bg-teal-600" />
              Sedang (0.25–0.49)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Tinggi (0.50–0.69)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-800">
              <span className="h-2 w-2 rounded-full bg-rose-600" />
              Sangat tinggi (&ge;0.70)
            </span>
          </div>
        </div>

        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-950">
          <strong>Pemetaan Puskesmas masih berupa contoh.</strong> Data yang
          tersedia belum mencantumkan wilayah kerja resmi. Untuk mencoba filter,
          desa/kelurahan di kecamatan terpilih dibagi bergiliran berdasarkan
          nama ke dua kelompok simulasi. Pembagian ini bukan wilayah kerja
          Puskesmas yang sebenarnya.
        </div>

        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
            Puskesmas
            <select
              id="puskesmas-filter"
              aria-label="Pilih Puskesmas simulasi"
              value={puskesmasFilter}
              onChange={(event) => {
                setPuskesmasFilter(event.target.value);
                setSelectedVillage(null);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-600 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
            >
              <option value="ALL">Semua Puskesmas simulasi</option>
              {puskesmasOptions.map((puskesmas) => (
                <option key={puskesmas} value={puskesmas}>
                  {puskesmas}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="mb-3 text-xs text-slate-500">
          Menampilkan {filteredVillageCount} dari {villages.length}{' '}
          desa/kelurahan.
          Filter ini juga berlaku pada tabel kondisi di bawah.
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {filteredPuskesmasGroups.map(({ region, puskesmas, items }) => (
            <div
              key={`${region}-${puskesmas}`}
              className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/60 p-3"
            >
              <div className="mb-2.5 flex items-center justify-between border-b border-slate-200 pb-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    {region}
                  </div>
                  <h3 className="mt-0.5 text-xs font-bold text-slate-800">
                    {puskesmas}
                  </h3>
                </div>
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 border border-slate-200">
                  {items.length} desa
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {items.map((v) => {
                  const tier = getCvSgiTier(v.cv_sgi);
                  const isSelected =
                    selectedVillage?.kalurahan_id === v.kalurahan_id;
                  return (
                    <button
                      key={v.kalurahan_id}
                      type="button"
                      onClick={() => setSelectedVillage(v)}
                      className={`group w-full rounded-lg border p-3 text-left transition cursor-pointer ${tier.tileClass} ${
                        isSelected ? 'ring-2 ring-teal-700 ring-offset-1' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-semibold opacity-75">
                          {v.kalurahan_id} •{' '}
                          {URBAN_RURAL_LABELS[v.urban_rural] ?? v.urban_rural}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tier.badgeClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${tier.dotClass}`} />
                          {tier.label}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-semibold leading-snug">
                        {v.kalurahan_name}
                      </div>
                      <div className="mt-2 flex items-baseline justify-between text-xs">
                        <span className="opacity-80">CV-SGI</span>
                        <span className="font-mono text-sm font-bold">
                          {v.cv_sgi.toFixed(3)}
                        </span>
                      </div>
                      <div className="mt-1.5 grid grid-cols-3 gap-1 border-t border-black/10 pt-1.5 text-[10px] opacity-85">
                        <div>Belum terdeteksi: {v.undiagnosed_gap_pct}%</div>
                        <div>Kemiskinan: {v.poverty_rate_pct}%</div>
                        <div>{v.dist_puskesmas_km} km</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Horizontal Bar Chart Ranking the Selected District */}
      <ChartExportCard
        title="Urutan prioritas desa/kelurahan"
        subtitle="Indeks Kerentanan dan Kesenjangan Layanan (CV-SGI): skor 0-1 yang merangkum risiko penyakit, sulitnya akses, dan kemiskinan. Skor lebih tinggi berarti desa lebih perlu diprioritaskan."
        badge={`${villages.length} wilayah`}
        filename="copc_pulse_cvsgi_ranking"
      >
        <div className="h-[460px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={rankedChartData}
              layout="vertical"
              margin={{ top: 8, right: 32, left: 24, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis
                type="number"
                domain={[0, 1]}
                tick={{ fontSize: 11, fill: '#475569' }}
                tickFormatter={(val) => Number(val).toFixed(2)}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={120}
                tick={{ fontSize: 11, fill: '#0f172a', fontWeight: 500 }}
              />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                contentStyle={{
                  borderRadius: '0.5rem',
                  borderColor: '#cbd5e1',
                  fontSize: '12px',
                }}
                formatter={(value) => [
                  Number(value ?? 0).toFixed(4),
                  'Skor prioritas',
                ]}
                labelFormatter={(label) => `Desa ${String(label)}`}
              />
              <Bar dataKey="cv_sgi" radius={[0, 6, 6, 0]} barSize={20}>
                {rankedChartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.tier.hex} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartExportCard>

      {/* Sortable & Filterable Summary Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900">
              Ringkasan kondisi setiap desa
            </h2>
            <p className="text-xs text-slate-600">
              Filter Puskesmas di atas berlaku di sini.
              Pilih judul kolom untuk mengurutkan data; pilih desa untuk melihat
              rincian dan perbandingan pembagian kunjungan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Cari desa, wilayah, atau Puskesmas"
                placeholder="Cari desa atau Puskesmas..."
                className="w-48 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-teal-600 focus:bg-white"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                {(
                  [
                    ['kalurahan_name', 'Desa / Wilayah'],
                    ['synthetic_n', 'Penduduk'],
                    ['htn_prev_pct', 'Tekanan darah tinggi'],
                    ['dm_prev_pct', 'Diabetes'],
                    ['undiagnosed_gap_pct', 'Belum terdeteksi'],
                    ['poverty_rate_pct', 'Kemiskinan'],
                    ['dist_puskesmas_km', 'Jarak Puskesmas'],
                    ['posbindu_coverage_pct', 'Cakupan Posbindu'],
                    ['cv_sgi', 'Skor prioritas'],
                  ] as [SortKey, string][]
                ).map(([key, label]) => (
                  <th key={key} className="px-3 py-2.5 font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSort(key)}
                      className="inline-flex items-center gap-1 hover:text-teal-700 cursor-pointer"
                    >
                      <span>{label}</span>
                      <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAndSorted.map((v) => {
                const tier = getCvSgiTier(v.cv_sgi);
                return (
                  <tr
                    key={v.kalurahan_id}
                    onClick={() => setSelectedVillage(v)}
                    className="cursor-pointer transition hover:bg-teal-50/40"
                  >
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">
                        {v.kalurahan_name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {v.kalurahan_id} • {v.cluster_region}, {v.district_name} (
                        {URBAN_RURAL_LABELS[v.urban_rural] ?? v.urban_rural})
                      </div>
                      <div className="text-[11px] font-medium text-teal-700">
                        {puskesmasByVillageId.get(v.kalurahan_id)}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700">
                      {v.synthetic_n.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700">
                      {v.htn_prev_pct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700">
                      {v.dm_prev_pct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700">
                      {v.undiagnosed_gap_pct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700">
                      {v.poverty_rate_pct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700">
                      {v.dist_puskesmas_km.toFixed(1)} km
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700">
                      {v.posbindu_coverage_pct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${tier.badgeClass}`}
                      >
                        {v.cv_sgi.toFixed(3)} • {tier.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {filteredAndSorted.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-3 py-8 text-center text-xs text-slate-500"
                  >
                    Tidak ada desa yang cocok dengan pencarian atau filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {/* Slide-Over Detail Drawer */}
      {selectedVillage ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setSelectedVillage(null)}
        >
          <aside
            className="h-full w-full max-w-md overflow-y-auto bg-white p-5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const v = selectedVillage;
              const tier = getCvSgiTier(v.cv_sgi);
              return (
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                          {v.kalurahan_id}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tier.badgeClass}`}
                        >
                          Prioritas {tier.label.toLowerCase()}
                        </span>
                      </div>
                      <h3 className="mt-2 text-lg font-bold text-slate-900">
                        {v.kalurahan_name}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {v.cluster_region} •{' '}
                        {URBAN_RURAL_LABELS[v.urban_rural] ?? v.urban_rural} •
                        Penduduk simulasi: {v.synthetic_n.toLocaleString()} (
                        {v.synthetic_high_risk_pct.toFixed(1)}% berisiko tinggi)
                      </p>
                      <p className="mt-1 text-xs font-medium text-teal-700">
                        Kelompok Puskesmas contoh:{' '}
                        {puskesmasByVillageId.get(v.kalurahan_id)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedVillage(null)}
                      aria-label="Close detail panel"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Composite CV-SGI & 3 Sub-Scores */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Skor prioritas desa
                      </span>
                      <span className="font-mono text-2xl font-bold text-slate-900">
                        {v.cv_sgi.toFixed(4)}
                      </span>
                    </div>

                    <div className="mt-4 space-y-3">
                      {[
                        {
                          label: 'Risiko kesehatan (bobot awal 40%)',
                          value: v.risk_burden_score,
                          color: 'bg-rose-600',
                        },
                        {
                          label: 'Hambatan akses layanan (35%)',
                          value: v.access_barrier_score,
                          color: 'bg-amber-500',
                        },
                        {
                          label: 'Kondisi ekonomi (25%)',
                          value: v.deprivation_score,
                          color: 'bg-teal-600',
                        },
                      ].map((sub) => (
                        <div key={sub.label}>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="text-slate-700">{sub.label}</span>
                            <span className="font-mono font-semibold text-slate-900">
                              {sub.value.toFixed(3)}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full ${sub.color}`}
                              style={{
                                width: `${Math.min(100, Math.max(2, sub.value * 100))}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Epidemiological & Access Metrics */}
                  <div>
                    <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                      Rincian kondisi desa dalam simulasi
                    </h4>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        ['Tekanan darah tinggi', `${v.htn_prev_pct.toFixed(1)}%`],
                        ['Diabetes', `${v.dm_prev_pct.toFixed(1)}%`],
                        [
                          'Perkiraan belum terdeteksi',
                          `${v.undiagnosed_gap_pct.toFixed(1)}%`,
                        ],
                        ['Penduduk miskin', `${v.poverty_rate_pct.toFixed(1)}%`],
                        [
                          'Jarak ke Puskesmas',
                          `${v.dist_puskesmas_km.toFixed(1)} km`,
                        ],
                        [
                          'Cakupan layanan Posbindu',
                          `${v.posbindu_coverage_pct.toFixed(1)}%`,
                        ],
                      ].map(([label, val]) => (
                        <div
                          key={label}
                          className="rounded-lg border border-slate-200 bg-white p-3"
                        >
                          <div className="text-[11px] text-slate-500">{label}</div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                            {val}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Baseline 20% Quotas */}
                  <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-teal-900">
                      Contoh pembagian kunjungan (kapasitas 20%)
                    </h4>
                    <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-white p-2 border border-slate-200">
                        <div className="text-[10px] text-slate-500">                        Rata</div>
                        <div className="font-mono text-sm font-bold text-slate-800">
                          {v.quota_20_policy_a}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {((v.quota_20_policy_a / v.synthetic_n) * 100).toFixed(1)}%
                        </div>
                      </div>
                      <div className="rounded-lg bg-white p-2 border border-slate-200">
                        <div className="text-[10px] text-slate-500">                        Dekat</div>
                        <div className="font-mono text-sm font-bold text-amber-700">
                          {v.quota_20_policy_b}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {((v.quota_20_policy_b / v.synthetic_n) * 100).toFixed(1)}%
                        </div>
                      </div>
                      <div className="rounded-lg bg-white p-2 border border-teal-300">
                        <div className="text-[10px] font-semibold text-teal-800">
                          Sesuai kebutuhan
                        </div>
                        <div className="font-mono text-sm font-bold text-teal-700">
                          {v.quota_20_policy_c}
                        </div>
                        <div className="text-[10px] text-teal-700">
                          {((v.quota_20_policy_c / v.synthetic_n) * 100).toFixed(1)}%
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </aside>
        </div>
      ) : null}
    </div>
  );
}
