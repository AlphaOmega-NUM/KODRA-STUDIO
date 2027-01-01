import { DragEvent, useEffect, useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  Lock,
  Palette,
  Shapes,
  ShieldCheck,
  Trash2,
  Type,
} from 'lucide-react';
import {
  CORNER_OPTIONS,
  CORPORATE_COLOR_PRESETS,
  GEOMETRY_OPTIONS,
  PRO_LABEL_FONTS,
} from '../lib/presets';
import { sanitizeHexColor } from '../lib/queue';
import { CustomizationTab, PlanTier, QrStyleConfig } from '../lib/types';
import { CornerSwatchIcon, GeometrySwatchIcon } from './KodraMark';

interface HexColorInputProps {
  id: string;
  value: string;
  disabled?: boolean;
  displayValue?: string;
  className: string;
  onCommit: (hex: string) => void;
}

function HexColorInput({
  id,
  value,
  disabled = false,
  displayValue,
  className,
  onCommit,
}: HexColorInputProps) {
  const [draft, setDraft] = useState(displayValue ?? value);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(displayValue ?? value);
    }
  }, [value, displayValue, focused]);

  return (
    <input
      id={id}
      type="text"
      disabled={disabled}
      value={focused && !disabled ? draft : displayValue ?? value}
      onFocus={() => {
        setFocused(true);
        setDraft(value);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (/^#?[0-9a-fA-F]{6}$/.test(raw.trim())) {
          onCommit(sanitizeHexColor(raw, value));
        }
      }}
      onBlur={() => {
        setFocused(false);
        const committed = sanitizeHexColor(draft, value);
        setDraft(committed);
        onCommit(committed);
      }}
      className={className}
    />
  );
}

interface CustomizationPanelProps {
  style: QrStyleConfig;
  tier: PlanTier;
  activeTab: CustomizationTab;
  onTabChange: (tab: CustomizationTab) => void;
  onStyleChange: (patch: Partial<QrStyleConfig>) => void;
  onOpenUpgrade: () => void;
}

const TABS: {
  id: CustomizationTab;
  label: string;
  proOnly: boolean;
  icon: typeof Shapes;
}[] = [
  { id: 'geometry', label: 'Geometry', proOnly: false, icon: Shapes },
  { id: 'color', label: 'Color & Palette', proOnly: true, icon: Palette },
  { id: 'logo', label: 'Brand Logo', proOnly: true, icon: ImagePlus },
  { id: 'typography', label: 'Text & Fonts', proOnly: true, icon: Type },
];

