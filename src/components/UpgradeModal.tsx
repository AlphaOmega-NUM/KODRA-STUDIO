import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CreditCard,
  ExternalLink,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  formatBillingPeriodEnd,
  type BillingInterval,
  type BillingProfile,
} from '../lib/billing';
import { FREE_LIMIT_MESSAGE, STUDIO_PRO_PRICING } from '../lib/presets';
import { PlanTier } from '../lib/types';

export type UpgradeReason = 'limit' | 'format' | 'nav' | 'pro-feature';

interface UpgradeModalProps {
  open: boolean;
  reason: UpgradeReason;
  lockedFormatLabel?: string;
  tier: PlanTier;
  initialBilling?: BillingInterval;
  isAuthenticated: boolean;
  emailVerified?: boolean;
  billingProfile?: BillingProfile | null;
  checkoutLoading?: boolean;
  checkoutError?: string | null;
  checkoutUrl?: string | null;
  portalUrl?: string | null;
  onClose: () => void;
  onStartCheckout: (interval: BillingInterval) => void;
  onManageBilling: () => void;
}

export function UpgradeModal({
  open,
  reason,
  lockedFormatLabel,
  tier,
  initialBilling = 'annual',
  isAuthenticated,
  emailVerified = true,
  billingProfile,
  checkoutLoading = false,
  checkoutError = null,
  checkoutUrl = null,
  portalUrl = null,
  onClose,
  onStartCheckout,
  onManageBilling,
}: UpgradeModalProps) {
  const [selectedBilling, setSelectedBilling] = useState<BillingInterval>(
    initialBilling
  );
  const [shouldRender, setShouldRender] = useState(open);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedBilling(initialBilling);
      setShouldRender(true);
      setIsClosing(false);
      return;
    }

    if (!shouldRender) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setShouldRender(false);
      setIsClosing(false);
      return;
    }

    setIsClosing(true);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
      setIsClosing(false);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [open, initialBilling, shouldRender]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !checkoutLoading) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, checkoutLoading, onClose]);

  if (!shouldRender) return null;

  const heading =
    reason === 'limit'
      ? 'Free 3-link limit reached'
      : reason === 'format'
        ? `${lockedFormatLabel || 'Vector'} export is part of Studio Pro`
        : 'Unlock full KODRA Studio capacity';

  const subtitle =
    reason === 'limit'
      ? FREE_LIMIT_MESSAGE
      : reason === 'format'
        ? 'Export true vector SVG, print-ready PDF, EPS, and 4K PNG assets without pixelation on the KODRA Studio Pro plan.'
        : 'Generate up to 36 links at once with full brand identity controls: custom palettes, center logo embedding, frame captions, and 8 professional typefaces.';

  const ctaPriceLabel =
    selectedBilling === 'annual'
      ? STUDIO_PRO_PRICING.annualCtaLabel
      : STUDIO_PRO_PRICING.monthlyCtaLabel;

  const renewalLabel = formatBillingPeriodEnd(billingProfile?.currentPeriodEnd);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111214]/48 ${
        isClosing ? 'anim-modal-backdrop-out' : 'anim-modal-backdrop'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !checkoutLoading) onClose();
      }}
    >
      <div
        className={`kodra-card-obsidian isolate w-full max-w-[520px] p-6 sm:p-8 relative ${
          isClosing ? 'anim-modal-card-out' : 'anim-modal-card'
        }`}
      >
        {/* Subtle Champagne Bronze Ambient Rim Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute -top-24 -right-20 w-80 h-80 rounded-full bg-[radial-gradient(circle,rgba(212,177,118,0.28)_0%,rgba(156,117,59,0.10)_38%,transparent_70%)] anim-modal-glow z-0"
        />

        <div className="relative z-10">
          <button
            type="button"
            disabled={checkoutLoading}
            onClick={onClose}
            aria-label="Close upgrade dialog"
            className="absolute -top-2 -right-2 w-9 h-9 rounded-[8px] flex items-center justify-center text-[#A9AEB8] hover:text-white hover:bg-white/10 transition-all duration-200 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#9C753B]/20 border border-[#9C753B]/45 text-[#E5C996] kodra-mono text-[11px] tracking-[0.05em] anim-modal-item"
            style={{ animationDelay: '50ms' }}
          >
            <Sparkles className="w-3 h-3" strokeWidth={1.5} />
            STUDIO PRO
          </div>

          <h2
            id="upgrade-modal-title"
            className="mt-4 text-[1.5rem] sm:text-[1.75rem] font-semibold leading-tight tracking-[-0.025em] text-white anim-modal-item"
            style={{ animationDelay: '95ms' }}
          >
            {heading}
          </h2>
          <p
            className="mt-2.5 text-[14.5px] leading-relaxed text-[#C2C6CE] anim-modal-item"
            style={{ animationDelay: '130ms' }}
          >
            {subtitle}
          </p>

          {/* Animated Sliding Billing Switch */}
          {tier === 'free' && (
            <div
              className="relative mt-5 p-1 rounded-[10px] bg-white/8 border border-white/10 grid grid-cols-2 items-center anim-modal-item"
              style={{ animationDelay: '165ms' }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-[7px] bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  transform:
                    selectedBilling === 'monthly'
                      ? 'translateX(100%)'
                      : 'translateX(0%)',
                }}
              />
              <button
                type="button"
                disabled={checkoutLoading || Boolean(checkoutUrl)}
                onClick={() => setSelectedBilling('annual')}
                className={`relative z-10 py-2 px-1.5 sm:px-3 rounded-[7px] text-[11.5px] sm:text-[13px] font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap truncate disabled:opacity-65 disabled:cursor-not-allowed ${
                  selectedBilling === 'annual'
                    ? 'text-[#111214]'
                    : 'text-[#C2C6CE] hover:text-white'
                }`}
              >
                Annual · {STUDIO_PRO_PRICING.annualCtaLabel}
                <span className="hidden sm:inline">
                  {' '}
                  (Save {STUDIO_PRO_PRICING.savingsPercent}%)
                </span>
              </button>
              <button
                type="button"
                disabled={checkoutLoading || Boolean(checkoutUrl)}
                onClick={() => setSelectedBilling('monthly')}
                className={`relative z-10 py-2 px-1.5 sm:px-3 rounded-[7px] text-[11.5px] sm:text-[13px] font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap truncate disabled:opacity-65 disabled:cursor-not-allowed ${
                  selectedBilling === 'monthly'
                    ? 'text-[#111214]'
                    : 'text-[#C2C6CE] hover:text-white'
                }`}
              >
                Monthly · {STUDIO_PRO_PRICING.monthlyCtaLabel}
              </button>
            </div>
          )}

          {tier === 'pro' && (
            <div className="mt-5 rounded-[10px] bg-white/8 border border-[#9C753B]/40 p-3.5 text-[13px] text-[#E4E7EC]">
              <p className="font-medium text-[#E5C996]">
                Studio Pro is active on your account
                {billingProfile?.billingInterval
                  ? ` (${billingProfile.billingInterval})`
                  : ''}
                .
              </p>
              {renewalLabel && (
                <p className="mt-1 text-[12px] text-[#C2C6CE]">
                  Next billing renewal: {renewalLabel}.
                </p>
              )}
            </div>
          )}

          <ul className="mt-5 space-y-2.5 text-[13.5px] text-[#E4E7EC]">
            {[
              'Bulk processing for up to 36 links & ZIP archive export',
              'True vector .SVG, .PDF, .EPS, and .PNG 4K exports',
              'Custom brand colors, transparent bg & finder eye styling',
              'Corporate logo embedding (automatic Error Correction H)',
              'Frame captions with 8 editorial & technical typefaces',
            ].map((item, idx) => (
              <li
                key={item}
                className="flex items-start gap-2.5 anim-modal-item"
                style={{ animationDelay: `${195 + idx * 35}ms` }}
              >
                <Check
                  className="w-4 h-4 mt-0.5 shrink-0 text-[#D4B176]"
                  strokeWidth={1.75}
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {checkoutError && (
            <div
              role="alert"
              className="mt-4 rounded-[9px] bg-[#B83A2D]/18 border border-[#B83A2D]/45 px-3 py-2.5 text-[12.5px] text-[#F5C9C4] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#F18B81]" strokeWidth={1.75} />
              <span className="leading-snug">{checkoutError}</span>
            </div>
          )}

          {isAuthenticated && !emailVerified && tier === 'free' && !checkoutError && (
            <div className="mt-4 rounded-[9px] bg-[#9C753B]/15 border border-[#9C753B]/40 px-3 py-2.5 text-[12.5px] text-[#F3DEC0] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#E5C996]" strokeWidth={1.75} />
              <span className="leading-snug">
                Verify your email address from the Account Menu before starting Stripe Checkout.
              </span>
            </div>
          )}

          {checkoutUrl && tier === 'free' && !portalUrl && (
            <div className="mt-4 rounded-[9px] bg-[#9C753B]/18 border border-[#9C753B]/45 px-3.5 py-2.5 text-[12.5px] text-[#F3DEC0]">
              Checkout session is ready. Click below to open Stripe Checkout in a new tab.
            </div>
          )}

          {portalUrl && (
            <div className="mt-4 rounded-[9px] bg-[#9C753B]/18 border border-[#9C753B]/45 px-3.5 py-2.5 text-[12.5px] text-[#F3DEC0]">
              Billing Portal is ready. Click below to open it in a new tab.
            </div>
          )}

          <div
            className="mt-6 flex flex-col sm:flex-row gap-2.5 anim-modal-item"
            style={{ animationDelay: '360ms' }}
          >
            {portalUrl ? (
              <a
                href={portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="kodra-btn kodra-btn-pro flex-1"
              >
                Open Billing Portal
                <ExternalLink className="w-4 h-4" strokeWidth={1.75} />
              </a>
            ) : tier === 'free' ? (
              checkoutUrl ? (
                <a
                  href={checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="kodra-btn kodra-btn-pro flex-1"
                >
                  Open Stripe Checkout
                  <ExternalLink className="w-4 h-4" strokeWidth={1.75} />
                </a>
              ) : (
                <button
                  type="button"
                  disabled={checkoutLoading}
                  onClick={() => onStartCheckout(selectedBilling)}
                  className="kodra-btn kodra-btn-pro flex-1 disabled:opacity-70"
                >
                  {checkoutLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />
                      Opening Stripe Checkout...
                    </>
                  ) : (
                    <>
                      {isAuthenticated
                        ? `Continue to Checkout — ${ctaPriceLabel}`
                        : `Sign In to Subscribe — ${ctaPriceLabel}`}
                      <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                    </>
                  )}
                </button>
              )
            ) : (
              <button
                type="button"
                disabled={checkoutLoading}
                onClick={onManageBilling}
                className="kodra-btn kodra-btn-pro flex-1 disabled:opacity-70"
              >
                {checkoutLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />
                    Opening Billing Portal...
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" strokeWidth={1.75} />
                    Manage Billing
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              disabled={checkoutLoading}
              onClick={onClose}
              className="kodra-btn bg-white/10 text-white border border-white/15 hover:bg-white/15 disabled:opacity-50"
            >
              Close
            </button>
          </div>

          <p
            className="mt-3 text-center text-[12px] text-[#9AA0AC] anim-modal-item"
            style={{ animationDelay: '390ms' }}
          >
            {isAuthenticated
              ? checkoutUrl || portalUrl
                ? 'Opens Stripe securely in a new tab to avoid embedded frame restrictions.'
                : 'Secure Stripe Checkout (Test Mode) · Cancel or switch plans anytime.'
              : 'Sign in with Google or email first so your subscription syncs across devices.'}
          </p>
        </div>
      </div>
    </div>
  );
}
