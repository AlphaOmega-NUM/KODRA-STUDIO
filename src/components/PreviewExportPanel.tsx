import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Grid,
  Loader2,
  Lock,
  Square,
} from 'lucide-react';
import { exportBatchZip, exportSingleQr } from '../lib/exportEngine';
import { FREE_EXPORT_FORMATS, PRO_EXPORT_FORMATS } from '../lib/presets';
import { ExportFormat, PlanTier, QrItem, QrStyleConfig } from '../lib/types';
import { QrCanvasPreview } from './QrCanvasPreview';

interface PreviewExportPanelProps {
  items: QrItem[];
  activeIndex: number;
  style: QrStyleConfig;
  tier: PlanTier;
  selectedFormat: ExportFormat;
  isAuthenticated: boolean;
  autoExportRequest: { id: number; type: 'single' | 'batch' } | null;
  onAutoExportHandled: () => void;
  onSelectIndex: (index: number) => void;
  onFormatChange: (format: ExportFormat) => void;
  onLockedFormatClick: (label: string) => void;
  onRequireAuth: (type: 'single' | 'batch') => void;
}

type ExportStatus = 'idle' | 'working' | 'done' | 'error';

export function PreviewExportPanel({
  items,
  activeIndex,
  style,
  tier,
  selectedFormat,
  isAuthenticated,
  autoExportRequest,
  onAutoExportHandled,
  onSelectIndex,
  onFormatChange,
  onLockedFormatClick,
  onRequireAuth,
}: PreviewExportPanelProps) {
  const [gridView, setGridView] = useState(false);
  const [singleStatus, setSingleStatus] = useState<ExportStatus>('idle');
  const [batchStatus, setBatchStatus] = useState<ExportStatus>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const singleTimerRef = useRef<number | null>(null);
  const batchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (singleTimerRef.current !== null) window.clearTimeout(singleTimerRef.current);
      if (batchTimerRef.current !== null) window.clearTimeout(batchTimerRef.current);
    };
  }, []);

  const safeIndex = Math.min(Math.max(activeIndex, 0), items.length - 1);
  const currentItem = items[safeIndex];
  const allFormats = [...FREE_EXPORT_FORMATS, ...PRO_EXPORT_FORMATS];
  const activeFormatSpec =
    allFormats.find((f) => f.id === selectedFormat) || FREE_EXPORT_FORMATS[0];

  const handleFormatSelect = (specId: ExportFormat, proOnly: boolean, label: string) => {
    if (proOnly && tier === 'free') {
      onLockedFormatClick(label);
      return;
    }
    onFormatChange(specId);
  };

  const runSingleDownload = useCallback(async () => {
    if (!currentItem || singleStatus === 'working') return;
    setSingleStatus('working');
    setStatusMessage(`Generating ${activeFormatSpec.label}...`);
    try {
      const effectiveFormat =
        activeFormatSpec.proOnly && tier === 'free' ? 'png' : selectedFormat;
      const result = await exportSingleQr(
        currentItem,
        safeIndex,
        effectiveFormat,
        style,
        tier
      );
      setSingleStatus('done');
      setStatusMessage(
        result.usedFallbackFormat
          ? `This browser saved as .${result.usedFallbackFormat} (AVIF fallback).`
          : 'Download Complete'
      );
      if (singleTimerRef.current !== null) window.clearTimeout(singleTimerRef.current);
      singleTimerRef.current = window.setTimeout(() => {
        setSingleStatus('idle');
        setStatusMessage(null);
        singleTimerRef.current = null;
      }, 2200);
    } catch {
      setSingleStatus('error');
      setStatusMessage('Failed to generate export file. Please try again.');
      if (singleTimerRef.current !== null) window.clearTimeout(singleTimerRef.current);
      singleTimerRef.current = window.setTimeout(() => {
        setSingleStatus('idle');
        singleTimerRef.current = null;
      }, 2400);
    }
  }, [activeFormatSpec.label, activeFormatSpec.proOnly, currentItem, safeIndex, selectedFormat, singleStatus, style, tier]);

  const runBatchDownload = useCallback(async () => {
    if (items.length <= 1 || batchStatus === 'working') return;
    setBatchStatus('working');
    setStatusMessage(`Packaging ${items.length} ${activeFormatSpec.label} files into ZIP...`);
    try {
      const effectiveFormat =
        activeFormatSpec.proOnly && tier === 'free' ? 'png' : selectedFormat;
      const result = await exportBatchZip(items, effectiveFormat, style, tier);
      setBatchStatus('done');
      setStatusMessage(
        result.usedFallbackFormat
          ? `ZIP archive (${result.count} .${result.usedFallbackFormat} files) downloaded.`
          : `ZIP archive (${result.count} files) downloaded.`
      );
      if (batchTimerRef.current !== null) window.clearTimeout(batchTimerRef.current);
      batchTimerRef.current = window.setTimeout(() => {
        setBatchStatus('idle');
        setStatusMessage(null);
        batchTimerRef.current = null;
      }, 2400);
    } catch {
      setBatchStatus('error');
      setStatusMessage('Failed to generate ZIP archive. Please try again.');
      if (batchTimerRef.current !== null) window.clearTimeout(batchTimerRef.current);
      batchTimerRef.current = window.setTimeout(() => {
        setBatchStatus('idle');
        batchTimerRef.current = null;
      }, 2400);
    }
  }, [activeFormatSpec.label, activeFormatSpec.proOnly, batchStatus, items, selectedFormat, style, tier]);

  const handleSingleDownload = () => {
    if (!currentItem || singleStatus === 'working') return;
    if (!isAuthenticated) {
      onRequireAuth('single');
      return;
    }
    void runSingleDownload();
  };

  const handleBatchDownload = () => {
    if (items.length <= 1 || batchStatus === 'working') return;
    if (!isAuthenticated) {
      onRequireAuth('batch');
      return;
    }
    void runBatchDownload();
  };

  const lastHandledExportId = useRef<number | null>(null);
  useEffect(() => {
    if (!autoExportRequest || !isAuthenticated) return;
    if (lastHandledExportId.current === autoExportRequest.id) return;
    lastHandledExportId.current = autoExportRequest.id;
    onAutoExportHandled();
    if (autoExportRequest.type === 'batch') {
      void runBatchDownload();
    } else {
      void runSingleDownload();
    }
  }, [autoExportRequest, isAuthenticated, onAutoExportHandled, runBatchDownload, runSingleDownload]);

  const showPrev = () => onSelectIndex(safeIndex > 0 ? safeIndex - 1 : items.length - 1);
  const showNext = () => onSelectIndex(safeIndex < items.length - 1 ? safeIndex + 1 : 0);

  return (
    <aside
      aria-label="QR code preview and export"
      className="kodra-glass rounded-[16px] p-5 sm:p-6 lg:sticky lg:top-[92px]"
    >
      {/* Top Preview Bar */}
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#111214]/8">
        <div className="kodra-mono text-[11.5px] font-medium text-[#111214] tracking-[0.04em]">
          QR {String(safeIndex + 1).padStart(2, '0')} of{' '}
          {String(items.length).padStart(2, '0')}
        </div>

        <div className="flex items-center gap-1.5">
          {items.length > 1 && !gridView && (
            <>
              <button
                type="button"
                onClick={showPrev}
                aria-label="Previous QR code"
                className="w-8 h-8 rounded-[7px] bg-white/85 border border-[#E2E2DC] flex items-center justify-center text-[#111214] hover:bg-white cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={showNext}
                aria-label="Next QR code"
                className="w-8 h-8 rounded-[7px] bg-white/85 border border-[#E2E2DC] flex items-center justify-center text-[#111214] hover:bg-white cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
              </button>
            </>
          )}

          {items.length > 1 && (
            <button
              type="button"
              onClick={() => setGridView((prev) => !prev)}
              aria-pressed={gridView}
              className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[7px] border text-[12px] font-medium transition-colors cursor-pointer ${
                gridView
                  ? 'bg-[#111214] border-[#111214] text-white'
                  : 'bg-white/85 border-[#E2E2DC] text-[#111214] hover:bg-white'
              }`}
            >
              {gridView ? (
                <>
                  <Square className="w-3.5 h-3.5" strokeWidth={1.6} />
                  Single
                </>
              ) : (
                <>
                  <Grid className="w-3.5 h-3.5" strokeWidth={1.6} />
                  Grid View
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Live Preview Stage */}
      <div className="mt-3.5 kodra-stage-grid rounded-[12px] border border-[#E2E2DC] p-4 sm:p-5 min-h-[256px] flex flex-col items-center justify-center">
        {gridView && items.length > 1 ? (
          <div className="w-full max-h-[296px] overflow-y-auto kodra-scroll pr-1 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectIndex(idx);
                  setGridView(false);
                }}
                aria-label={`Select QR ${String(idx + 1).padStart(2, '0')} ${item.label || item.url}`}
                className={`rounded-[10px] p-2 border bg-white/90 flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  idx === safeIndex
                    ? 'border-[#0D5C46] shadow-[0_0_0_1px_rgba(13,92,70,0.2)]'
                    : 'border-[#E2E2DC] hover:border-[#C8C8C0]'
                }`}
              >
                <QrCanvasPreview
                  url={item.url}
                  style={style}
                  tier={tier}
                  size={84}
                  compact
                />
                <span className="kodra-mono text-[10px] text-[#575B63] truncate w-full text-center">
                  {String(idx + 1).padStart(2, '0')} · {item.label || 'qr'}
                </span>
              </button>
            ))}
          </div>
        ) : currentItem ? (
          <div className="flex flex-col items-center gap-2.5 w-full">
            <QrCanvasPreview
              url={currentItem.url}
              style={style}
              tier={tier}
              size={208}
            />
            <div className="text-center max-w-full px-2">
              <p className="kodra-mono text-[11.5px] text-[#575B63] truncate max-w-[300px] mx-auto">
                {currentItem.url}
              </p>
              <p className="mt-0.5 kodra-mono text-[10.5px] tracking-[0.04em] text-[#6C7078]">
                {tier === 'pro' && style.logoDataUrl && style.autoErrorCorrectionH
                  ? 'CORRECTION LEVEL H (30%) · SCAN READY'
                  : 'CORRECTION LEVEL M (15%) · SHARP MATRIX'}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Export Dock */}
      <div className="mt-5 space-y-4">
        {/* Free Formats */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12px] font-medium text-[#111214]">
              Standard Formats (Free)
            </span>
            <span className="kodra-mono text-[10.5px] text-[#6C7078]">
              {activeFormatSpec.resolutionNote}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {FREE_EXPORT_FORMATS.map((fmt) => {
              const active = selectedFormat === fmt.id;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => handleFormatSelect(fmt.id, false, fmt.label)}
                  aria-pressed={active}
                  className={`min-h-[42px] rounded-[8px] border kodra-mono text-[12px] font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-[#111214] border-[#111214] text-white'
                      : 'bg-white/90 border-[#E2E2DC] text-[#111214] hover:border-[#C8C8C0]'
                  }`}
                >
                  {fmt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pro Vector & Print Formats */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12px] font-medium text-[#111214]">
              Vector &amp; Print Formats
            </span>
            <span className="kodra-pill-pro">STUDIO PRO</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PRO_EXPORT_FORMATS.map((fmt) => {
              const locked = tier === 'free';
              const active = selectedFormat === fmt.id && !locked;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => handleFormatSelect(fmt.id, true, fmt.label)}
                  aria-pressed={active}
                  className={`min-h-[42px] rounded-[8px] border kodra-mono text-[11.5px] font-medium inline-flex items-center justify-center gap-1 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#9C753B] border-[#9C753B] text-white'
                      : locked
                        ? 'bg-[#F7F1E6]/65 border-[#DFCEAF] text-[#7E5D2B] hover:bg-[#F7F1E6]'
                        : 'bg-white/90 border-[#E2E2DC] text-[#111214] hover:border-[#9C753B]'
                  }`}
                >
                  {locked && <Lock className="w-3 h-3 shrink-0" strokeWidth={1.6} />}
                  <span>{fmt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Download Actions */}
        <div className="pt-2 space-y-2.5">
          <button
            type="button"
            onClick={handleSingleDownload}
            disabled={singleStatus === 'working' || !currentItem}
            className={`kodra-btn w-full ${
              singleStatus === 'done'
                ? '!bg-[#0D5C46] !border-[#0D5C46] !text-white'
                : 'kodra-btn-primary'
            }`}
          >
            {singleStatus === 'working' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                Generating {activeFormatSpec.label}...
              </>
            ) : singleStatus === 'done' ? (
              <>
                <Check className="w-4 h-4" strokeWidth={2} />
                Download Complete
              </>
            ) : (
              <>
                {isAuthenticated ? (
                  <Download className="w-4 h-4" strokeWidth={1.75} />
                ) : (
                  <Lock className="w-4 h-4" strokeWidth={1.75} />
                )}
                Download This QR ({activeFormatSpec.label})
              </>
            )}
          </button>

          {items.length > 1 && (
            <button
              type="button"
              onClick={handleBatchDownload}
              disabled={batchStatus === 'working'}
              className={`kodra-btn w-full ${
                batchStatus === 'done'
                  ? '!bg-[#E6F2EE] !border-[#0D5C46] !text-[#0D5C46]'
                  : 'kodra-btn-secondary'
              }`}
            >
              {batchStatus === 'working' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                  Packaging {items.length} Files...
                </>
              ) : batchStatus === 'done' ? (
                <>
                  <Check className="w-4 h-4" strokeWidth={2} />
                  ZIP Downloaded
                </>
              ) : (
                <>
                  {isAuthenticated ? (
                    <Archive className="w-4 h-4" strokeWidth={1.6} />
                  ) : (
                    <Lock className="w-4 h-4" strokeWidth={1.6} />
                  )}
                  {tier === 'pro'
                    ? `Download Bulk ZIP (${items.length} Files)`
                    : `Download All (${items.length} Files)`}
                </>
              )}
            </button>
          )}

          {!isAuthenticated && (
            <p className="text-center text-[12px] text-[#575B63]">
              Sign in required to export QR files.
            </p>
          )}
        </div>

        {statusMessage && (
          <p
            className={`text-center text-[12px] font-medium ${
              singleStatus === 'error' || batchStatus === 'error'
                ? 'text-[#B83A2D]'
                : 'text-[#0D5C46]'
            }`}
            role="status"
          >
            {statusMessage}
          </p>
        )}
      </div>
    </aside>
  );
}
