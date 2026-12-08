import { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart2,
  BookOpen,
  Globe2,
  LoaderCircle,
  Map as MapIcon,
  Sliders,
} from 'lucide-react';
import { BenchmarkLab } from './components/BenchmarkLab';
import { CommunityDiagnosis } from './components/CommunityDiagnosis';
import { Methodology } from './components/Methodology';
import { NationalSummary } from './components/NationalSummary';
import { OutreachSimulator } from './components/OutreachSimulator';
import type {
  BenchmarkSummary,
  DistrictData,
  NationalRegionIndex,
  NationalRegencySummaryData,
  NationalRegencyData,
} from './types/copc';
import { createNationalDistrictData } from './utils/nationalDemo';

type TabId =
  | 'diagnosis'
  | 'national'
  | 'simulator'
  | 'benchmark'
  | 'methodology';

const TABS: {
  id: TabId;
  label: string;
  shortLabel: string;
  icon: typeof MapIcon;
}[] = [
  {
    id: 'diagnosis',
    label: 'Peta Kondisi Desa',
    shortLabel: 'Peta Desa',
    icon: MapIcon,
  },
  {
    id: 'national',
    label: 'Ringkasan Nasional',
    shortLabel: 'Nasional',
    icon: Globe2,
  },
  {
    id: 'simulator',
    label: 'Atur Kunjungan',
    shortLabel: 'Atur',
    icon: Sliders,
  },
  {
    id: 'benchmark',
    label: 'Bandingkan Hasil',
    shortLabel: 'Bandingkan',
    icon: BarChart2,
  },
  {
    id: 'methodology',
    label: 'Cara Kerja & Data',
    shortLabel: 'Cara Kerja',
    icon: BookOpen,
  },
];

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('diagnosis');
  const [benchmarkData, setBenchmarkData] = useState<BenchmarkSummary | null>(
    null,
  );
  const [nationalSummaryData, setNationalSummaryData] =
    useState<NationalRegencySummaryData | null>(null);
  const [regionIndex, setRegionIndex] = useState<NationalRegionIndex | null>(
    null,
  );
  const [regencyData, setRegencyData] = useState<NationalRegencyData | null>(
    null,
  );
  const [selectedProvinceCode, setSelectedProvinceCode] = useState('');
  const [selectedRegencyCode, setSelectedRegencyCode] = useState('');
  const [selectedDistrictCode, setSelectedDistrictCode] = useState('');
  const [selectedVillageCode, setSelectedVillageCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [regencyLoading, setRegencyLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [regencyError, setRegencyError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadStaticData() {
      setLoading(true);
      setError(null);
      try {
        const [regionRes, benchmarkRes, nationalSummaryRes] = await Promise.all([
          fetch(`${import.meta.env.BASE_URL}data/national/region_index.json`),
          fetch(`${import.meta.env.BASE_URL}data/benchmark_summary.json`),
          fetch(`${import.meta.env.BASE_URL}data/national/regency_summary.json`),
        ]);

        if (!regionRes.ok || !benchmarkRes.ok || !nationalSummaryRes.ok) {
          throw new Error(
            `Gagal memuat data aplikasi (HTTP ${regionRes.status} / ${benchmarkRes.status} / ${nationalSummaryRes.status}).`,
          );
        }

        const [regionJson, benchmarkJson, nationalSummaryJson] = (await Promise.all([
          regionRes.json(),
          benchmarkRes.json(),
          nationalSummaryRes.json(),
        ])) as [
          NationalRegionIndex,
          BenchmarkSummary,
          NationalRegencySummaryData,
        ];

        if (!cancelled) {
          setRegionIndex(regionJson);
          setBenchmarkData(benchmarkJson);
          setNationalSummaryData(nationalSummaryJson);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unexpected error loading static JSON data.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadStaticData();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!selectedRegencyCode) return;

    async function loadRegencyData() {
      try {
        const response = await fetch(
          `${import.meta.env.BASE_URL}data/national/regencies/${selectedRegencyCode}.json`,
        );
        if (!response.ok) {
          throw new Error(
            `Gagal memuat rincian kabupaten/kota (HTTP ${response.status}).`,
          );
        }
        const data = (await response.json()) as NationalRegencyData;
        if (!cancelled) setRegencyData(data);
      } catch (err) {
        if (!cancelled) {
          setRegencyError(
            err instanceof Error
              ? err.message
              : 'Terjadi kesalahan saat memuat rincian wilayah.',
          );
        }
      } finally {
        if (!cancelled) setRegencyLoading(false);
      }
    }

    void loadRegencyData();
    return () => {
      cancelled = true;
    };
  }, [selectedRegencyCode]);

  const selectedProvince = regionIndex?.provinces.find(
    (province) => province.code === selectedProvinceCode,
  );
  const selectedProvinceName = selectedProvince?.name ?? 'Indonesia';
  const regencyOptions = selectedProvince?.regencies ?? [];
  const districtOptions = regencyData?.districts ?? [];
  const selectedRegency = regencyOptions.find(
    (regency) => regency.code === selectedRegencyCode,
  );
  const selectedDistrict = districtOptions.find(
    (district) => district.code === selectedDistrictCode,
  );
  const villageOptions = selectedDistrict?.villages ?? [];
  const districtData: DistrictData | null =
    regencyData && selectedDistrictCode
      ? createNationalDistrictData(
          regencyData,
          selectedDistrictCode,
          selectedVillageCode,
          selectedProvinceName,
        )
      : null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Persistent Top Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-start sm:items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                  SOROT
                </h1>
                <span className="rounded-md bg-teal-50 border border-teal-200 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                  Simulasi layanan jemput bola
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                Alat bantu untuk merencanakan kunjungan Puskesmas yang lebih
                tepat sasaran dan merata.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-900 px-3 py-1 text-xs font-semibold text-white shadow-xs">
              Expo PDK3MI Regional IV 2026
            </span>
          </div>
        </div>

        {/* Main Navigation */}
        <nav
          aria-label="Menu utama"
          className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
        >
          <div className="-mb-px flex gap-1 overflow-x-auto border-t border-slate-100 pt-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium transition cursor-pointer ${
                    isActive
                      ? 'border-teal-700 text-teal-800 bg-teal-50/40'
                      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      isActive ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <section
          className={`mb-6 rounded-xl border border-teal-200 bg-gradient-to-br from-teal-50 to-white p-4 shadow-sm sm:p-5 ${
            activeTab === 'national' ? 'hidden' : ''
          }`}
        >
          <h2 className="text-base font-bold text-slate-900">
            Membantu menentukan desa mana yang perlu didatangi lebih dulu
          </h2>
          <p className="mt-1 max-w-4xl text-sm leading-relaxed text-slate-700">
            SOROT membandingkan kebutuhan kesehatan, kemudahan mencapai
            Puskesmas, dan kondisi ekonomi desa/kelurahan. Pilih wilayah secara
            berurutan dari provinsi hingga kecamatan untuk mencoba simulasi.
          </p>
          <ol className="mt-4 grid gap-2 text-xs text-slate-700 sm:grid-cols-3">
            <li className="rounded-lg border border-slate-200 bg-white p-3">
              <strong className="block text-slate-900">1. Pilih wilayah</strong>
              Tentukan provinsi, kabupaten/kota, dan kecamatan.
            </li>
            <li className="rounded-lg border border-slate-200 bg-white p-3">
              <strong className="block text-slate-900">2. Lihat prioritas</strong>
              Tinjau desa/kelurahan dan alasan skor simulasinya.
            </li>
            <li className="rounded-lg border border-slate-200 bg-white p-3">
              <strong className="block text-slate-900">3. Coba pembagian</strong>
              Atur kapasitas kunjungan, bandingkan, lalu unduh contoh jadwal.
            </li>
          </ol>
        </section>

        <section
          className={`mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${
            activeTab === 'national' ? 'hidden' : ''
          }`}
        >
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">
              Pilih wilayah yang ingin dipelajari
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Pilih berurutan: provinsi → kabupaten/kota → kecamatan. Desa atau
              kelurahan bersifat opsional.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
              Provinsi
              <select
                aria-label="Pilih provinsi"
                value={selectedProvinceCode}
                onChange={(event) => {
                  setSelectedProvinceCode(event.target.value);
                  setSelectedRegencyCode('');
                  setSelectedDistrictCode('');
                  setSelectedVillageCode('');
                  setRegencyData(null);
                  setRegencyLoading(false);
                  setRegencyError(null);
                }}
                disabled={!regionIndex}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-600 disabled:bg-slate-100"
              >
                <option value="">Pilih provinsi</option>
                {regionIndex?.provinces.map((province) => (
                  <option key={province.code} value={province.code}>
                    {province.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
              Kabupaten / kota
              <select
                aria-label="Pilih kabupaten atau kota"
                value={selectedRegencyCode}
                onChange={(event) => {
                  const regencyCode = event.target.value;
                  setSelectedRegencyCode(regencyCode);
                  setSelectedDistrictCode('');
                  setSelectedVillageCode('');
                  setRegencyData(null);
                  setRegencyLoading(Boolean(regencyCode));
                  setRegencyError(null);
                }}
                disabled={!selectedProvinceCode}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-600 disabled:bg-slate-100"
              >
                <option value="">Pilih kabupaten/kota</option>
                {regencyOptions.map((regency) => (
                  <option key={regency.code} value={regency.code}>
                    {regency.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
              Kecamatan
              <select
                aria-label="Pilih kecamatan"
                value={selectedDistrictCode}
                onChange={(event) => {
                  setSelectedDistrictCode(event.target.value);
                  setSelectedVillageCode('');
                }}
                disabled={!regencyData || regencyLoading}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-600 disabled:bg-slate-100"
              >
                <option value="">Pilih kecamatan</option>
                {districtOptions.map((district) => (
                  <option key={district.code} value={district.code}>
                    {district.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
              Desa / kelurahan
              <select
                aria-label="Pilih desa atau kelurahan"
                value={selectedVillageCode}
                onChange={(event) => setSelectedVillageCode(event.target.value)}
                disabled={!selectedDistrict}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-teal-600 disabled:bg-slate-100"
              >
                <option value="">Semua desa/kelurahan</option>
                {villageOptions.map((village) => (
                  <option key={village.code} value={village.code}>
                    {village.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
            <span>
              Direktori nasional: {regionIndex?.metadata.provinceCount ?? '—'}{' '}
              provinsi, {regionIndex?.metadata.regencyCount ?? '—'}{' '}
              kabupaten/kota, {regionIndex?.metadata.districtCount ?? '—'}{' '}
              kecamatan, dan{' '}
              {regionIndex?.metadata.villageCount.toLocaleString('id-ID') ?? '—'}{' '}
              desa/kelurahan.
            </span>
            {regencyLoading ? (
              <span className="inline-flex items-center gap-1 text-teal-700">
                <LoaderCircle className="h-3 w-3 animate-spin" />
                Memuat daftar kecamatan...
              </span>
            ) : null}
          </div>
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-950">
            {selectedRegency
              ? `Populasi rujukan ${selectedRegency.name}: ${selectedRegency.population.toLocaleString('id-ID')} jiwa. Populasi kecamatan dan desa/kelurahan dibagi secara sintetis agar jumlahnya sama dengan total kabupaten/kota.`
              : 'Populasi tingkat provinsi dan kabupaten/kota berasal dari tabel agregat sumber data 2025. Rincian kecamatan/desa dan indikator kesehatan/ekonomi adalah simulasi, bukan angka resmi BPS untuk wilayah tersebut.'}
          </p>
        </section>

        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
                />
              ))}
            </div>
            <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
          </div>
        ) : error ? (
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-900">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-700" />
            <div>
              <h2 className="text-sm font-bold">
                Data simulasi tidak dapat dimuat
              </h2>
              <p className="mt-1 text-xs">{error}</p>
            </div>
          </div>
        ) : regionIndex && benchmarkData && nationalSummaryData ? (
          <>
            {activeTab === 'national' ? (
              <NationalSummary data={nationalSummaryData} />
            ) : null}
            {activeTab === 'benchmark' ? (
              <BenchmarkLab benchmark={benchmarkData} />
            ) : null}
            {activeTab === 'methodology' ? <Methodology /> : null}
            {activeTab === 'diagnosis' || activeTab === 'simulator' ? (
              regencyError ? (
                <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-900">
                  <AlertCircle className="h-5 w-5 shrink-0 text-rose-700" />
                  <div>
                    <h2 className="text-sm font-bold">
                      Rincian wilayah tidak dapat dimuat
                    </h2>
                    <p className="mt-1 text-xs">{regencyError}</p>
                  </div>
                </div>
              ) : !selectedDistrictCode ? (
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-5 text-sky-950">
                  <h2 className="text-sm font-bold">
                    Pilih provinsi, kabupaten/kota, dan kecamatan terlebih dahulu
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed">
                    Setelah kecamatan dipilih, daftar desa/kelurahan dan
                    simulasi prioritas akan ditampilkan. Anda juga dapat
                    memilih satu desa/kelurahan untuk melihatnya saja.
                  </p>
                </div>
              ) : regencyLoading ? (
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
                  <LoaderCircle className="h-4 w-4 animate-spin text-teal-700" />
                  Memuat data wilayah yang dipilih...
                </div>
              ) : districtData ? (
                activeTab === 'diagnosis' ? (
                  <CommunityDiagnosis
                    key={selectedDistrictCode}
                    data={districtData}
                  />
                ) : (
                  <OutreachSimulator
                    key={selectedDistrictCode}
                    data={districtData}
                  />
                )
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
                  <h2 className="text-sm font-bold">
                    Data simulasi untuk wilayah ini tidak tersedia
                  </h2>
                  <p className="mt-1 text-xs">
                    Pilih kecamatan lain atau periksa kembali data wilayah.
                  </p>
                </div>
              )
            ) : null}
          </>
        ) : null}
      </main>

      {/* Subtle Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>
            SOROT • Alat bantu perencanaan layanan kesehatan berbasis
            kebutuhan masyarakat
          </span>
          <span>
            Simulasi dengan data sintetis • Expo PDK3MI Regional IV 2026
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
