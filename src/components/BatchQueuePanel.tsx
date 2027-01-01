import { useMemo, useState } from 'react';
import {
  ClipboardPaste,
  List,
  Lock,
  Plus,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import {
  FREE_LIMIT_MESSAGE,
  SAMPLE_BULK_URLS,
} from '../lib/presets';
import {
  createQrItem,
  formatCounter,
  getPlanLimit,
  isValidUrlInput,
  normalizeUrl,
  parseBulkUrls,
} from '../lib/queue';
import { shouldGateQueueExpansion } from '../lib/authValidation';
import { PlanTier, QrItem } from '../lib/types';

interface BatchQueuePanelProps {
  items: QrItem[];
  activeIndex: number;
  tier: PlanTier;
  isAuthenticated: boolean;
  onSelectIndex: (index: number) => void;
  onUpdateItem: (id: string, patch: Partial<QrItem>) => void;
  onAddItem: () => void;
  onRemoveItem: (id: string) => void;
  onReplaceQueue: (newItems: QrItem[]) => void;
  onTriggerLimitUpgrade: () => void;
  onRequireAuth: () => void;
  onCommitItem?: (item: QrItem) => void;
}

export function BatchQueuePanel({
  items,
  activeIndex,
  tier,
  isAuthenticated,
  onSelectIndex,
  onUpdateItem,
  onAddItem,
  onRemoveItem,
  onReplaceQueue,
  onTriggerLimitUpgrade,
  onRequireAuth,
  onCommitItem,
}: BatchQueuePanelProps) {
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [lockedPreview, setLockedPreview] = useState<string[]>([]);
  const [bulkNotice, setBulkNotice] = useState<string | null>(null);

  const limit = getPlanLimit(tier);
  const atLimit = items.length >= limit;

  const parsedBulk = useMemo(
    () => parseBulkUrls(bulkText, tier),
    [bulkText, tier]
  );

  const handleOpenBulk = () => {
    if (!bulkMode) {
      setBulkText(items.map((item) => item.url).join('\n'));
      setLockedPreview([]);
      setBulkNotice(null);
    }
    setBulkMode((prev) => !prev);
  };

  const handleApplyBulk = () => {
    const result = parseBulkUrls(bulkText, tier);
    if (result.accepted.length === 0) {
      setBulkNotice(
        'No valid URLs found. Ensure each line contains a valid domain such as https://kodra.io.'
      );
      return;
    }

    if (shouldGateQueueExpansion(isAuthenticated, items.length, result.accepted.length)) {
      onRequireAuth();
      return;
    }

    const newItems = result.accepted.map((url, idx) => createQrItem(url, idx));
    onReplaceQueue(newItems);
    setLockedPreview(result.locked);

    const skippedNote =
      result.invalidLines > 0
        ? ` (${result.invalidLines} invalid ${result.invalidLines === 1 ? 'line' : 'lines'} skipped)`
        : '';

    if (result.locked.length > 0) {
      setBulkNotice(
        tier === 'free'
          ? `${result.accepted.length} links processed${skippedNote}. ${result.locked.length} remaining links locked (Free limit: 3).`
          : `${result.accepted.length} links processed${skippedNote}. ${result.locked.length} links exceeded the maximum capacity of 36.`
      );
    } else {
      setBulkNotice(
        `${result.accepted.length} QR codes are ready to preview and export${skippedNote}.`
      );
      setBulkMode(false);
    }
  };

  const handleFillSample = () => {
    setBulkText(SAMPLE_BULK_URLS);
    setLockedPreview([]);
    setBulkNotice(null);
  };

  const handleQuickAdd = () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (atLimit) {
      onTriggerLimitUpgrade();
      return;
    }
    onAddItem();
  };

  return (
    <section
      aria-labelledby="queue-heading"
      className="kodra-card p-5 sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-[#E2E2DC]">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2
              id="queue-heading"
              className="text-[1.125rem] font-semibold tracking-[-0.015em] text-[#111214]"
            >
              Link Queue
            </h2>
            <span
              className={`kodra-mono text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                atLimit && tier === 'free'
                  ? 'bg-[#FBECEB] border-[#EBC3BF] text-[#B83A2D]'
                  : tier === 'pro'
                    ? 'bg-[#F7F1E6] border-[#DFCEAF] text-[#7E5D2B]'
                    : 'bg-[#E6F2EE] border-[#B7D9CE] text-[#0D5C46]'
              }`}
              data-testid="queue-counter"
            >
              {formatCounter(items.length, limit)} LINKS
            </span>
          </div>
          <p className="mt-1 text-[13.5px] text-[#575B63]">
            Enter your destination URLs. Each link generates an individual QR code.
          </p>
        </div>

        <span className="kodra-mono text-[11px] tracking-[0.04em] text-[#6C7078] shrink-0">
          {tier === 'pro' ? 'STUDIO PRO' : 'FREE PLAN'}
        </span>
      </div>

      {/* Mode Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleQuickAdd}
          className={`kodra-btn !min-h-[40px] !px-3.5 !text-[13px] ${
            atLimit && tier === 'free' && isAuthenticated
              ? 'kodra-btn-secondary !text-[#7E5D2B] !border-[#DFCEAF] !bg-[#F7F1E6]'
              : 'kodra-btn-primary'
          }`}
        >
          {isAuthenticated ? (
            <Plus className="w-4 h-4" strokeWidth={1.75} />
          ) : (
            <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
          )}
          Add Link
        </button>

        <button
          type="button"
          onClick={handleOpenBulk}
          aria-pressed={bulkMode}
          className="kodra-btn kodra-btn-secondary !min-h-[40px] !px-3.5 !text-[13px]"
        >
          {bulkMode ? (
            <>
              <List className="w-4 h-4" strokeWidth={1.5} />
              List View
            </>
          ) : (
            <>
              <ClipboardPaste className="w-4 h-4" strokeWidth={1.5} />
              Bulk Paste (1 line = 1 link)
            </>
          )}
        </button>
        {!isAuthenticated && (
          <span className="text-[12px] text-[#575B63] pl-1">
            Sign in required to add more links.
          </span>
        )}
      </div>

      {/* Bulk Paste Textarea View */}
      {bulkMode ? (
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="bulk-url-input"
              className="text-[13px] font-medium text-[#111214]"
            >
              Bulk URL List
            </label>
            <button
              type="button"
              onClick={handleFillSample}
              className="text-[12px] font-medium text-[#0D5C46] hover:underline cursor-pointer"
            >
              Load 6 sample URLs
            </button>
          </div>

          <textarea
            id="bulk-url-input"
            rows={6}
            value={bulkText}
            onChange={(e) => {
              setBulkText(e.target.value);
              setLockedPreview([]);
              setBulkNotice(null);
            }}
            placeholder={'https://kodra.io/catalog-2026\nhttps://kodra.io/company-profile\nhttps://kodra.io/contact-us'}
            className="w-full rounded-[10px] bg-[#EEEEE9] border border-[#E2E2DC] px-3.5 py-3 kodra-mono text-[12.5px] leading-[1.6] text-[#111214] placeholder:text-[#6C7078] focus:bg-white focus:border-[#0D5C46] transition-colors kodra-scroll"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="kodra-mono text-[11.5px] text-[#575B63]">
              {parsedBulk.totalValid} valid
              {parsedBulk.locked.length > 0 && (
                <span className="text-[#B83A2D]">
                  {' '}
                  · {parsedBulk.locked.length} over limit ({limit})
                </span>
              )}
              {parsedBulk.invalidLines > 0 && (
                <span className="text-[#6C7078]">
                  {' '}
                  · {parsedBulk.invalidLines} invalid
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleApplyBulk}
              className="kodra-btn kodra-btn-primary !min-h-[40px] !px-4 !text-[13px]"
            >
              Process Queue
            </button>
          </div>

          {lockedPreview.length > 0 && (
            <div className="rounded-[10px] bg-[#F7F1E6] border border-[#DFCEAF] p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2 text-[12.5px] text-[#6D4F22]">
                  <Lock className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.6} />
                  <div>
                    <p className="font-semibold">
                      Locked (Free Limit: {limit}): {lockedPreview.length} links
                    </p>
                    <ul className="mt-1.5 space-y-1 kodra-mono text-[11.5px] opacity-85">
                      {lockedPreview.slice(0, 4).map((url, idx) => (
                        <li key={`${url}-${idx}`} className="truncate max-w-[320px]">
                          {url}
                        </li>
                      ))}
                      {lockedPreview.length > 4 && (
                        <li>+{lockedPreview.length - 4} more locked links</li>
                      )}
                    </ul>
                  </div>
                </div>
                {tier === 'free' && (
                  <button
                    type="button"
                    onClick={onTriggerLimitUpgrade}
                    className="kodra-btn kodra-btn-pro !min-h-[34px] !px-3 !text-[12px] shrink-0"
                  >
                    Unlock 36 Slots
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Indexed Row List View */
        <div
          className={`mt-4 space-y-2.5 kodra-scroll ${
            items.length > 4 ? 'max-h-[280px] overflow-y-auto pr-1' : ''
          }`}
        >
          {items.map((item, idx) => {
            const isActive = idx === activeIndex;
            const valid = isValidUrlInput(item.url);
            const indexLabel = String(idx + 1).padStart(2, '0');

            return (
              <div
                key={item.id}
                className={`group rounded-[10px] border transition-colors p-2.5 sm:p-3 ${
                  isActive
                    ? 'bg-[#FFFFFF] border-[#0D5C46] shadow-[0_0_0_1px_rgba(13,92,70,0.08)]'
                    : 'bg-[#EEEEE9]/65 border-[#E2E2DC] hover:bg-[#EEEEE9]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  {/* Index selector button */}
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectIndex(idx)}
                      aria-label={`Preview link ${indexLabel}`}
                      aria-pressed={isActive}
                      className={`kodra-mono text-[12px] font-medium w-8 h-8 rounded-[6px] flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0D5C46] text-white'
                          : 'bg-white border border-[#E2E2DC] text-[#575B63] hover:text-[#111214]'
                      }`}
                    >
                      {indexLabel}
                    </button>

                    <div className="flex-1 min-w-0">
                      <label
                        htmlFor={`url-input-${item.id}`}
                        className="sr-only"
                      >
                        Destination URL for link {indexLabel}
                      </label>
                      <input
                        id={`url-input-${item.id}`}
                        type="url"
                        value={item.url}
                        onFocus={() => onSelectIndex(idx)}
                        onChange={(e) =>
                          onUpdateItem(item.id, { url: e.target.value })
                        }
                        onBlur={(e) => {
                          const norm = normalizeUrl(e.target.value);
                          if (norm && norm !== e.target.value) {
                            onUpdateItem(item.id, { url: norm });
                            onCommitItem?.({ ...item, url: norm });
                          } else if (norm) {
                            onCommitItem?.({ ...item, url: norm });
                          }
                        }}
                        placeholder="https://yourbrand.io/destination"
                        className={`w-full h-9 px-2.5 rounded-[7px] bg-white border kodra-mono text-[12.5px] text-[#111214] placeholder:text-[#6C7078] transition-colors ${
                          valid
                            ? 'border-[#E2E2DC] focus:border-[#0D5C46]'
                            : 'border-[#B83A2D] bg-[#FBECEB]/40'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Optional Filename Label + Delete */}
                  <div className="flex items-center gap-2 sm:w-[190px] shrink-0">
                    <label
                      htmlFor={`label-input-${item.id}`}
                      className="sr-only"
                    >
                      Optional filename label for link {indexLabel}
                    </label>
                    <input
                      id={`label-input-${item.id}`}
                      type="text"
                      value={item.label}
                      onFocus={() => onSelectIndex(idx)}
                      onChange={(e) =>
                        onUpdateItem(item.id, { label: e.target.value })
                      }
                      onBlur={(e) =>
                        onCommitItem?.({ ...item, label: e.target.value })
                      }
                      placeholder="File label"
                      className="flex-1 min-w-0 h-9 px-2.5 rounded-[7px] bg-white border border-[#E2E2DC] text-[12.5px] text-[#111214] placeholder:text-[#6C7078] focus:border-[#0D5C46]"
                    />
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      disabled={items.length <= 1}
                      aria-label={`Delete link ${indexLabel} ${item.label || item.url}`}
                      className="w-9 h-9 rounded-[7px] flex items-center justify-center text-[#575B63] hover:text-[#B83A2D] hover:bg-[#FBECEB] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#575B63] transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>

                {!valid && item.url.trim().length > 0 && (
                  <p className="mt-1.5 sm:ml-10 flex items-center gap-1.5 text-[11.5px] text-[#B83A2D]">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                    Please enter a valid URL (for example: https://kodra.io).
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Bulk feedback notice */}
      {bulkNotice && (
        <p className="mt-3 text-[12.5px] font-medium text-[#0D5C46]" role="status">
          {bulkNotice}
        </p>
      )}

      {/* Soft Upgrade Banner when Free plan reaches 3/3 */}
      {tier === 'free' && atLimit && !bulkMode && (
        <div
          className="mt-4 rounded-[12px] kodra-glass border border-[#DFCEAF] bg-[#F7F1E6]/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          role="status"
          data-testid="free-limit-banner"
        >
          <div className="flex items-start gap-2.5 text-[12.5px] text-[#5D431D] leading-snug">
            <Lock className="w-4 h-4 mt-0.5 shrink-0 text-[#9C753B]" strokeWidth={1.6} />
            <span>{FREE_LIMIT_MESSAGE}</span>
          </div>
          <button
            type="button"
            onClick={onTriggerLimitUpgrade}
            className="kodra-btn kodra-btn-pro !min-h-[38px] !px-3.5 !text-[12.5px] shrink-0"
          >
            Unlock 36 Links
          </button>
        </div>
      )}
    </section>
  );
}
