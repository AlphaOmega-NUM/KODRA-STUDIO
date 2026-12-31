import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Layers, Maximize2, ShieldCheck } from 'lucide-react';
import footerAlabasterImg from '../assets/images/footer_alabaster_texture_1798286320243.jpg';
import proMaterialObsidianImg from '../assets/images/pro_material_obsidian_1798286319764.jpg';
import showcaseBusinessCardImg from '../assets/images/showcase_business_card_1798286318733.jpg';
import showcasePackagingBoxImg from '../assets/images/showcase_packaging_box_1798286317735.jpg';
import showcaseShowroomPlaqueImg from '../assets/images/showcase_showroom_plaque_1798286317907.jpg';
import type { BillingInterval } from '../lib/billing';
import { PRO_LABEL_FONTS, STUDIO_PRO_PRICING } from '../lib/presets';
import { EditorialImage } from './EditorialImage';
import { KodraLogoMark } from './KodraMark';

interface ShowcaseSectionsProps {
  onStartDesigning: () => void;
  onSelectFree: () => void;
  onActivatePro: (interval: BillingInterval) => void;
}

const APPLICATION_PLATES = [
  {
    index: '01',
    category: 'Executive Print',
    title: 'Cotton Stock & Foil Edges',
    description:
      'True vector paths keep compact business card codes effortlessly scannable at sub-inch print sizes.',
    meta: 'SVG / EPS · 300+ DPI',
    image: showcaseBusinessCardImg,
    alt: 'Stack of blank matte black and warm ivory cotton executive business cards with brushed bronze edges on alabaster stone',
  },
  {
    index: '02',
    category: 'Luxury Packaging',
    title: 'Rigid Boxes & Care Tags',
    description:
      'Color-matched palettes and transparent backgrounds blend seamlessly across embossed packaging and woven hang tags.',
    meta: 'PDF / PNG 4K · Level H',
    image: showcasePackagingBoxImg,
    alt: 'Minimalist matte ivory and charcoal rigid packaging box beside a blank cotton hang tag on a pale travertine stone plinth',
  },
  {
    index: '03',
    category: 'Architectural Signage',
    title: 'Gallery & Showroom Plaques',
    description:
      'High-contrast obsidian and bronze finishes maintain crisp read distances on brushed metal and stone consoles.',
    meta: 'Bulk ZIP · Up to 36 Links',
    image: showcaseShowroomPlaqueImg,
    alt: 'Minimalist matte black anodized aluminum and brushed bronze display plaque on a travertine console in a sunlit gallery',
  },
];

function useRevealOnScroll() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, visible };
}

