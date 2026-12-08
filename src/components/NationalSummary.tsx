import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Users } from 'lucide-react';
import type { NationalRegencySummaryData } from '../types/copc';
import { getCvSgiTier } from '../utils/allocator';
import { scoreNationalRegencies } from '../utils/nationalSummary';

interface NationalSummaryProps {
  data: NationalRegencySummaryData;
}

type SortMode = 'priority' | 'population' | 'risk';

const PAGE_SIZE = 20;

export function NationalSummary({ data }: NationalSummaryProps) {
  const [provinceFilter, setProvinceFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('priority');
  const [page, setPage] = useState(0);

  const scoredRegencies = useMemo(
    () => scoreNationalRegencies(data.regencies),
    [data.regencies],
  );
  const provinceOptions = useMemo(
    () =>
      Array.from(
        new Set(scoredRegencies.map((regency) => regency.provinceName)),
      ).sort((a, b) => a.localeCompare(b, 'id')),
    [scoredRegencies],
  );

  const filteredRegencies = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase('id');
    return scoredRegencies
      .filter((regency) => {
        if (
          provinceFilter !== 'ALL' &&
          regency.provinceName !== provinceFilter
        ) {
          return false;
        }
        return (
          !query ||
          regency.name.toLocaleLowerCase('id').includes(query) ||
          regency.provinceName.toLocaleLowerCase('id').includes(query) ||
          regency.code.includes(query)
        );
      })
      .sort((a, b) => {
        if (sortMode === 'population') return b.population - a.population;
        if (sortMode === 'risk') {
          return b.simulatedHighRiskN - a.simulatedHighRiskN;
        }
        return b.cvSgi - a.cvSgi;
      });
  }, [provinceFilter, scoredRegencies, searchTerm, sortMode]);

  const totalPopulation = scoredRegencies.reduce(
    (sum, regency) => sum + regency.population,
    0,
  );
  const totalHighRisk = scoredRegencies.reduce(
    (sum, regency) => sum + regency.simulatedHighRiskN,
    0,
  );
  const overallHighRiskPct =
    totalPopulation > 0 ? (totalHighRisk / totalPopulation) * 100 : 0;
  const highestPriority = [...scoredRegencies].sort(
    (a, b) => b.cvSgi - a.cvSgi,
  )[0];
  const pageCount = Math.ceil(filteredRegencies.length / PAGE_SIZE);
  const visibleRegencies = filteredRegencies.slice(
    page * PAGE_SIZE,
    (page + 1) * PAGE_SIZE,
  );
  const firstVisible = filteredRegencies.length === 0 ? 0 : page * PAGE_SIZE + 1;
  const lastVisible = Math.min((page + 1) * PAGE_SIZE, filteredRegencies.length);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-teal-200 bg-gradient-to-br from-teal-50 to-white p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-bold text-slate-900">
          Ringkasan prioritas kabupaten/kota seluruh Indonesia
        </h2>
        <p className="mt-1 max-w-4xl text-xs leading-relaxed text-slate-700">
          Perhitungan mencakup 38 provinsi. Tabel merangkum 514 kabupaten/kota,
          bukan puluhan ribu desa. Filter provinsi hanya menyaring tabel; angka
          total di bawah tetap mencakup seluruh Indonesia.
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
            Populasi rujukan nasional
            <Users className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {totalPopulation.toLocaleString('id-ID')}
          </div>
          <p className="mt-1 text-xs text-slate-600">jiwa di 38 provinsi</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Perkiraan risiko tinggi
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {totalHighRisk.toLocaleString('id-ID')}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {overallHighRiskPct.toFixed(1)}% • hasil indikator dummy
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Wilayah yang dihitung
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {scoredRegencies.length}
          </div>
          <p className="mt-1 text-xs text-slate-600">kabupaten/kota</p>
        </div>

        <div className="rounded-xl border border-rose-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Skor prioritas nasional tertinggi
          </div>
          <div className="mt-2 truncate text-lg font-bold text-slate-900">
            {highestPriority?.name ?? '—'}
          </div>
          <p className="mt-1 truncate text-xs text-slate-600">
            {highestPriority?.provinceName ?? '—'} • CV-SGI{' '}
            {highestPriority?.cvSgi.toFixed(3) ?? '—'}
          </p>
        </div>
      </div>

      <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950">
        <strong>Catatan data:</strong> Populasi rujukan tersedia di tingkat
        kabupaten/kota. Indikator kesehatan, kemiskinan, akses, dan perkiraan
        risiko adalah dummy yang digabung secara berbobot populasi. Skor
        dibandingkan secara nasional, tetapi bukan angka BPS atau penilaian
        resmi wilayah.
      </p>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Daftar kabupaten/kota menurut prioritas
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Skor dihitung relatif terhadap seluruh 514 kabupaten/kota.
                Halaman ini tidak menampilkan rincian desa.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                Cari wilayah
                <span className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(event) => {
                      setSearchTerm(event.target.value);
                      setPage(0);
                    }}
                    aria-label="Cari kabupaten, kota, atau provinsi"
                    placeholder="Nama wilayah atau kode..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-sm font-normal text-slate-800 outline-none focus:border-teal-600 sm:w-56"
                  />
                </span>
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                Provinsi
                <select
                  aria-label="Saring menurut provinsi"
                  value={provinceFilter}
                  onChange={(event) => {
                    setProvinceFilter(event.target.value);
                    setPage(0);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-600"
                >
                  <option value="ALL">Semua provinsi</option>
                  {provinceOptions.map((province) => (
                    <option key={province} value={province}>
                      {province}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">
              Menampilkan {firstVisible}–{lastVisible} dari{' '}
              {filteredRegencies.length} kabupaten/kota
            </span>
            <label className="flex items-center gap-2 font-medium text-slate-700">
              Urutkan menurut
              <select
                aria-label="Urutkan kabupaten/kota"
                value={sortMode}
                onChange={(event) => {
                  setSortMode(event.target.value as SortMode);
                  setPage(0);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-normal text-slate-800 outline-none focus:border-teal-600"
              >
                <option value="priority">Skor prioritas</option>
                <option value="population">Jumlah penduduk</option>
                <option value="risk">Perkiraan risiko tinggi</option>
              </select>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-3 font-semibold">Urutan</th>
                <th className="px-3 py-3 font-semibold">Kabupaten / kota</th>
                <th className="px-3 py-3 font-semibold">Provinsi</th>
                <th className="px-3 py-3 text-right font-semibold">
                  Populasi rujukan
                </th>
                <th className="px-3 py-3 text-right font-semibold">
                  Risiko tinggi (simulasi)
                </th>
                <th className="px-3 py-3 text-right font-semibold">
                  Skor prioritas
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRegencies.map((regency, index) => {
                const tier = getCvSgiTier(regency.cvSgi);
                const rank = page * PAGE_SIZE + index + 1;
                const highRiskPct =
                  regency.population > 0
                    ? (regency.simulatedHighRiskN / regency.population) * 100
                    : 0;

                return (
                  <tr key={regency.code} className="hover:bg-teal-50/40">
                    <td className="px-3 py-3 font-mono text-slate-500">
                      {rank}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-900">
                        {regency.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Kode {regency.code}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-700">
                      {regency.provinceName}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-700">
                      {regency.population.toLocaleString('id-ID')}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="font-mono text-slate-800">
                        {regency.simulatedHighRiskN.toLocaleString('id-ID')}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {highRiskPct.toFixed(1)}%
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 font-mono font-semibold ${tier.badgeClass}`}
                      >
                        {regency.cvSgi.toFixed(3)} • {tier.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {visibleRegencies.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-8 text-center text-slate-500"
                  >
                    Tidak ada kabupaten/kota yang cocok. Coba kata pencarian
                    atau provinsi lain.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(0, current - 1))}
            disabled={page === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Sebelumnya
          </button>
          <span className="text-xs text-slate-500">
            Halaman {pageCount === 0 ? 0 : page + 1} dari {pageCount}
          </span>
          <button
            type="button"
            onClick={() =>
              setPage((current) => Math.min(pageCount - 1, current + 1))
            }
            disabled={page >= pageCount - 1}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Berikutnya
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
}
