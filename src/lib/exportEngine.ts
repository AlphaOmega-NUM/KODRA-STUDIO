import QRCodeStyling, { Options as QrStylingOptions } from 'qr-code-styling';
import { PRO_LABEL_FONTS } from './presets';
import { buildExportFilename, normalizeUrl } from './queue';
import { ExportFormat, PlanTier, QrItem, QrStyleConfig } from './types';

function resolveEffectiveStyle(style: QrStyleConfig, tier: PlanTier): QrStyleConfig {
  if (tier === 'pro') {
    return style;
  }
  // Free mode strictly enforces standard Obsidian on Ceramic white without Pro customizations
  return {
    ...style,
    fgColor: '#111214',
    bgColor: '#FFFFFF',
    transparentBg: false,
    useCustomCornerColor: false,
    cornerColor: '#111214',
    logoDataUrl: null,
    logoName: null,
    frameText: '',
  };
}

export function buildQrStylingOptions(
  url: string,
  style: QrStyleConfig,
  tier: PlanTier,
  size: number,
  renderType: 'canvas' | 'svg' = 'svg'
): QrStylingOptions {
  const effective = resolveEffectiveStyle(style, tier);
  const safeData = normalizeUrl(url) || url.trim() || 'https://kodra.io';
  const cornerColor = effective.useCustomCornerColor
    ? effective.cornerColor
    : effective.fgColor;

  const hasLogo = Boolean(effective.logoDataUrl);
  const errorCorrectionLevel =
    hasLogo && effective.autoErrorCorrectionH ? 'H' : 'M';

  const qrSizeMargin = Math.max(8, Math.round(size * 0.04));

  return {
    width: size,
    height: size,
    type: renderType,
    data: safeData,
    margin: qrSizeMargin,
    image: effective.logoDataUrl || undefined,
    qrOptions: {
      errorCorrectionLevel,
    },
    imageOptions: {
      crossOrigin: 'anonymous',
      margin: Math.max(4, Math.round(size * 0.015)),
      imageSize: Math.min(0.32, Math.max(0.15, effective.logoSizePercent / 100)),
      hideBackgroundDots: true,
    },
    dotsOptions: {
      type: effective.dotStyle,
      color: effective.fgColor,
    },
    backgroundOptions: {
      color: effective.transparentBg ? 'rgba(0,0,0,0)' : effective.bgColor,
    },
    cornersSquareOptions: {
      type: effective.cornerSquareStyle,
      color: cornerColor,
    },
    cornersDotOptions: {
      type: effective.cornerDotStyle,
      color: cornerColor,
    },
  };
}

function getFontMeta(fontId: string) {
  return PRO_LABEL_FONTS.find((f) => f.id === fontId) || PRO_LABEL_FONTS[0];
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function waitForFonts(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font loading timeout
    }
  }
}