export function ShowcaseSections({
  onStartDesigning,
  onSelectFree,
  onActivatePro,
}: ShowcaseSectionsProps) {
  const bentoReveal = useRevealOnScroll();
  const galleryReveal = useRevealOnScroll();
  const pricingReveal = useRevealOnScroll();
  const [vectorSplit, setVectorSplit] = useState<'vector' | 'raster'>('vector');
  const [hoveredShape, setHoveredShape] = useState<string>('rounded');
  const [annualBilling, setAnnualBilling] = useState(true);

  return (
    <>
      {/* Asymmetric Bento Capabilities */}
      <section
        id="capabilities"
        ref={bentoReveal.ref}
        className={`scroll-mt-24 py-20 sm:py-24 border-t border-[#E2E2DC] reveal-section ${
          bentoReveal.visible ? 'is-visible' : ''
        }`}
      >
        <div className="kodra-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-10 sm:mb-12">
            <div className="lg:col-span-8">
              <p className="kodra-mono text-[11.5px] tracking-[0.06em] uppercase text-[#0D5C46] font-medium">
                Enterprise Capabilities
              </p>
              <h2 className="kodra-h2 mt-3">
                Engineered for print accuracy and{' '}
                <span className="kodra-serif-accent">precision</span> brand identity.
              </h2>
            </div>
            <p className="lg:col-span-4 text-[15px] leading-[1.65] text-[#575B63]">
              Every layer — from 36-link batch generation to crisp Bezier vector paths — is tuned to stay reliably scannable at any physical scale.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Card 1: 7 cols — 36 Link Batch Grid */}
            <article
              className="lg:col-span-7 kodra-card reveal-stagger-item p-6 sm:p-8 flex flex-col justify-between gap-6 group hover:border-[#C2C2BA]"
              style={{ transitionDelay: '60ms' }}
            >
              <div>
                <h3 className="text-[1.25rem] font-semibold tracking-[-0.02em] text-[#111214]">
                  36 Links. One Click.
                </h3>
                <p className="mt-2 text-[14.5px] leading-[1.65] text-[#575B63] max-w-[520px]">
                  Process product catalogs, team business cards, or event check-in passes in bulk within seconds.
                </p>
              </div>

              <div className="rounded-[12px] bg-[#EEEEE9] border border-[#E2E2DC] p-4 sm:p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="kodra-mono text-[11px] text-[#575B63] tracking-[0.04em]">
                    BATCH MATRIX · 36 / 36 ACTIVE
                  </span>
                  <span className="kodra-pill-emerald">ZIP READY</span>
                </div>
                <div
                  className="grid grid-cols-6 sm:grid-cols-9 gap-1.5"
                  aria-hidden="true"
                >
                  {Array.from({ length: 36 }).map((_, i) => (
                    <div
                      key={i}
                      className="aspect-square rounded-[5px] bg-white border border-[#E2E2DC] flex items-center justify-center transition-transform duration-200 group-hover:scale-[1.03]"
                      style={{ transitionDelay: `${(i % 9) * 14}ms` }}
                    >
                      <div
                        className="w-2.5 h-2.5 rounded-[1.5px]"
                        style={{
                          backgroundColor:
                            i % 7 === 0
                              ? '#0D5C46'
                              : i % 11 === 0
                                ? '#9C753B'
                                : '#111214',
                          opacity: i % 3 === 0 ? 1 : 0.72,
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </article>

            {/* Card 2: 5 cols — Vector SVG vs Raster */}
            <article
              className="lg:col-span-5 kodra-card reveal-stagger-item p-6 sm:p-8 flex flex-col justify-between gap-6 group hover:border-[#C2C2BA]"
              style={{ transitionDelay: '130ms' }}
            >
              <div>
                <h3 className="text-[1.25rem] font-semibold tracking-[-0.02em] text-[#111214]">
                  Infinite SVG Vector &amp; Print
                </h3>
                <p className="mt-2 text-[14.5px] leading-[1.65] text-[#575B63]">
                  From business cards to highway billboards — every corner stays razor sharp with zero pixelation.
                </p>
              </div>

              <div className="rounded-[12px] bg-[#EEEEE9] border border-[#E2E2DC] p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex p-0.5 rounded-[7px] bg-white border border-[#E2E2DC]">
                    <button
                      type="button"
                      onClick={() => setVectorSplit('vector')}
                      className={`px-2.5 py-1 rounded-[5px] kodra-mono text-[11px] cursor-pointer transition-colors ${
                        vectorSplit === 'vector'
                          ? 'bg-[#111214] text-white'
                          : 'text-[#575B63]'
                      }`}
                    >
                      SVG Vector
                    </button>
                    <button
                      type="button"
                      onClick={() => setVectorSplit('raster')}
                      className={`px-2.5 py-1 rounded-[5px] kodra-mono text-[11px] cursor-pointer transition-colors ${
                        vectorSplit === 'raster'
                          ? 'bg-[#111214] text-white'
                          : 'text-[#575B63]'
                      }`}
                    >
                      72dpi Raster
                    </button>
                  </div>
                  <Maximize2 className="w-4 h-4 text-[#575B63]" strokeWidth={1.5} />
                </div>

                <div className="h-[176px] rounded-[9px] bg-white border border-[#E2E2DC] flex items-center justify-center relative overflow-hidden">
                  <div key={vectorSplit} className="anim-tab-blur flex items-center justify-center">
                    {vectorSplit === 'vector' ? (
                      <svg viewBox="0 0 120 80" className="w-36 h-24" aria-label="Sharp SVG vector curve specimen">
                        <path
                          d="M22 60 C22 28, 38 18, 60 18 C82 18, 98 28, 98 60"
                          fill="none"
                          stroke="#0D5C46"
                          strokeWidth="12"
                          strokeLinecap="round"
                        />
                        <circle cx="60" cy="52" r="10" fill="#111214" />
                      </svg>
                    ) : (
                      <svg
                        viewBox="0 0 12 8"
                        shapeRendering="crispEdges"
                        className="w-36 h-24 opacity-80"
                        aria-label="Pixelated raster curve specimen"
                      >
                        <rect x="2" y="4" width="1" height="2" fill="#575B63" />
                        <rect x="3" y="2" width="1" height="2" fill="#575B63" />
                        <rect x="4" y="1" width="4" height="1" fill="#575B63" />
                        <rect x="8" y="2" width="1" height="2" fill="#575B63" />
                        <rect x="9" y="4" width="1" height="2" fill="#575B63" />
                        <rect x="5" y="4" width="2" height="2" fill="#111214" />
                      </svg>
                    )}
                  </div>
                  <span className="absolute bottom-2.5 right-3 kodra-mono text-[10px] text-[#6C7078]">
                    {vectorSplit === 'vector' ? 'ZOOM 800% · SHARP' : 'ZOOM 800% · JAGGED'}
                  </span>
                </div>
              </div>
            </article>

            {/* Card 3: 5 cols — Custom Matrix Geometry */}
            <article
              className="lg:col-span-5 kodra-card reveal-stagger-item p-6 sm:p-8 flex flex-col justify-between gap-6 group hover:border-[#C2C2BA]"
              style={{ transitionDelay: '200ms' }}
            >
              <div>
                <h3 className="text-[1.25rem] font-semibold tracking-[-0.02em] text-[#111214]">
                  Geometry Built for Brands
                </h3>
                <p className="mt-2 text-[14.5px] leading-[1.65] text-[#575B63]">
                  Move beyond rigid square grids. Choose dotted, rounded, or architectural modules that match your design language.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: 'dots', label: 'Dots' },
                  { id: 'square', label: 'Square' },
                  { id: 'rounded', label: 'Rounded' },
                ].map((shape) => {
                  const active = hoveredShape === shape.id;
                  return (
                    <button
                      key={shape.id}
                      type="button"
                      onMouseEnter={() => setHoveredShape(shape.id)}
                      onFocus={() => setHoveredShape(shape.id)}
                      onClick={() => setHoveredShape(shape.id)}
                      className={`aspect-square rounded-[12px] border flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#E6F2EE] border-[#0D5C46]'
                          : 'bg-[#EEEEE9]/65 border-[#E2E2DC]'
                      }`}
                    >
                      <div className="grid grid-cols-3 gap-1">
                        {Array.from({ length: 9 }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`w-2.5 h-2.5 transition-all duration-200 ${
                              shape.id === 'dots'
                                ? 'rounded-full'
                                : shape.id === 'rounded'
                                  ? 'rounded-[3px]'
                                  : 'rounded-none'
                            }`}
                            style={{
                              backgroundColor: active ? '#0D5C46' : '#111214',
                              opacity: idx === 4 ? 0.25 : 1,
                            }}
                          />
                        ))}
                      </div>
                      <span className="kodra-mono text-[10.5px] text-[#575B63]">
                        {shape.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </article>

            {/* Card 4: 7 cols — Brand Identity Specimen */}
            <article
              className="lg:col-span-7 kodra-card-obsidian reveal-stagger-item isolate p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
              style={{ transitionDelay: '270ms' }}
            >
              <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 z-0">
                <EditorialImage
                  src={proMaterialObsidianImg}
                  alt=""
                  decorative
                  tone="dark"
                  className="w-full h-full"
                  imgClassName="opacity-[0.58] object-right-top"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#111214]/92 via-[#111214]/76 to-[#111214]/45" />
              </div>
              <div className="relative z-10 max-w-[340px]">
                <span className="kodra-mono text-[10.5px] tracking-[0.06em] uppercase text-[#E5C996]">
                  STUDIO PRO
                </span>
                <h3 className="mt-2.5 text-[1.35rem] font-semibold tracking-[-0.02em] text-white">
                  Logo, Palette &amp; 8 Typefaces
                </h3>
                <p className="mt-2 text-[14.5px] leading-[1.65] text-[#C2C6CE]">
                  Embed your corporate mark directly inside the matrix with automatic scan-safety padding.
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {PRO_LABEL_FONTS.slice(0, 4).map((font) => (
                    <span
                      key={font.id}
                      className="px-2 py-1 rounded-[6px] bg-white/8 border border-white/10 text-[11px] text-[#E4E7EC]"
                      style={{
                        fontFamily: font.family,
                        fontStyle: font.style || 'normal',
                      }}
                    >
                      {font.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="relative z-10 w-full md:w-[210px] shrink-0 rounded-[14px] bg-[#F7F1E6] p-4 text-[#111214] shadow-[0_12px_32px_rgba(0,0,0,0.28)]">
                <div className="aspect-square rounded-[9px] bg-white border border-[#DFCEAF] p-3 flex items-center justify-center relative">
                  <div className="grid grid-cols-5 gap-1.5 w-full h-full">
                    {Array.from({ length: 25 }).map((_, i) => (
                      <span
                        key={i}
                        className="rounded-[3px]"
                        style={{
                          backgroundColor:
                            i === 12
                              ? 'transparent'
                              : i % 4 === 0
                                ? '#0D5C46'
                                : i % 6 === 0
                                  ? '#9C753B'
                                  : '#111214',
                          opacity: i % 5 === 3 && i !== 12 ? 0.16 : 1,
                        }}
                      />
                    ))}
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-10 h-10 rounded-[8px] bg-[#111214] flex items-center justify-center shadow-sm border border-[#DFCEAF]">
                      <KodraLogoMark className="w-5 h-5" color="#E5C996" />
                    </div>
                  </div>
                </div>
                <p
                  className="mt-3 text-center text-[13px] tracking-[0.04em] text-[#111214]"
                  style={{ fontFamily: '"Instrument Serif", Georgia, serif', fontStyle: 'italic' }}
                >
                  Exclusive Edition 2026
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Real-World Editorial Applications Gallery */}
      <section
        id="applications"
        ref={galleryReveal.ref}
        className={`scroll-mt-24 py-20 sm:py-24 border-t border-[#E2E2DC] bg-[#F2F1EC]/55 reveal-section ${
          galleryReveal.visible ? 'is-visible' : ''
        }`}
      >
        <div className="kodra-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-10 sm:mb-12">
            <div className="lg:col-span-8">
              <p className="kodra-mono text-[11.5px] tracking-[0.06em] uppercase text-[#7E5D2B] font-medium">
                Applications · Print &amp; Spatial
              </p>
              <h2 className="kodra-h2 mt-3">
                Designed for surfaces where{' '}
                <span className="kodra-serif-accent">craft</span> matters.
              </h2>
            </div>
            <p className="lg:col-span-4 text-[15px] leading-[1.65] text-[#575B63]">
              From foil-edged stationery to sunlit stone galleries, KODRA exports print-ready assets built for physical luxury materials.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {APPLICATION_PLATES.map((plate, idx) => (
              <button
                key={plate.index}
                type="button"
                onClick={onStartDesigning}
                style={{ transitionDelay: `${idx * 85}ms` }}
                className="group reveal-stagger-item text-left flex flex-col bg-white border border-[#E2E2DC] rounded-[16px] overflow-hidden shadow-[0_1px_2px_rgba(17,18,20,0.03),0_10px_28px_rgba(17,18,20,0.035)] hover:border-[#C2C2BA] cursor-pointer"
              >
                <div className="relative aspect-[4/3] w-full bg-[#EEEEE9] overflow-hidden">
                  <EditorialImage
                    src={plate.image}
                    alt={plate.alt}
                    fallbackLabel={plate.category}
                    className="w-full h-full"
                    imgClassName="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]"
                  />
                </div>

                <div className="flex-1 p-5 sm:p-6 flex flex-col justify-between gap-5">
                  <div>
                    <p className="kodra-mono text-[11px] tracking-[0.04em] text-[#6C7078]">
                      <span>{plate.index}</span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span>{plate.category}</span>
                    </p>
                    <h3 className="mt-2.5 text-[1.125rem] font-semibold tracking-[-0.015em] text-[#111214]">
                      {plate.title}
                    </h3>
                    <p className="mt-2 text-[14px] leading-[1.6] text-[#575B63]">
                      {plate.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#ECECE6] flex items-center justify-between gap-3">
                    <span className="kodra-mono text-[11px] text-[#575B63]">
                      {plate.meta}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#111214] group-hover:text-[#0D5C46] transition-colors whitespace-nowrap shrink-0">
                      Open Studio
                      <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={1.75} />
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Comparison */}
      <section
        id="pricing"
        ref={pricingReveal.ref}
        className={`scroll-mt-24 py-20 sm:py-24 border-t border-[#E2E2DC] reveal-section ${
          pricingReveal.visible ? 'is-visible' : ''
        }`}
      >
        <div className="kodra-container">
          <div className="text-center max-w-[620px] mx-auto">
            <p className="kodra-mono text-[11.5px] tracking-[0.06em] uppercase text-[#575B63]">
              Plans &amp; Pricing
            </p>
            <h2 className="kodra-h2 mt-3">
              Transparent structure built for your{' '}
              <span className="kodra-serif-accent">operational</span> scale.
            </h2>

            <div className="mt-6 inline-flex items-center p-1 rounded-[10px] bg-[#EEEEE9] border border-[#E2E2DC]">
              <button
                type="button"
                onClick={() => setAnnualBilling(true)}
                aria-pressed={annualBilling}
                className={`px-4 min-h-[38px] rounded-[7px] text-[13px] font-medium transition-colors cursor-pointer ${
                  annualBilling
                    ? 'bg-white text-[#111214] shadow-sm'
                    : 'text-[#575B63] hover:text-[#111214]'
                }`}
              >
                Annual · Save {STUDIO_PRO_PRICING.savingsPercent}%
              </button>
              <button
                type="button"
                onClick={() => setAnnualBilling(false)}
                aria-pressed={!annualBilling}
                className={`px-4 min-h-[38px] rounded-[7px] text-[13px] font-medium transition-colors cursor-pointer ${
                  !annualBilling
                    ? 'bg-white text-[#111214] shadow-sm'
                    : 'text-[#575B63] hover:text-[#111214]'
                }`}
              >
                Monthly
              </button>
            </div>
          </div>

          <div className="mt-10 max-w-[980px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {/* Free Tier Card */}
            <div
              className="order-2 md:order-1 kodra-card reveal-stagger-item p-7 sm:p-8 flex flex-col justify-between"
              style={{ transitionDelay: '70ms' }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[1.25rem] font-semibold text-[#111214]">
                    Free Plan
                  </h3>
                  <span className="kodra-mono text-[11px] text-[#575B63]">
                    STANDARD
                  </span>
                </div>
                <p className="mt-2 text-[14px] text-[#575B63]">
                  Ideal for individuals, lightweight campaign links, and fast digital exports.
                </p>

                <div className="mt-6 pb-6 border-b border-[#E2E2DC]">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[2.25rem] font-semibold tracking-[-0.03em] text-[#111214] kodra-mono">
                      $0
                    </span>
                    <span className="text-[13.5px] text-[#6C7078]">
                      / forever
                    </span>
                  </div>
                </div>

                <ul className="mt-6 space-y-3 text-[14px] text-[#111214]">
                  {[
                    'Up to 3 concurrent links per session',
                    'All 5 matrix geometry & finder eye styles',
                    'Raster export in .PNG, .JPG, and .AVIF',
                    'One-click multi-file download',
                    'Zero watermarks on standard QR codes',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 mt-0.5 text-[#0D5C46] shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={onSelectFree}
                className="mt-8 kodra-btn kodra-btn-secondary w-full"
              >
                Start Free
              </button>
            </div>

            {/* Studio Pro Card */}
            <div
              className="order-1 md:order-2 kodra-card-obsidian reveal-stagger-item isolate p-7 sm:p-8 flex flex-col justify-between"
              style={{ transitionDelay: '150ms' }}
            >
              <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 z-0">
                <EditorialImage
                  src={proMaterialObsidianImg}
                  alt=""
                  decorative
                  tone="dark"
                  className="w-full h-full"
                  imgClassName="opacity-[0.52] object-right-top"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#111214]/55 via-[#111214]/82 to-[#111214]/95" />
              </div>
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[1.25rem] font-semibold text-white">
                    KODRA Studio
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#9C753B]/25 border border-[#9C753B]/50 text-[#E5C996] kodra-mono text-[10.5px] tracking-[0.05em]">
                    STUDIO PRO
                  </span>
                </div>
                <p className="mt-2 text-[14px] text-[#C2C6CE]">
                  Built for brand teams, creative agencies, and high-volume print production.
                </p>

                <div className="mt-6 pb-6 border-b border-white/12">
                  <div
                    key={annualBilling ? 'annual' : 'monthly'}
                    className="flex items-baseline gap-1.5 anim-tab-blur"
                  >
                    <span className="text-[2.25rem] font-semibold tracking-[-0.03em] text-white kodra-mono">
                      {annualBilling
                        ? STUDIO_PRO_PRICING.annualAmount
                        : STUDIO_PRO_PRICING.monthlyAmount}
                    </span>
                    <span className="text-[13.5px] text-[#A9AEB8]">
                      {annualBilling
                        ? STUDIO_PRO_PRICING.annualPeriodLabel
                        : STUDIO_PRO_PRICING.monthlyPeriodLabel}
                    </span>
                  </div>
                </div>

                <ul className="mt-6 space-y-3 text-[14px] text-[#E8EAEF]">
                  {[
                    'Bulk processing for up to 36 links at once',
                    'True vector export in .SVG, .PDF, .EPS & .PNG 4K',
                    'Organized bulk .ZIP archive downloads',
                    'Custom brand colors, finder eyes & transparent bg',
                    'SVG/PNG logo embedding with auto Level H correction',
                    'Custom frame captions & 8 professional typefaces',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 mt-0.5 text-[#E5C996] shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onActivatePro(annualBilling ? 'annual' : 'monthly')}
                className="relative z-10 mt-8 kodra-btn kodra-btn-pro w-full"
              >
                Upgrade to Studio Pro —{' '}
                {annualBilling
                  ? STUDIO_PRO_PRICING.annualCtaLabel
                  : STUDIO_PRO_PRICING.monthlyCtaLabel}
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div className="mt-8 max-w-[980px] mx-auto grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px] text-[#575B63]">
            <div className="flex items-center gap-2.5 justify-center sm:justify-start">
              <ShieldCheck className="w-4 h-4 text-[#0D5C46]" strokeWidth={1.6} />
              <span>All QR code generation runs securely inside your browser.</span>
            </div>
            <div className="flex items-center gap-2.5 justify-center sm:justify-end">
              <Layers className="w-4 h-4 text-[#9C753B]" strokeWidth={1.6} />
              <span>Secure Stripe checkout · Cancel or switch plans anytime.</span>
            </div>
          </div>
        </div>
      </section>

      {/* Corporate Minimalist Footer */}
      <footer className="relative isolate border-t border-[#E2E2DC] pt-14 pb-6 bg-[#F6F6F3] overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 z-0">
          <EditorialImage
            src={footerAlabasterImg}
            alt=""
            decorative
            tone="light"
            className="w-full h-full"
            imgClassName="opacity-[0.55] object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#F6F6F3] via-[#F6F6F3]/45 to-[#EAE8E1]/35" />
        </div>

        <div className="kodra-container relative z-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-12">
            <div>
              <div className="flex items-center gap-2.5 text-[#111214]">
                <KodraLogoMark className="w-5 h-5" />
                <span className="text-[15px] font-semibold tracking-[0.14em] uppercase">
                  KODRA
                </span>
              </div>
              <p className="mt-3 text-[13.5px] leading-[1.6] text-[#575B63] max-w-[240px]">
                Enterprise QR code infrastructure for modern teams, print publishing, and digital catalogs.
              </p>
              <p className="mt-4 kodra-mono text-[11px] text-[#0D5C46]">
                All Systems Operational · 99.98%
              </p>
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-[#111214] mb-3">
                Product
              </h3>
              <ul className="space-y-2.5 text-[13.5px] text-[#575B63]">
                <li>
                  <a href="#studio" className="hover:text-[#111214] transition-colors">
                    QR Studio
                  </a>
                </li>
                <li>
                  <a href="#capabilities" className="hover:text-[#111214] transition-colors">
                    Bulk Capabilities
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="hover:text-[#111214] transition-colors">
                    Plans &amp; Pricing
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-[#111214] mb-3">
                Format Specs
              </h3>
              <ul className="space-y-2 kodra-mono text-[12px] text-[#575B63]">
                <li>PNG / JPG / AVIF (Standard)</li>
                <li>SVG / PDF / EPS (Pro Vector)</li>
                <li>PNG 4K (4000×4000px)</li>
                <li>Bulk ZIP (Up to 36 files)</li>
              </ul>
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-[#111214] mb-3">
                Legal
              </h3>
              <ul className="space-y-2.5 text-[13.5px] text-[#575B63]">
                <li>Privacy Policy</li>
                <li>Terms of Service</li>
                <li>Scan Reliability Standard</li>
              </ul>
            </div>
          </div>

          <div className="pt-5 border-t border-[#E2E2DC] flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-[#6C7078]">
            <span>© 2026 KODRA. All rights reserved.</span>
            <span className="kodra-mono text-[11px]">
              ISO/IEC 18004 · Matrix Precision
            </span>
          </div>

          {/* Subtle Architectural Wordmark */}
          <div
            aria-hidden="true"
            className="mt-6 select-none text-center font-semibold tracking-[0.22em] text-[#111214] opacity-[0.04] leading-none"
            style={{ fontSize: 'clamp(4.5rem, 15vw, 11.5rem)' }}
          >
            KODRA
          </div>
        </div>
      </footer>
    </>
  );
}
