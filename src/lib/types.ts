export type PlanTier = 'free' | 'pro';

export type DotStyle = 'square' | 'dots' | 'rounded' | 'classy' | 'extra-rounded';

export type CornerSquareStyle = 'square' | 'dot' | 'extra-rounded';

export type CornerDotStyle = 'square' | 'dot';

export type CustomizationTab = 'geometry' | 'color' | 'logo' | 'typography';

export type LabelPosition = 'bottom' | 'top';

export type FreeExportFormat = 'png' | 'jpg' | 'avif';
export type ProExportFormat = 'svg' | 'pdf' | 'eps' | 'png4k';
export type ExportFormat = FreeExportFormat | ProExportFormat;

export interface QrItem {
  id: string;
  url: string;
  label: string;
}

export interface QrStyleConfig {
  dotStyle: DotStyle;
  cornerSquareStyle: CornerSquareStyle;
  cornerDotStyle: CornerDotStyle;
  fgColor: string;
  bgColor: string;
  transparentBg: boolean;
  cornerColor: string;
  useCustomCornerColor: boolean;
  logoDataUrl: string | null;
  logoName: string | null;
  logoSizePercent: number; // 15 - 30
  autoErrorCorrectionH: boolean;
  frameText: string;
  labelPosition: LabelPosition;
  labelFontId: string;
  labelFontSize: number; // 12 - 28 relative scale
  labelColor: string;
}

export interface BulkParseResult {
  accepted: string[];
  locked: string[];
  totalValid: number;
  invalidLines: number;
}

export type AuthProviderType = 'password' | 'google';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  provider: AuthProviderType;
  createdAt: string;
}

export interface StoredAuthAccount extends AuthUser {
  salt?: string;
  passwordHash?: string;
}

export type AuthModalMode = 'signin' | 'signup' | 'reset';

export type AuthModalReason = 'nav' | 'export' | 'add-link';

export type AuthFieldErrors = Partial<
  Record<'name' | 'email' | 'password' | 'confirmPassword' | 'form', string>
>;