async function renderQrToCanvas(
  url: string,
  style: QrStyleConfig,
  tier: PlanTier,
  pixelSize: number,
  forceSolidBg: boolean
): Promise<HTMLCanvasElement> {
  await waitForFonts();
  const effective = resolveEffectiveStyle(style, tier);
  const qr = new QRCodeStyling(
    buildQrStylingOptions(
      url,
      {
        ...effective,
        transparentBg: forceSolidBg ? false : effective.transparentBg,
        bgColor:
          forceSolidBg && effective.transparentBg ? '#FFFFFF' : effective.bgColor,
      },
      tier,
      pixelSize,
      'canvas'
    )
  );

  const rawBlob = (await qr.getRawData('png')) as Blob | null;
  if (!rawBlob) {
    throw new Error('Failed to generate QR canvas data.');
  }

  const qrImg = await loadImageFromBlob(rawBlob);
  const frameText = effective.frameText.trim();
  const hasLabel = Boolean(frameText);
  const labelBandHeight = hasLabel ? Math.round(pixelSize * 0.145) : 0;
  const totalHeight = pixelSize + labelBandHeight;

  const canvas = document.createElement('canvas');
  canvas.width = pixelSize;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context is not supported.');
  }

  if (forceSolidBg || !effective.transparentBg) {
    ctx.fillStyle = effective.transparentBg ? '#FFFFFF' : effective.bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const qrY = hasLabel && effective.labelPosition === 'top' ? labelBandHeight : 0;
  ctx.drawImage(qrImg, 0, qrY, pixelSize, pixelSize);

  if (hasLabel) {
    const fontMeta = getFontMeta(effective.labelFontId);
    const fontSizePx = Math.round((effective.labelFontSize / 320) * pixelSize);
    const fontStyle = fontMeta.style === 'italic' ? 'italic ' : '';
    ctx.font = `${fontStyle}${fontMeta.weight} ${fontSizePx}px ${fontMeta.family}`;
    ctx.fillStyle = effective.labelColor || effective.fgColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const textY =
      effective.labelPosition === 'top'
        ? Math.round(labelBandHeight * 0.54)
        : pixelSize + Math.round(labelBandHeight * 0.44);

    // Divider hairline inside frame for architectural polish
    ctx.strokeStyle = 'rgba(17, 18, 20, 0.08)';
    ctx.lineWidth = Math.max(1, Math.round(pixelSize * 0.002));
    const lineY =
      effective.labelPosition === 'top' ? labelBandHeight : pixelSize;
    const padX = Math.round(pixelSize * 0.08);
    ctx.beginPath();
    ctx.moveTo(padX, lineY);
    ctx.lineTo(pixelSize - padX, lineY);
    ctx.stroke();

    ctx.fillText(frameText, pixelSize / 2, textY, pixelSize - padX * 2);
  }

  return canvas;
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load temporary QR image.'));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function renderQrToSvgString(
  url: string,
  style: QrStyleConfig,
  tier: PlanTier,
  size = 1000
): Promise<string> {
  const effective = resolveEffectiveStyle(style, tier);
  const qr = new QRCodeStyling(
    buildQrStylingOptions(url, effective, tier, size, 'svg')
  );
  const rawBlob = (await qr.getRawData('svg')) as Blob | null;
  if (!rawBlob) {
    throw new Error('Failed to generate SVG vector file.');
  }
  const baseSvg = await rawBlob.text();
  const frameText = effective.frameText.trim();

  if (!frameText) {
    return baseSvg;
  }

  const fontMeta = getFontMeta(effective.labelFontId);
  const labelBandHeight = Math.round(size * 0.145);
  const totalHeight = size + labelBandHeight;
  const fontSizePx = Math.round((effective.labelFontSize / 320) * size);
  const qrY = effective.labelPosition === 'top' ? labelBandHeight : 0;
  const textY =
    effective.labelPosition === 'top'
      ? Math.round(labelBandHeight * 0.56)
      : size + Math.round(labelBandHeight * 0.5);
  const lineY = effective.labelPosition === 'top' ? labelBandHeight : size;
  const padX = Math.round(size * 0.08);
  const bgFill = effective.transparentBg ? 'none' : effective.bgColor;

  // Extract inner content of original SVG
  const innerMatch = baseSvg.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
  const innerContent = innerMatch ? innerMatch[1] : baseSvg;
  const fontStyleAttr = fontMeta.style === 'italic' ? ' font-style="italic"' : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${size} ${totalHeight}" width="${size}" height="${totalHeight}">
  ${bgFill !== 'none' ? `<rect width="${size}" height="${totalHeight}" fill="${escapeXml(bgFill)}" />` : ''}
  <g transform="translate(0, ${qrY})">
    ${innerContent}
  </g>
  <line x1="${padX}" y1="${lineY}" x2="${size - padX}" y2="${lineY}" stroke="#111214" stroke-opacity="0.08" stroke-width="${Math.max(1, Math.round(size * 0.002))}" />
  <text x="${size / 2}" y="${textY}" text-anchor="middle" dominant-baseline="middle" fill="${escapeXml(effective.labelColor || effective.fgColor)}" font-family="${escapeXml(fontMeta.family)}" font-size="${fontSizePx}" font-weight="${fontMeta.weight}"${fontStyleAttr}>${escapeXml(frameText)}</text>
</svg>`;
}

function buildEpsFromCanvas(canvas: HTMLCanvasElement, title: string): Blob {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to read EPS pixel data.');
  }

  const imageData = ctx.getImageData(0, 0, width, height).data;
  // Convert to compact RGB hex stream for universally readable Level 2 EPS
  let hex = '';
  for (let i = 0; i < imageData.length; i += 4) {
    const r = imageData[i].toString(16).padStart(2, '0');
    const g = imageData[i + 1].toString(16).padStart(2, '0');
    const b = imageData[i + 2].toString(16).padStart(2, '0');
    hex += `${r}${g}${b}`;
    if ((i / 4 + 1) % 16 === 0) {
      hex += '\n';
    }
  }

  const safeTitle = title.replace(/[\r\n]+/g, ' ').slice(0, 120);
  const eps = `%!PS-Adobe-3.0 EPSF-3.0
%%BoundingBox: 0 0 ${width} ${height}
%%Title: ${safeTitle}
%%Creator: KODRA Studio
%%LanguageLevel: 2
%%Pages: 1
%%EndComments
gsave
0 0 translate
${width} ${height} scale
${width} ${height} 8 [${width} 0 0 -${height} 0 ${height}]
{currentfile ${width * 3} string readhexstring pop} false 3 colorimage
${hex}
grestore
%%EOF
`;
  return new Blob([eps], { type: 'application/postscript' });
}

export interface GeneratedFile {
  blob: Blob;
  filename: string;
  usedFallbackFormat?: string;
}

export async function generateExportFile(
  item: QrItem,
  index: number,
  format: ExportFormat,
  style: QrStyleConfig,
  tier: PlanTier
): Promise<GeneratedFile> {
  if (format === 'svg') {
    const svgText = await renderQrToSvgString(item.url, style, tier, 1000);
    return {
      blob: new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }),
      filename: buildExportFilename(index, item, 'svg'),
    };
  }

  if (format === 'png' || format === 'png4k') {
    const size = format === 'png4k' ? 4000 : 1000;
    const canvas = await renderQrToCanvas(item.url, style, tier, size, false);
    const blob = await canvasToBlob(canvas, 'image/png');
    if (!blob) throw new Error('Failed to export PNG.');
    return {
      blob,
      filename: buildExportFilename(
        index,
        item,
        format === 'png4k' ? '4k.png' : 'png'
      ),
    };
  }

  if (format === 'jpg') {
    const canvas = await renderQrToCanvas(item.url, style, tier, 1000, true);
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.94);
    if (!blob) throw new Error('Failed to export JPG.');
    return {
      blob,
      filename: buildExportFilename(index, item, 'jpg'),
    };
  }

  if (format === 'avif') {
    const canvas = await renderQrToCanvas(item.url, style, tier, 1000, false);
    const avifBlob = await canvasToBlob(canvas, 'image/avif', 0.9);
    // Some browsers return PNG blob silently when AVIF encoding is unsupported
    if (avifBlob && avifBlob.type === 'image/avif') {
      return {
        blob: avifBlob,
        filename: buildExportFilename(index, item, 'avif'),
      };
    }
    const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.92);
    if (webpBlob && webpBlob.type === 'image/webp') {
      return {
        blob: webpBlob,
        filename: buildExportFilename(index, item, 'webp'),
        usedFallbackFormat: 'WEBP',
      };
    }
    const pngBlob = await canvasToBlob(canvas, 'image/png');
    if (!pngBlob) throw new Error('Failed to export AVIF.');
    return {
      blob: pngBlob,
      filename: buildExportFilename(index, item, 'png'),
      usedFallbackFormat: 'PNG',
    };
  }

  if (format === 'pdf') {
    const canvas = await renderQrToCanvas(item.url, style, tier, 1600, true);
    const dataUrl = canvas.toDataURL('image/png');
    const ratio = canvas.height / canvas.width;
    const pdfWidth = 140; // mm
    const pdfHeight = pdfWidth * ratio;
    const margin = 18;
    const pageW = pdfWidth + margin * 2;
    const pageH = pdfHeight + margin * 2 + 10;

    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({
      orientation: pageH >= pageW ? 'portrait' : 'landscape',
      unit: 'mm',
      format: [pageW, pageH],
    });

    doc.addImage(dataUrl, 'PNG', margin, margin, pdfWidth, pdfHeight);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(108, 112, 120);
    doc.text(
      `KODRA Studio  ·  ${item.url}`,
      pageW / 2,
      pageH - 10,
      { align: 'center', maxWidth: pdfWidth }
    );

    return {
      blob: doc.output('blob'),
      filename: buildExportFilename(index, item, 'pdf'),
    };
  }

  // EPS format (compact 600px print-ready rasterized EPS wrapper)
  const canvas = await renderQrToCanvas(item.url, style, tier, 600, true);
  const filename = buildExportFilename(index, item, 'eps');
  return {
    blob: buildEpsFromCanvas(canvas, filename),
    filename,
  };
}

export async function exportSingleQr(
  item: QrItem,
  index: number,
  format: ExportFormat,
  style: QrStyleConfig,
  tier: PlanTier
): Promise<{ usedFallbackFormat?: string }> {
  const result = await generateExportFile(item, index, format, style, tier);
  triggerBrowserDownload(result.blob, result.filename);
  return { usedFallbackFormat: result.usedFallbackFormat };
}

export async function exportBatchZip(
  items: QrItem[],
  format: ExportFormat,
  style: QrStyleConfig,
  tier: PlanTier
): Promise<{ count: number; usedFallbackFormat?: string }> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  let usedFallbackFormat: string | undefined;

  for (let i = 0; i < items.length; i += 1) {
    const result = await generateExportFile(items[i], i, format, style, tier);
    zip.file(result.filename, result.blob);
    if (result.usedFallbackFormat) {
      usedFallbackFormat = result.usedFallbackFormat;
    }
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const extTag = format === 'png4k' ? 'PNG-4K' : format.toUpperCase();
  triggerBrowserDownload(
    zipBlob,
    `kodra-batch-${String(items.length).padStart(2, '0')}-${extTag}.zip`
  );

  return { count: items.length, usedFallbackFormat };
}
