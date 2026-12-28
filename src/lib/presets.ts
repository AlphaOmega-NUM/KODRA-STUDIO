import {
  CornerSquareStyle,
  DotStyle,
  ExportFormat,
  QrItem,
  QrStyleConfig,
} from './types';

export const FREE_LIMIT = 3;
export const PRO_LIMIT = 36;

export const STUDIO_PRO_PRICING = {
  monthlyAmount: '$9',
  annualAmount: '$102.60',
  annualMonthlyEquivalent: '$8.55',
  savingsPercent: 5,
  annualPeriodLabel: '/ year (≈ $8.55/mo)',
  monthlyPeriodLabel: '/ month',
  annualCtaLabel: '$102.60/yr',
  monthlyCtaLabel: '$9/mo',
} as const;

export const DEFAULT_QR_ITEMS: QrItem[] = [
  {
    id: 'qr-seed-1',
    url: 'https://kodra.io/catalog-2026',
    label: 'catalog-2026',
  },
];

export const DEFAULT_STYLE_CONFIG: QrStyleConfig = {
  dotStyle: 'rounded',
  cornerSquareStyle: 'extra-rounded',
  cornerDotStyle: 'dot',
  fgColor: '#111214',
  bgColor: '#FFFFFF',
  transparentBg: false,
  cornerColor: '#0D5C46',
  useCustomCornerColor: false,
  logoDataUrl: null,
  logoName: null,
  logoSizePercent: 22,
  autoErrorCorrectionH: true,
  frameText: '',
  labelPosition: 'bottom',
  labelFontId: 'plus-jakarta',
  labelFontSize: 16,
  labelColor: '#111214',
};

export interface GeometryOption {
  id: DotStyle;
  label: string;
  description: string;
}

export const GEOMETRY_OPTIONS: GeometryOption[] = [
  {
    id: 'square',
    label: 'Classic Square',
    description: 'Orthogonal grid precision',
  },
  {
    id: 'dots',
    label: 'Modern Dots',
    description: 'Clean circular modules',
  },
  {
    id: 'rounded',
    label: 'Soft Rounded',
    description: 'Balanced curved corners',
  },
  {
    id: 'classy',
    label: 'Fine Classy',
    description: 'Sharp editorial edges',
  },
  {
    id: 'extra-rounded',
    label: 'Glass Rounded',
    description: 'Fluid organic contours',
  },
];

export interface CornerOption {
  id: CornerSquareStyle;
  label: string;
}

export const CORNER_OPTIONS: CornerOption[] = [
  { id: 'square', label: 'Sharp Square' },
  { id: 'extra-rounded', label: 'Soft Corner' },
  { id: 'dot', label: 'Full Circle' },
];

export interface ColorPreset {
  id: string;
  name: string;
  fgColor: string;
  bgColor: string;
  cornerColor: string;
  useCustomCornerColor: boolean;
}

export const CORPORATE_COLOR_PRESETS: ColorPreset[] = [
  {
    id: 'obsidian',
    name: 'Classic Obsidian',
    fgColor: '#111214',
    bgColor: '#FFFFFF',
    cornerColor: '#111214',
    useCustomCornerColor: false,
  },
  {
    id: 'emerald',
    name: 'Corporate Emerald',
    fgColor: '#0D5C46',
    bgColor: '#F6FBF9',
    cornerColor: '#111214',
    useCustomCornerColor: true,
  },
  {
    id: 'navy',
    name: 'Deep Maritime',
    fgColor: '#14263D',
    bgColor: '#F7F9FC',
    cornerColor: '#21456E',
    useCustomCornerColor: true,
  },
  {
    id: 'bronze',
    name: 'Brushed Bronze',
    fgColor: '#6D4F22',
    bgColor: '#FAF7F1',
    cornerColor: '#111214',
    useCustomCornerColor: true,
  },
];

export interface LabelFontOption {
  id: string;
  name: string;
  family: string;
  sample: string;
  style?: 'normal' | 'italic';
  weight: number;
}

export const PRO_LABEL_FONTS: LabelFontOption[] = [
  {
    id: 'plus-jakarta',
    name: 'Plus Jakarta Sans',
    family: '"Plus Jakarta Sans", sans-serif',
    sample: 'KODRA Brand',
    weight: 600,
  },
  {
    id: 'instrument-serif',
    name: 'Instrument Serif',
    family: '"Instrument Serif", Georgia, serif',
    sample: 'Exclusive Edition',
    style: 'italic',
    weight: 400,
  },
  {
    id: 'jetbrains-mono',
    name: 'JetBrains Mono',
    family: '"JetBrains Mono", monospace',
    sample: 'SKU-2026-IO',
    weight: 500,
  },
  {
    id: 'space-grotesk',
    name: 'Space Grotesk',
    family: '"Space Grotesk", sans-serif',
    sample: 'Modern Studio',
    weight: 600,
  },
  {
    id: 'playfair-display',
    name: 'Playfair Display',
    family: '"Playfair Display", Georgia, serif',
    sample: 'Heritage Series',
    weight: 600,
  },
  {
    id: 'syne',
    name: 'Syne',
    family: '"Syne", sans-serif',
    sample: 'ARCHITECT',
    weight: 600,
  },
  {
    id: 'dm-sans',
    name: 'DM Sans',
    family: '"DM Sans", sans-serif',
    sample: 'Scan Catalog',
    weight: 500,
  },
  {
    id: 'ibm-plex-mono',
    name: 'IBM Plex Mono',
    family: '"IBM Plex Mono", monospace',
    sample: 'CATALOG / 01',
    weight: 500,
  },
];

export interface ExportFormatSpec {
  id: ExportFormat;
  label: string;
  extension: string;
  resolutionNote: string;
  proOnly: boolean;
}

export const FREE_EXPORT_FORMATS: ExportFormatSpec[] = [
  {
    id: 'png',
    label: '.PNG',
    extension: 'png',
    resolutionNote: '1000×1000px',
    proOnly: false,
  },
  {
    id: 'jpg',
    label: '.JPG',
    extension: 'jpg',
    resolutionNote: 'Solid background',
    proOnly: false,
  },
  {
    id: 'avif',
    label: '.AVIF',
    extension: 'avif',
    resolutionNote: 'Web optimized',
    proOnly: false,
  },
];

export const PRO_EXPORT_FORMATS: ExportFormatSpec[] = [
  {
    id: 'svg',
    label: '.SVG',
    extension: 'svg',
    resolutionNote: 'Pure vector',
    proOnly: true,
  },
  {
    id: 'pdf',
    label: '.PDF',
    extension: 'pdf',
    resolutionNote: 'Print ready',
    proOnly: true,
  },
  {
    id: 'eps',
    label: '.EPS',
    extension: 'eps',
    resolutionNote: 'Pre-press',
    proOnly: true,
  },
  {
    id: 'png4k',
    label: '.PNG 4K',
    extension: 'png',
    resolutionNote: '4000×4000px',
    proOnly: true,
  },
];

export const SAMPLE_BULK_URLS = [
  'https://kodra.io/catalog-2026',
  'https://kodra.io/company-profile',
  'https://kodra.io/executive-card',
  'https://kodra.io/event-checkin',
  'https://kodra.io/brand-guidelines',
  'https://kodra.io/showroom-nyc',
].join('\n');

export const FREE_LIMIT_MESSAGE =
  'Free plan limit (3 concurrent links) reached. Activate KODRA Studio to generate up to 36 links at once with SVG vector export.';
