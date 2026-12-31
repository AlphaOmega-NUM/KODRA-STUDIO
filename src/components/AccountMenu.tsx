import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  CreditCard,
  Loader2,
  LogOut,
  MailWarning,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { getShortFirstName, getUserInitials } from '../lib/authValidation';
import {
  formatBillingPeriodEnd,
  type BillingProfile,
} from '../lib/billing';
import { AuthUser, PlanTier } from '../lib/types';

interface AccountMenuProps {
  user: AuthUser;
  tier: PlanTier;
  billingProfile: BillingProfile | null;
  billingLoading?: boolean;
  onOpenUpgrade: () => void;
  onManageBilling: () => void;
  onResendVerification: () => void;
  onRefreshVerification: () => void;
  onSignOut: () => void;
}

export function AccountMenu({
  user,
  tier,
  billingProfile,
  billingLoading = false,
  onOpenUpgrade,
  onManageBilling,
  onResendVerification,
  onRefreshVerification,
  onSignOut,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user.photoURL]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const initials = getUserInitials(user.name, user.email);
  const shortName = getShortFirstName(user.name, user.email);
  const showPhoto = Boolean(user.photoURL && !avatarFailed);
  const hasBillingRecord = Boolean(
    tier === 'pro' || billingProfile?.stripeCustomerId
  );
  const renewalLabel = formatBillingPeriodEnd(billingProfile?.currentPeriodEnd);
  const isPastDue = billingProfile?.subscriptionStatus === 'past_due';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex items-center gap-2 min-h-[38px] pl-1.5 pr-2.5 py-1 rounded-[8px] border border-[#E2E2DC] bg-white/92 text-[#111214] hover:border-[#C8C8C0] hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
      >
        {showPhoto ? (
          <img
            src={user.photoURL || ''}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="w-6 h-6 rounded-[6px] object-cover shrink-0 border border-[#E2E2DC]"
          />
        ) : (
          <span
            className={`w-6 h-6 rounded-[6px] kodra-mono text-[10.5px] font-medium flex items-center justify-center shrink-0 ${
              tier === 'pro'
                ? 'bg-[#9C753B] text-white'
                : 'bg-[#111214] text-white'
            }`}
          >
            {initials}
          </span>
        )}
        <span className="text-[13px] font-medium max-w-[100px] truncate">
          {shortName}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#575B63] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          strokeWidth={1.75}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-[288px] rounded-[12px] bg-[#FFFFFF] border border-[#E2E2DC] shadow-[0_14px_34px_rgba(17,18,20,0.12)] p-3 z-50 anim-tab-blur"
        >
          <div className="px-2 pt-1 pb-3 border-b border-[#E2E2DC]">
            <p className="text-[13.5px] font-semibold text-[#111214] truncate">
              {user.name}
            </p>
            <p className="mt-0.5 text-[12px] text-[#575B63] truncate">
              {user.email}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 kodra-mono text-[10.5px] tracking-[0.04em]">
              <span
                className={
                  tier === 'pro'
                    ? 'text-[#7E5D2B] font-medium'
                    : 'text-[#0D5C46] font-medium'
                }
              >
                {tier === 'pro' ? 'STUDIO PRO' : 'FREE PLAN'}
              </span>
              {tier === 'pro' && billingProfile?.billingInterval && (
                <>
                  <span aria-hidden="true" className="text-[#C8C8C0]">
                    ·
                  </span>
                  <span className="text-[#6C7078] capitalize">
                    {billingProfile.billingInterval}
                  </span>
                </>
              )}
              {user.emailVerified && (
                <>
                  <span aria-hidden="true" className="text-[#C8C8C0]">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#0D5C46]">
                    <Check className="w-3 h-3" strokeWidth={2} />
                    Verified
                  </span>
                </>
              )}
            </div>
            {tier === 'pro' && renewalLabel && (
              <p className="mt-1.5 text-[11.5px] text-[#6C7078]">
                Renews {renewalLabel}
              </p>
            )}
          </div>

          {isPastDue && (
            <div className="mt-2.5 rounded-[9px] bg-[#FBECEB] border border-[#ECC6C2] p-2.5 text-[12px] text-[#8A2B21] flex items-start gap-2">
              <AlertCircle
                className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#B83A2D]"
                strokeWidth={1.75}
              />
              <span className="leading-snug">
                Payment past due. Update your card in Manage Billing to keep Studio Pro active.
              </span>
            </div>
          )}

          {!user.emailVerified && (
            <div className="mt-2.5 rounded-[9px] bg-[#F7F1E6] border border-[#DFCEAF] p-2.5 text-[12px] text-[#6D4F22]">
              <div className="flex items-start gap-2">
                <MailWarning
                  className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#9C753B]"
                  strokeWidth={1.75}
                />
                <p className="leading-snug">
                  Verify your email to enable cloud QR sync.
                </p>
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onResendVerification();
                  }}
                  className="flex-1 py-1.5 px-2 rounded-[6px] bg-white border border-[#DFCEAF] text-[11.5px] font-medium text-[#6D4F22] hover:bg-[#FCF9F4] cursor-pointer"
                >
                  Resend email
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onRefreshVerification();
                  }}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-[6px] bg-[#9C753B] text-white text-[11.5px] font-medium hover:bg-[#7E5D2B] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" strokeWidth={1.9} />
                  Refresh
                </button>
              </div>
            </div>
          )}

          <div className="pt-2 space-y-1">
            {tier === 'free' && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onOpenUpgrade();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-[8px] text-[13px] font-medium text-[#7E5D2B] hover:bg-[#F7F1E6] transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                <span>Upgrade to Pro</span>
              </button>
            )}

            {hasBillingRecord && (
              <button
                type="button"
                role="menuitem"
                disabled={billingLoading}
                onClick={() => {
                  setOpen(false);
                  onManageBilling();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-[8px] text-[13px] font-medium text-[#111214] hover:bg-[#EEEEE9] transition-colors cursor-pointer disabled:opacity-60"
              >
                {billingLoading ? (
                  <Loader2 className="w-4 h-4 shrink-0 text-[#575B63] animate-spin" strokeWidth={1.6} />
                ) : (
                  <CreditCard className="w-4 h-4 shrink-0 text-[#575B63]" strokeWidth={1.6} />
                )}
                <span>Manage Billing</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-[8px] text-[13px] font-medium text-[#111214] hover:bg-[#EEEEE9] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0 text-[#575B63]" strokeWidth={1.6} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

