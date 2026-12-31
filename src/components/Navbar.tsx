import { useEffect, useState } from 'react';
import {
  CreditCard,
  LogOut,
  MailWarning,
  Menu,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { getUserInitials } from '../lib/authValidation';
import type { BillingProfile } from '../lib/billing';
import { AuthUser, PlanTier } from '../lib/types';
import { AccountMenu } from './AccountMenu';
import { KodraLogoMark } from './KodraMark';

interface NavbarProps {
  tier: PlanTier;
  user: AuthUser | null;
  authReady: boolean;
  billingProfile: BillingProfile | null;
  billingLoading?: boolean;
  onOpenUpgrade: () => void;
  onManageBilling: () => void;
  onOpenAuth: () => void;
  onResendVerification: () => void;
  onRefreshVerification: () => void;
  onSignOut: () => void;
}

const NAV_LINKS = [
  { href: '#studio', label: 'QR Studio' },
  { href: '#capabilities', label: 'Capabilities' },
  { href: '#applications', label: 'Applications' },
  { href: '#pricing', label: 'Plans & Pricing' },
];

export function Navbar({
  tier,
  user,
  authReady,
  billingProfile,
  billingLoading = false,
  onOpenUpgrade,
  onManageBilling,
  onOpenAuth,
  onResendVerification,
  onRefreshVerification,
  onSignOut,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileAvatarFailed, setMobileAvatarFailed] = useState(false);

  useEffect(() => {
    setMobileAvatarFailed(false);
  }, [user?.photoURL]);

  const showMobilePhoto = Boolean(user?.photoURL && !mobileAvatarFailed);
  const hasBillingRecord = Boolean(
    tier === 'pro' || billingProfile?.stripeCustomerId
  );

  return (
    <div className="sticky top-4 z-50 px-4 sm:px-6 lg:px-8 anim-nav">
      <header className="kodra-glass mx-auto max-w-[1280px] rounded-[14px] px-4 py-2.5 sm:px-5 sm:py-3">
        <div className="flex items-center justify-between gap-4">
          {/* Left: Brand Wordmark */}
          <a
            href="#studio"
            className="flex items-center gap-2.5 text-[#111214] whitespace-nowrap shrink-0 group"
            aria-label="KODRA Home"
          >
            <KodraLogoMark
              className="w-5 h-5 transition-transform duration-200 group-hover:scale-105"
              color={tier === 'pro' ? '#9C753B' : '#111214'}
            />
            <span className="text-[15px] font-semibold tracking-[0.14em] uppercase">
              KODRA
            </span>
            {tier === 'pro' && (
              <span className="kodra-mono text-[10px] font-medium tracking-[0.06em] px-1.5 py-0.5 rounded-[5px] bg-[#F7F1E6] border border-[#DFCEAF] text-[#7E5D2B]">
                PRO
              </span>
            )}
          </a>

          {/* Center: Minimal Navigation Links (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-[13.5px] font-medium text-[#575B63] hover:text-[#111214] transition-colors whitespace-nowrap shrink-0"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Right: Auth / Primary Action */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {!authReady ? (
              <div
                aria-hidden="true"
                className="hidden sm:block w-[88px] h-[38px] rounded-[8px] bg-[#EEEEE9] border border-[#E2E2DC] animate-pulse"
              />
            ) : user ? (
              <div className="hidden sm:block">
                <AccountMenu
                  user={user}
                  tier={tier}
                  billingProfile={billingProfile}
                  billingLoading={billingLoading}
                  onOpenUpgrade={onOpenUpgrade}
                  onManageBilling={onManageBilling}
                  onResendVerification={onResendVerification}
                  onRefreshVerification={onRefreshVerification}
                  onSignOut={onSignOut}
                />
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="hidden sm:inline-flex kodra-btn kodra-btn-secondary !min-h-[38px] !px-3.5 !py-2 !text-[13px]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={onOpenUpgrade}
                  className="hidden sm:inline-flex kodra-btn kodra-btn-primary !min-h-[38px] !px-4 !py-2 !text-[13px]"
                >
                  Upgrade to Pro
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-[8px] border border-[#E2E2DC] bg-white/80 text-[#111214] cursor-pointer"
            >
              {menuOpen ? (
                <X className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <Menu className="w-4 h-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Frosted Dropdown Drawer */}
        {menuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden mt-3 pt-3 border-t border-[#E2E2DC] flex flex-col gap-1"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="px-3 py-3 rounded-[8px] text-[14px] font-medium text-[#111214] hover:bg-[#EEEEE9] transition-colors"
              >
                {link.label}
              </a>
            ))}

            {user ? (
              <div className="mt-2 pt-3 border-t border-[#E2E2DC] space-y-2">
                <div className="flex items-center gap-3 px-2 py-1">
                  {showMobilePhoto ? (
                    <img
                      src={user.photoURL || ''}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setMobileAvatarFailed(true)}
                      className="w-9 h-9 rounded-[8px] object-cover shrink-0 border border-[#E2E2DC]"
                    />
                  ) : (
                    <span
                      className={`w-9 h-9 rounded-[8px] kodra-mono text-[12px] font-medium flex items-center justify-center shrink-0 ${
                        tier === 'pro'
                          ? 'bg-[#9C753B] text-white'
                          : 'bg-[#111214] text-white'
                      }`}
                    >
                      {getUserInitials(user.name, user.email)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold text-[#111214] truncate">
                      {user.name}
                    </p>
                    <p className="text-[12px] text-[#575B63] truncate">
                      {user.email}
                    </p>
                    <p
                      className={`mt-0.5 kodra-mono text-[10.5px] font-medium tracking-[0.04em] ${
                        tier === 'pro' ? 'text-[#7E5D2B]' : 'text-[#0D5C46]'
                      }`}
                    >
                      {tier === 'pro' ? 'STUDIO PRO' : 'FREE PLAN'}
                      {user.emailVerified ? ' · VERIFIED' : ' · UNVERIFIED'}
                    </p>
                  </div>
                </div>

                {!user.emailVerified && (
                  <div className="rounded-[9px] bg-[#F7F1E6] border border-[#DFCEAF] p-2.5 text-[12px] text-[#6D4F22]">
                    <div className="flex items-start gap-2">
                      <MailWarning
                        className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#9C753B]"
                        strokeWidth={1.75}
                      />
                      <span>Verify your email to enable cloud QR sync.</span>
                    </div>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onResendVerification();
                        }}
                        className="flex-1 py-2 rounded-[6px] bg-white border border-[#DFCEAF] text-[12px] font-medium text-[#6D4F22]"
                      >
                        Resend email
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onRefreshVerification();
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-[6px] bg-[#9C753B] text-white text-[12px] font-medium"
                      >
                        <RefreshCw className="w-3 h-3" strokeWidth={1.9} />
                        Refresh
                      </button>
                    </div>
                  </div>
                )}

                {tier === 'free' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenUpgrade();
                    }}
                    className="kodra-btn kodra-btn-pro w-full"
                  >
                    <Sparkles className="w-4 h-4" strokeWidth={1.6} />
                    Upgrade to Pro
                  </button>
                )}

                {hasBillingRecord && (
                  <button
                    type="button"
                    disabled={billingLoading}
                    onClick={() => {
                      setMenuOpen(false);
                      onManageBilling();
                    }}
                    className="kodra-btn kodra-btn-secondary w-full disabled:opacity-60"
                  >
                    <CreditCard className="w-4 h-4" strokeWidth={1.6} />
                    Manage Billing
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="kodra-btn kodra-btn-secondary w-full"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.6} />
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="mt-2 pt-3 border-t border-[#E2E2DC] flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAuth();
                  }}
                  className="kodra-btn kodra-btn-secondary w-full"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenUpgrade();
                  }}
                  className="kodra-btn kodra-btn-primary w-full"
                >
                  Upgrade to Pro
                </button>
              </div>
            )}
          </nav>
        )}
      </header>
    </div>
  );
}