export function CustomizationPanel({
  style,
  tier,
  activeTab,
  onTabChange,
  onStyleChange,
  onOpenUpgrade,
}: CustomizationPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const isLocked = (tabId: CustomizationTab) =>
    tier === 'free' && tabId !== 'geometry';

  const handleLogoFile = (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);

    if (!/^image\/(png|svg\+xml|jpeg|webp)$/i.test(file.type)) {
      setUploadError('Please upload an SVG, PNG, JPG, or WebP logo file.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setUploadError('Maximum logo file size is 2MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onStyleChange({
          logoDataUrl: reader.result,
          logoName: file.name,
          autoErrorCorrectionH: true,
        });
      }
    };
    reader.onerror = () => {
      setUploadError('Failed to read the logo file. Please try another image.');
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    handleLogoFile(file);
  };

  const renderFrostedOverlay = () => (
    <div
      className="kodra-pro-lock-overlay absolute inset-0 z-10 rounded-[12px] flex items-center justify-center p-4"
      data-testid="pro-lock-overlay"
    >
      <div className="max-w-[340px] w-full rounded-[12px] bg-white/92 border border-[#DFCEAF] shadow-[0_12px_32px_rgba(17,18,20,0.08)] p-4 text-center">
        <div className="mx-auto w-9 h-9 rounded-full bg-[#F7F1E6] border border-[#DFCEAF] flex items-center justify-center text-[#9C753B]">
          <Lock className="w-4 h-4" strokeWidth={1.6} />
        </div>
        <p className="mt-2.5 text-[13.5px] font-semibold text-[#111214]">
          Studio Pro Feature
        </p>
        <p className="mt-1 text-[12.5px] text-[#575B63] leading-relaxed">
          Subscribe to unlock custom palettes, brand logos, frame captions, and 8 curated typefaces.
        </p>
        <button
          type="button"
          onClick={onOpenUpgrade}
          className="mt-3 kodra-btn kodra-btn-pro !min-h-[38px] !px-4 !text-[12.5px] w-full"
        >
          Upgrade to Studio Pro
        </button>
      </div>
    </div>
  );

  return (
    <section
      aria-labelledby="customize-heading"
      className="kodra-card p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E2E2DC]">
        <div>
          <h2
            id="customize-heading"
            className="text-[1.125rem] font-semibold tracking-[-0.015em] text-[#111214]"
          >
            Style Studio
          </h2>
          <p className="mt-1 text-[13.5px] text-[#575B63]">
            Matrix geometry is free on every plan; full brand styling unlocks in Studio Pro.
          </p>
        </div>
      </div>

      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="QR customization sections"
        className="mt-4 flex flex-nowrap gap-1.5 overflow-x-auto pb-1 kodra-scroll"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const locked = isLocked(tab.id);

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(tab.id)}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[40px] rounded-[8px] border text-[12px] font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                active
                  ? 'bg-[#111214] border-[#111214] text-white'
                  : 'bg-[#EEEEE9]/70 border-[#E2E2DC] text-[#575B63] hover:text-[#111214] hover:bg-[#EEEEE9]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              <span>{tab.label}</span>
              {tab.proOnly && (
                <span
                  className={`kodra-mono text-[9.5px] px-1.5 py-0.5 rounded-full leading-none shrink-0 ${
                    active
                      ? locked
                        ? 'bg-[#9C753B] text-white'
                        : 'bg-[#0D5C46] text-white'
                      : 'bg-[#F7F1E6] text-[#7E5D2B] border border-[#DFCEAF]'
                  }`}
                >
                  {locked ? 'PRO' : 'ON'}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content Panel */}
      <div key={activeTab} className="mt-5 relative min-h-[248px] anim-tab-blur">
        {/* TAB 1: Matrix Geometry (FREE) */}
        {activeTab === 'geometry' && (
          <div className="space-y-5" role="tabpanel" aria-label="Matrix Geometry">
            <div>
              <p className="text-[13px] font-medium text-[#111214] mb-3">
                Matrix Module Style
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                {GEOMETRY_OPTIONS.map((opt) => {
                  const active = style.dotStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onStyleChange({ dotStyle: opt.id })}
                      aria-pressed={active}
                      className={`relative aspect-square sm:aspect-[1/1.05] rounded-[10px] border p-2.5 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#E6F2EE] border-[1.5px] border-[#0D5C46] text-[#0D5C46]'
                          : 'bg-white border-[#E2E2DC] text-[#111214] hover:border-[#C8C8C0] hover:bg-[#F9F9F6]'
                      }`}
                    >
                      {active && (
                        <span
                          className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#0D5C46]"
                          aria-hidden="true"
                        />
                      )}
                      <GeometrySwatchIcon styleType={opt.id} active={active} />
                      <span className="text-[11.5px] font-medium leading-tight text-center">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E2DC]">
              <p className="text-[13px] font-medium text-[#111214] mb-3">
                Finder Eye Style
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {CORNER_OPTIONS.map((opt) => {
                  const active = style.cornerSquareStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onStyleChange({
                          cornerSquareStyle: opt.id,
                          cornerDotStyle: opt.id === 'square' ? 'square' : 'dot',
                        })
                      }
                      aria-pressed={active}
                      className={`min-h-[54px] rounded-[9px] border px-3 py-2.5 flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#E6F2EE] border-[1.5px] border-[#0D5C46] text-[#0D5C46]'
                          : 'bg-white border-[#E2E2DC] text-[#111214] hover:border-[#C8C8C0]'
                      }`}
                    >
                      <CornerSwatchIcon styleType={opt.id} active={active} />
                      <span className="text-[12.5px] font-medium whitespace-nowrap">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Color & Palette (PRO) */}
        {activeTab === 'color' && (
          <div className="relative" role="tabpanel" aria-label="Color and Palette">
            {isLocked('color') && renderFrostedOverlay()}
            <div
              className={`space-y-5 ${
                isLocked('color') ? 'select-none pointer-events-none opacity-65' : ''
              }`}
              aria-hidden={isLocked('color')}
            >
              {/* Presets */}
              <div>
                <p className="text-[13px] font-medium text-[#111214] mb-2.5">
                  Corporate Color Presets
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CORPORATE_COLOR_PRESETS.map((preset) => {
                    const isSelected =
                      style.fgColor.toUpperCase() === preset.fgColor &&
                      style.bgColor.toUpperCase() === preset.bgColor;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onStyleChange({
                            fgColor: preset.fgColor,
                            bgColor: preset.bgColor,
                            cornerColor: preset.cornerColor,
                            useCustomCornerColor: preset.useCustomCornerColor,
                            transparentBg: false,
                          })
                        }
                        className={`rounded-[9px] border p-2.5 text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#0D5C46] bg-[#E6F2EE]/60'
                            : 'border-[#E2E2DC] bg-white hover:border-[#C8C8C0]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-2">
                          <span
                            className="w-4 h-4 rounded-full border border-black/10"
                            style={{ backgroundColor: preset.fgColor }}
                          />
                          <span
                            className="w-4 h-4 rounded-full border border-black/10"
                            style={{ backgroundColor: preset.cornerColor }}
                          />
                          <span
                            className="w-4 h-4 rounded-full border border-black/10"
                            style={{ backgroundColor: preset.bgColor }}
                          />
                        </div>
                        <p className="text-[12px] font-medium text-[#111214] leading-tight">
                          {preset.name}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pickers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E2E2DC]">
                <div>
                  <label
                    htmlFor="fg-color-hex"
                    className="block text-[12.5px] font-medium text-[#111214] mb-1.5"
                  >
                    Foreground Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Foreground color picker"
                      value={style.fgColor}
                      onChange={(e) =>
                        onStyleChange({ fgColor: e.target.value.toUpperCase() })
                      }
                      className="w-10 h-10 rounded-[7px] border border-[#E2E2DC] bg-white p-0.5 cursor-pointer"
                    />
                    <HexColorInput
                      id="fg-color-hex"
                      value={style.fgColor}
                      onCommit={(hex) => onStyleChange({ fgColor: hex })}
                      className="flex-1 h-10 px-3 rounded-[7px] bg-[#EEEEE9] border border-[#E2E2DC] kodra-mono text-[12.5px] text-[#111214]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="bg-color-hex"
                    className="block text-[12.5px] font-medium text-[#111214] mb-1.5"
                  >
                    Background Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Background color picker"
                      disabled={style.transparentBg}
                      value={style.bgColor}
                      onChange={(e) =>
                        onStyleChange({ bgColor: e.target.value.toUpperCase() })
                      }
                      className="w-10 h-10 rounded-[7px] border border-[#E2E2DC] bg-white p-0.5 cursor-pointer disabled:opacity-40"
                    />
                    <HexColorInput
                      id="bg-color-hex"
                      disabled={style.transparentBg}
                      value={style.bgColor}
                      displayValue={style.transparentBg ? 'TRANSPARENT' : undefined}
                      onCommit={(hex) => onStyleChange({ bgColor: hex })}
                      className="flex-1 h-10 px-3 rounded-[7px] bg-[#EEEEE9] border border-[#E2E2DC] kodra-mono text-[12.5px] text-[#111214] disabled:opacity-55"
                    />
                  </div>
                </div>
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <label className="flex items-center justify-between gap-3 p-3 rounded-[9px] bg-[#EEEEE9]/70 border border-[#E2E2DC] cursor-pointer">
                  <span className="text-[12.5px] font-medium text-[#111214]">
                    Transparent background
                  </span>
                  <input
                    type="checkbox"
                    checked={style.transparentBg}
                    onChange={(e) =>
                      onStyleChange({ transparentBg: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#0D5C46]"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 p-3 rounded-[9px] bg-[#EEEEE9]/70 border border-[#E2E2DC] cursor-pointer">
                  <span className="text-[12.5px] font-medium text-[#111214]">
                    Custom finder eye color
                  </span>
                  <input
                    type="checkbox"
                    checked={style.useCustomCornerColor}
                    onChange={(e) =>
                      onStyleChange({ useCustomCornerColor: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#0D5C46]"
                  />
                </label>
              </div>

              {style.useCustomCornerColor && (
                <div className="flex items-center gap-3 pt-1">
                  <label
                    htmlFor="corner-color-hex"
                    className="text-[12.5px] font-medium text-[#575B63]"
                  >
                    Finder Eye Color:
                  </label>
                  <input
                    type="color"
                    aria-label="Finder eye color picker"
                    value={style.cornerColor}
                    onChange={(e) =>
                      onStyleChange({ cornerColor: e.target.value.toUpperCase() })
                    }
                    className="w-9 h-9 rounded-[6px] border border-[#E2E2DC] bg-white p-0.5 cursor-pointer"
                  />
                  <HexColorInput
                    id="corner-color-hex"
                    value={style.cornerColor}
                    onCommit={(hex) => onStyleChange({ cornerColor: hex })}
                    className="w-28 h-9 px-2.5 rounded-[6px] bg-[#EEEEE9] border border-[#E2E2DC] kodra-mono text-[12px]"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Brand Logo (PRO) */}
        {activeTab === 'logo' && (
          <div className="relative" role="tabpanel" aria-label="Brand Logo">
            {isLocked('logo') && renderFrostedOverlay()}
            <div
              className={`space-y-4 ${
                isLocked('logo') ? 'select-none pointer-events-none opacity-65' : ''
              }`}
              aria-hidden={isLocked('logo')}
            >
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`rounded-[12px] border border-dashed p-5 text-center transition-colors ${
                  dragOver
                    ? 'border-[#0D5C46] bg-[#E6F2EE]/60'
                    : 'border-[#C8C8C0] bg-[#EEEEE9]/55'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/svg+xml,image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleLogoFile(e.target.files?.[0])}
                />

                {style.logoDataUrl ? (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-left">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={style.logoDataUrl}
                        alt="Uploaded logo preview"
                        className="w-12 h-12 rounded-[8px] object-contain bg-white border border-[#E2E2DC] p-1 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[#111214] truncate">
                          {style.logoName || 'brand-logo'}
                        </p>
                        <p className="text-[12px] text-[#0D5C46] flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                          Embedded at matrix center
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="kodra-btn kodra-btn-secondary !min-h-[36px] !px-3 !text-[12px]"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onStyleChange({ logoDataUrl: null, logoName: null })
                        }
                        aria-label="Remove logo"
                        className="kodra-btn kodra-btn-secondary !min-h-[36px] !px-2.5 text-[#B83A2D] hover:!bg-[#FBECEB]"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="mx-auto w-10 h-10 rounded-[10px] bg-white border border-[#E2E2DC] flex items-center justify-center text-[#111214]">
                      <ImagePlus className="w-5 h-5" strokeWidth={1.5} />
                    </div>
                    <p className="mt-2.5 text-[13.5px] font-medium text-[#111214]">
                      Drag &amp; drop an SVG or PNG logo here
                    </p>
                    <p className="mt-1 text-[12px] text-[#575B63]">
                      Recommended 1:1 ratio with transparent background (max 2MB)
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-3 kodra-btn kodra-btn-secondary !min-h-[38px] !px-4 !text-[12.5px]"
                    >
                      Choose Logo File
                    </button>
                  </div>
                )}
              </div>

              {uploadError && (
                <p className="text-[12px] text-[#B83A2D]" role="alert">
                  {uploadError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <div className="flex items-center justify-between text-[12.5px] mb-2">
                    <label
                      htmlFor="logo-size-slider"
                      className="font-medium text-[#111214]"
                    >
                      Center Logo Size
                    </label>
                    <span className="kodra-mono text-[#575B63]">
                      {style.logoSizePercent}%
                    </span>
                  </div>
                  <input
                    id="logo-size-slider"
                    type="range"
                    min={15}
                    max={30}
                    step={1}
                    value={style.logoSizePercent}
                    onChange={(e) =>
                      onStyleChange({
                        logoSizePercent: Number(e.target.value),
                      })
                    }
                    className="kodra-range"
                  />
                </div>

                <label className="flex items-center justify-between gap-3 p-3 rounded-[9px] bg-[#E6F2EE]/65 border border-[#B7D9CE] cursor-pointer">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldCheck
                      className="w-4 h-4 text-[#0D5C46] shrink-0"
                      strokeWidth={1.6}
                    />
                    <div className="min-w-0">
                      <span className="block text-[12.5px] font-medium text-[#0D5C46]">
                        Auto Quiet Zone &amp; Level H
                      </span>
                      <span className="block text-[11px] text-[#3B6C5E]">
                        30% scan error correction automatically
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={style.autoErrorCorrectionH}
                    onChange={(e) =>
                      onStyleChange({ autoErrorCorrectionH: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#0D5C46] shrink-0"
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Text & Fonts (PRO) */}
        {activeTab === 'typography' && (
          <div className="relative" role="tabpanel" aria-label="Text and Fonts">
            {isLocked('typography') && renderFrostedOverlay()}
            <div
              className={`space-y-4 ${
                isLocked('typography')
                  ? 'select-none pointer-events-none opacity-65'
                  : ''
              }`}
              aria-hidden={isLocked('typography')}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="frame-text-input"
                    className="block text-[12.5px] font-medium text-[#111214] mb-1.5"
                  >
                    QR Frame Text
                  </label>
                  <input
                    id="frame-text-input"
                    type="text"
                    maxLength={42}
                    value={style.frameText}
                    onChange={(e) =>
                      onStyleChange({ frameText: e.target.value })
                    }
                    placeholder="SCAN FOR CATALOG"
                    className="w-full h-10 px-3 rounded-[8px] bg-[#EEEEE9] border border-[#E2E2DC] text-[13px] text-[#111214] placeholder:text-[#6C7078] focus:bg-white focus:border-[#0D5C46]"
                  />
                </div>

                <div>
                  <span className="block text-[12.5px] font-medium text-[#111214] mb-1.5">
                    Position
                  </span>
                  <div className="grid grid-cols-2 p-0.5 rounded-[8px] bg-[#EEEEE9] border border-[#E2E2DC] h-10">
                    {(['top', 'bottom'] as const).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => onStyleChange({ labelPosition: pos })}
                        aria-pressed={style.labelPosition === pos}
                        className={`rounded-[6px] text-[12.5px] font-medium transition-colors cursor-pointer ${
                          style.labelPosition === pos
                            ? 'bg-white text-[#111214] shadow-sm'
                            : 'text-[#575B63] hover:text-[#111214]'
                        }`}
                      >
                        {pos === 'top' ? 'Top' : 'Bottom'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between text-[12.5px] mb-2">
                    <label
                      htmlFor="label-size-slider"
                      className="font-medium text-[#111214]"
                    >
                      Font Size
                    </label>
                    <span className="kodra-mono text-[#575B63]">
                      {style.labelFontSize}px
                    </span>
                  </div>
                  <input
                    id="label-size-slider"
                    type="range"
                    min={12}
                    max={26}
                    step={1}
                    value={style.labelFontSize}
                    onChange={(e) =>
                      onStyleChange({ labelFontSize: Number(e.target.value) })
                    }
                    className="kodra-range"
                  />
                </div>

                <div>
                  <label
                    htmlFor="label-color-hex"
                    className="block text-[12.5px] font-medium text-[#111214] mb-1.5"
                  >
                    Text Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Frame text color picker"
                      value={style.labelColor}
                      onChange={(e) =>
                        onStyleChange({
                          labelColor: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-9 h-9 rounded-[6px] border border-[#E2E2DC] bg-white p-0.5 cursor-pointer"
                    />
                    <HexColorInput
                      id="label-color-hex"
                      value={style.labelColor}
                      onCommit={(hex) => onStyleChange({ labelColor: hex })}
                      className="flex-1 h-9 px-2.5 rounded-[6px] bg-[#EEEEE9] border border-[#E2E2DC] kodra-mono text-[12px]"
                    />
                  </div>
                </div>
              </div>

              {/* 8 Pro Fonts */}
              <div className="pt-2">
                <p className="text-[12.5px] font-medium text-[#111214] mb-2.5">
                  Choose a Typeface (8 Professional Fonts)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PRO_LABEL_FONTS.map((font) => {
                    const active = style.labelFontId === font.id;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => onStyleChange({ labelFontId: font.id })}
                        aria-pressed={active}
                        className={`rounded-[9px] border px-2.5 py-2.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-[#E6F2EE] border-[#0D5C46]'
                            : 'bg-white border-[#E2E2DC] hover:border-[#C8C8C0]'
                        }`}
                      >
                        <span
                          className="block text-[13.5px] leading-tight text-[#111214] truncate"
                          style={{
                            fontFamily: font.family,
                            fontWeight: font.weight,
                            fontStyle: font.style || 'normal',
                          }}
                        >
                          {font.sample}
                        </span>
                        <span className="mt-1 block kodra-mono text-[10px] text-[#6C7078] truncate">
                          {font.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
