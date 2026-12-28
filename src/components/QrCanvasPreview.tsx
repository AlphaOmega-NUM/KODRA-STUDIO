import { useEffect, useMemo, useRef } from 'react';
import QRCodeStyling from 'qr-code-styling';
import { buildQrStylingOptions } from '../lib/exportEngine';
import { PRO_LABEL_FONTS } from '../lib/presets';
import { PlanTier, QrStyleConfig } from '../lib/types';

interface QrCanvasPreviewProps {
  url: string;
  style: QrStyleConfig;
  tier: PlanTier;
  size?: number;
  compact?: boolean;
}

export function QrCanvasPreview({
  url,
  style,
  tier,
  size = 260,
  compact = false,
}: QrCanvasPreviewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const qrRef = useRef<QRCodeStyling | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const effectiveFrameText = tier === 'pro' ? style.frameText.trim() : '';
  const effectiveTransparent = tier === 'pro' && style.transparentBg;
  const effectiveBgColor = tier === 'pro' ? style.bgColor : '#FFFFFF';
  const effectiveLabelColor = tier === 'pro' ? style.labelColor : '#111214';

  const fontMeta = useMemo(
    () =>
      PRO_LABEL_FONTS.find((f) => f.id === style.labelFontId) ||
      PRO_LABEL_FONTS[0],
    [style.labelFontId]
  );

  const options = useMemo(
    () => buildQrStylingOptions(url, style, tier, size, 'svg'),
    [url, style, tier, size]
  );

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    if (!qrRef.current) {
      const instance = new QRCodeStyling(options);
      qrRef.current = instance;
      container.innerHTML = '';
      instance.append(container);
    } else {
      qrRef.current.update(options);
    }

    if (!compact && wrapperRef.current?.animate) {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!reduced) {
        wrapperRef.current.animate(
          [
            { transform: 'scale(0.985)', filter: 'blur(2px)' },
            { transform: 'scale(1)', filter: 'blur(0px)' },
          ],
          { duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }
    }
  }, [options, compact]);

  useEffect(() => {
    const container = hostRef.current;
    return () => {
      if (container) {
        container.innerHTML = '';
      }
      qrRef.current = null;
    };
  }, []);

  const scaledFontSize = compact
    ? Math.max(9, Math.round(style.labelFontSize * 0.45))
    : Math.max(12, Math.round((style.labelFontSize / 320) * size));

  const labelBand = effectiveFrameText ? (
    <div
      style={{
        fontFamily: fontMeta.family,
        fontWeight: fontMeta.weight,
        fontStyle: fontMeta.style || 'normal',
        fontSize: `${scaledFontSize}px`,
        color: effectiveLabelColor,
        borderColor: 'rgba(17, 18, 20, 0.08)',
      }}
      className={`w-full text-center truncate ${
        compact ? 'px-2 py-1.5' : 'px-5 py-2.5'
      } ${
        style.labelPosition === 'top' ? 'border-b' : 'border-t'
      }`}
    >
      {effectiveFrameText}
    </div>
  ) : null;

  return (
    <div
      ref={wrapperRef}
      className={`inline-flex flex-col items-center rounded-[12px] overflow-hidden border border-[#E2E2DC]/90 shadow-[0_6px_24px_rgba(17,18,20,0.06)] max-w-full ${
        effectiveTransparent ? 'kodra-checkerboard' : ''
      }`}
      style={{
        backgroundColor: effectiveTransparent ? undefined : effectiveBgColor,
      }}
      data-testid={compact ? 'qr-grid-card' : 'qr-live-preview'}
    >
      {style.labelPosition === 'top' && labelBand}
      <div
        ref={hostRef}
        className="flex items-center justify-center leading-none [&_svg]:block [&_svg]:w-full [&_svg]:h-full"
        style={{ width: size, height: size }}
      />
      {style.labelPosition === 'bottom' && labelBand}
    </div>
  );
}
