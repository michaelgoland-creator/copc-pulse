import {
  BookOpen,
  Calculator,
  Database,
  ExternalLink,
  Layers,
  ShieldAlert,
} from 'lucide-react';

export function Methodology() {
  return (
    <div className="space-y-6">
      {/* COMPHI & ILP Cluster 1-4 Alignment */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-teal-50 p-2 text-teal-700">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-slate-900">
                Bagaimana SOROT mendukung layanan kesehatan primer
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Mengubah kebutuhan warga menjadi rencana kunjungan Puskesmas
              </p>
            </div>
          </div>

          <a
            href="https://comphi.sinergis.org/comphi"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 shrink-0"
          >
            <span>Referensi COMPHI</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <p className="mt-4 text-xs sm:text-sm leading-relaxed text-slate-700">
          SOROT menerapkan pendekatan{' '}
          <strong>
            perawatan kesehatan primer yang berorientasi pada masyarakat
          </strong>{' '}
          dan mendukung prinsip <strong>Integrasi Layanan Primer (ILP)</strong>.
          Alih-alih hanya menunggu warga datang ke fasilitas kesehatan, tim
          Puskesmas dapat memakai simulasi ini untuk mempertimbangkan risiko
          penyakit, jarak layanan, dan kondisi ekonomi saat merencanakan
          pemeriksaan keliling atau kunjungan kader.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              cluster: 'ILP 1',
              title: 'Pengelolaan dan data',
              desc: 'Melihat desa prioritas, mengatur kapasitas kunjungan, dan mengunduh contoh pembagian jadwal.',
              color: 'border-slate-200 bg-slate-50',
            },
            {
              cluster: 'ILP 2',
              title: 'Ibu, anak, dan remaja',
              desc: 'Rencana kunjungan dapat membantu tim mengatur layanan Posyandu dan Pustu di wilayah yang kurang terjangkau.',
              color: 'border-teal-200 bg-teal-50/50',
            },
            {
              cluster: 'ILP 3',
              title: 'Dewasa dan lansia',
              desc: 'Simulasi memusatkan perhatian pada risiko tekanan darah tinggi dan diabetes yang mungkin belum diketahui.',
              color: 'border-emerald-200 bg-emerald-50/50',
            },
            {
              cluster: 'ILP 4',
              title: 'Penyakit menular dan pemantauan',
              desc: 'Prinsip pemerataan kunjungan dapat mendukung pemantauan warga dan tindak lanjut di tiap desa.',
              color: 'border-amber-200 bg-amber-50/50',
            },
          ].map((item) => (
            <div
              key={item.cluster}
              className={`rounded-xl border p-4 ${item.color}`}
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                {item.cluster}
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900">
                {item.title}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Mathematical Equations */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <div className="rounded-lg bg-slate-100 p-2 text-slate-700">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900">
              Cara kerja perhitungan
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Ringkasan faktor yang menentukan prioritas dan cara menghitung
              pembagian kunjungan
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
              1. Skor kebutuhan desa (CV-SGI)
            </h3>
            <div className="mt-2 rounded-lg bg-white p-3 font-mono text-xs text-slate-900 border border-slate-200 overflow-x-auto">
              CV-SGI_i = w1 · RiskBurden_i + w2 · AccessBarrier_i + w3 ·
              Deprivation_i
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Skor akhir berada pada rentang 0 sampai 1. Nilai lebih tinggi
              berarti kebutuhan diperkirakan lebih besar. Secara awal, bobotnya{' '}
              <code>(w1, w2, w3) = (0.40, 0.35, 0.25)</code>, lalu dinormalisasi
              otomatis agar jumlahnya 100%. Risiko kesehatan
              mencakup tekanan darah tinggi, diabetes, dan kemungkinan kasus
              yang belum diketahui. Akses mempertimbangkan jarak ke Puskesmas
              dan jangkauan Posbindu, sedangkan kondisi ekonomi diwakili tingkat
              kemiskinan.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
              2. Tiga cara membagi kunjungan
            </h3>
            <div className="mt-2 space-y-1.5 rounded-lg bg-white p-3 font-mono text-[11px] text-slate-900 border border-slate-200 overflow-x-auto">
              <div>A (Dibagi rata): q_i = B · (N_i / ΣN_j)</div>
              <div>B (Wilayah mudah dijangkau): q_i = B · (c_i / Σc_j)</div>
              <div>
                C (Berdasarkan kebutuhan): q_i = clip(f·N_i + λ·N_i·CV-SGI_i,
                f·N_i, 0.90·N_i)
              </div>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Jumlah kunjungan mengikuti kapasitas yang dipilih (awal 20%).
              Metode C memberi setiap desa jatah minimum (awal 5%), lalu
              menambahkan kunjungan pada desa yang skornya lebih tinggi. Jatah
              maksimal dibatasi 90% dari penduduk simulasi di tiap desa.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
              3. Perkiraan temuan dan jumlah pemeriksaan
            </h3>
            <div className="mt-2 space-y-1.5 rounded-lg bg-white p-3 font-mono text-xs text-slate-900 border border-slate-200 overflow-x-auto">
              <div>
                Detected_i = q_i · p_highrisk,i · Se (sensitivitas skrining
                rata-rata = 0.88)
              </div>
              <div>
                Yield (%) = (ΣDetected_i / B) × 100 &nbsp;|&nbsp; NNS = B /
                ΣDetected_i
              </div>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              “Temuan” memperkirakan jumlah orang berisiko yang dapat diketahui
              melalui pemeriksaan. “Orang diperiksa per temuan” adalah rata-rata
              jumlah pemeriksaan untuk menemukan satu orang berisiko; makin
              kecil nilainya, makin efisien dalam simulasi. Pembanding
              menjalankan 1.000 iterasi per skenario dengan sensitivitas skrining
              rata-rata 88% untuk menunjukkan kisaran hasil model, bukan
              kepastian hasil nyata. Nilai ini adalah sensitivitas, bukan ukuran
              akurasi pemeriksaan secara keseluruhan.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
              4. Indeks pemerataan kunjungan
            </h3>
            <div className="mt-2 rounded-lg bg-white p-3 font-mono text-xs text-slate-900 border border-slate-200 overflow-x-auto">
              CI = Σ (p_k-1 · L_k − p_k · L_k-1) &nbsp; ∈ [-1, +1]
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Desa diurutkan dari tingkat kemiskinan tertinggi ke terendah.
              Nilai indeks negatif berarti porsi kunjungan lebih banyak
              menjangkau wilayah miskin; nilai positif berarti lebih banyak
              menjangkau wilayah yang lebih mampu. Indeks ini menjelaskan
              pemerataan pembagian, bukan mutu layanan tiap orang.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-teal-200 bg-teal-50/50 p-5 sm:p-6 shadow-sm">
        <h2 className="text-base sm:text-lg font-semibold text-slate-900">
          Cara membaca Ringkasan Nasional
        </h2>
        <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-700">
          Halaman ini menghitung indikator sintetis untuk seluruh 38 provinsi,
          lalu merangkum hasilnya dalam 514 kabupaten/kota. Nilai indikator tiap
          kabupaten/kota digabung dari desa-desa simulasi dengan bobot jumlah
          penduduk simulasi; skor prioritas kemudian dibandingkan terhadap
          kabupaten/kota di seluruh Indonesia.
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs sm:text-sm leading-relaxed text-slate-700">
          <li>
            Populasi kabupaten/kota adalah angka rujukan dari tabel sumber
            agregat 2025. Perkiraan risiko dan indikator lain tetap simulasi.
          </li>
          <li>
            Filter provinsi, pencarian, dan pengurutan hanya mengubah daftar
            yang terlihat. Kartu angka di atas tetap merangkum seluruh
            Indonesia.
          </li>
          <li>
            Tabel menampilkan 20 kabupaten/kota per halaman agar mudah dibaca.
            Skor yang tinggi berarti prioritas relatif lebih tinggi dalam model,
            bukan penilaian resmi atau kondisi nyata.
          </li>
        </ul>
      </section>

      {/* National Region Data Sources */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <div className="rounded-lg bg-teal-50 p-2 text-teal-700">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900">
              Sumber wilayah dan batasan data nasional
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Nama wilayah tersedia nasional; angka di tingkat desa tidak
              seluruhnya berasal dari pengukuran resmi
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="px-3 py-2.5 font-semibold">Sumber</th>
                <th className="px-3 py-2.5 font-semibold">Informasi yang digunakan</th>
                <th className="px-3 py-2.5 font-semibold">Kegunaan dalam simulasi</th>
                <th className="px-3 py-2.5 font-semibold">Cakupan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="px-3 py-3 font-semibold text-slate-900">
                  Kode dan nama wilayah
                </td>
                <td className="px-3 py-3">
                  Direktori provinsi, kabupaten/kota, kecamatan, dan
                  desa/kelurahan dengan kode wilayah
                </td>
                <td className="px-3 py-3">
                  Membuat pemilihan wilayah bertingkat untuk seluruh Indonesia
                </td>
                <td className="px-3 py-3">
                  <a
                    href="https://github.com/cahyadsn/wilayah/blob/d68e8d5516f969d1905d0b2940f20034becb0db7/db/wilayah.sql"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-teal-800 underline"
                  >
                    Kepmendagri 2025; sumber direvisi 2026
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </td>
              </tr>
              <tr>
                <td className="px-3 py-3 font-semibold text-slate-900">
                  Populasi Indonesia, provinsi, kabupaten/kota
                </td>
                <td className="px-3 py-3">
                  Total agregat dari berkas penduduk pada sumber wilayah
                </td>
                <td className="px-3 py-3">
                  Menjadi total rujukan untuk membagi populasi ke wilayah di
                  bawah kabupaten/kota
                </td>
                <td className="px-3 py-3">
                  <a
                    href="https://github.com/cahyadsn/wilayah/blob/51994c566f7fe1f02331bc9ffdedd0552aa4a43c/db/wilayah_penduduk.sql"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-teal-800 underline"
                  >
                    Tabel sumber 2025
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </td>
              </tr>
              <tr>
                <td className="px-3 py-3 font-semibold text-slate-900">
                  Populasi kecamatan dan desa/kelurahan
                </td>
                <td className="px-3 py-3">
                  Jumlah penduduk dipecah secara deterministik dari total
                  kabupaten/kota
                </td>
                <td className="px-3 py-3">
                  Menjaga jumlah seluruh desa/kelurahan agar sama dengan total
                  populasi induknya
                </td>
                <td className="px-3 py-3 font-mono text-[11px]">
                  Simulasi; bukan angka resmi tingkat kecamatan/desa
                </td>
              </tr>
              <tr>
                <td className="px-3 py-3 font-semibold text-slate-900">
                  Indikator kesehatan dan ekonomi
                </td>
                <td className="px-3 py-3">
                  Risiko, kemiskinan, jarak, dan cakupan layanan dibuat untuk
                  mencoba cara kerja model
                </td>
                <td className="px-3 py-3">
                  Menghasilkan skor prioritas dan kuota simulasi yang dapat
                  diubah pengguna
                </td>
                <td className="px-3 py-3 font-mono text-[11px]">
                  Seluruhnya sintetis; bukan data BPS atau catatan kesehatan
                </td>
              </tr>
              <tr>
                <td className="px-3 py-3 font-semibold text-slate-900">
                  Kelompok Puskesmas
                </td>
                <td className="px-3 py-3">
                  Desa/kelurahan dibagi bergiliran berdasarkan nama ke dua
                  kelompok
                </td>
                <td className="px-3 py-3">
                  Memungkinkan pengguna mencoba fungsi filter
                </td>
                <td className="px-3 py-3 font-mono text-[11px]">
                  Bukan wilayah kerja resmi
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Limitations & Ethical Safeguards */}
      <section className="rounded-xl border border-amber-300 bg-amber-50/70 p-5 sm:p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-amber-100 p-2 text-amber-800 shrink-0">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-amber-950">
                Batasan dan penggunaan yang bertanggung jawab
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                <BookOpen className="h-3 w-3" />
                Hanya simulasi, belum diuji di lapangan
              </span>
            </div>
            <ul className="list-disc space-y-1.5 pl-4 text-xs sm:text-sm leading-relaxed text-amber-950/90">
              <li>
                <strong>Bukan data lapangan:</strong> Indikator kesehatan,
                ekonomi, dan jumlah penduduk tingkat kecamatan/desa merupakan{' '}
                <em>
                  data sintetis untuk wilayah yang dipilih
                </em>
                . Hanya total populasi di tingkat Indonesia, provinsi, dan
                kabupaten/kota yang diambil dari tabel agregat sumber data 2025.
                Nilai kesehatan/ekonomi bukan angka BPS per desa.
              </li>
              <li>
                <strong>Tidak memakai data pribadi:</strong> SOROT hanya
                menggunakan ringkasan statistik dan data sintetis. Nama, NIK,
                rekam medis, serta lokasi pasien nyata tidak digunakan.
              </li>
              <li>
                <strong>Skor desa tidak mewakili setiap orang:</strong> Di dalam
                desa yang terlihat mampu tetap bisa ada warga yang membutuhkan.
                Karena itu, metode C menyediakan jatah minimum untuk setiap desa
                (awal 5% dan dapat diubah).
              </li>
              <li>
                <strong>Alat bantu perencanaan, bukan keputusan medis:</strong>{' '}
                Hasil hanya untuk membantu menyusun jadwal kunjungan. Hasil
                tidak boleh digunakan untuk menolak atau membatasi layanan
                kesehatan seseorang.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
