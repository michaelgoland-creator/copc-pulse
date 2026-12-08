import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { toPng } from 'html-to-image';
import { Check, Download, Loader2 } from 'lucide-react';

interface ChartExportCardProps {
  title: string;
  subtitle?: string;
  badge?: string;
  filename: string;
  headerRight?: ReactNode;
  children: ReactNode;
}

/**
 * Reusable card wrapper providing 300 DPI (pixelRatio: 3) PNG export via
 * html-to-image for A1 scientific poster readiness, with mandatory provenance labeling.
 */
export function ChartExportCard({
  title,
  subtitle,
  badge,
  filename,
  headerRight,
  children,
}: ChartExportCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleDownloadPng = async () => {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    setExportError(null);

    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 3,
        backgroundColor: '#ffffff',
        cacheBust: true,
        filter: (node) => {
          if (node instanceof HTMLElement && node.dataset.exportIgnore === 'true') {
            return false;
          }
          return true;
        },
      });

      const link = document.createElement('a');
      link.download = `${filename}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setExported(true);
      window.setTimeout(() => setExported(false), 2000);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to export PNG image.',
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <section
      ref={cardRef}
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm"
    >
      <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-semibold text-slate-900">
              {title}
            </h3>
            {badge ? (
              <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
                {badge}
              </span>
            ) : null}
          </div>
          {subtitle ? (
            <p className="text-xs sm:text-sm text-slate-600">{subtitle}</p>
          ) : null}
        </div>

        <div
          className="flex flex-wrap items-center gap-2 shrink-0"
          data-export-ignore="true"
        >
          {headerRight}
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-teal-600 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" />
            ) : exported ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Download className="h-3.5 w-3.5 text-teal-700" />
            )}
            <span>
              {exporting
                ? 'Menyiapkan gambar...'
                : exported
                  ? 'Gambar PNG tersimpan'
                  : 'Unduh gambar PNG'}
            </span>
          </button>
        </div>
      </div>

      {exportError ? (
        <div
          data-export-ignore="true"
          className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          Gambar gagal disimpan: {exportError}
        </div>
      ) : null}

      <div>{children}</div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        <span>
          Indikator kesehatan dan ekonomi merupakan data sintetis untuk wilayah terpilih
        </span>
        <span className="font-medium text-slate-600">
          SOROT • Expo PDK3MI Regional IV 2026
        </span>
      </div>
    </section>
  );
}
