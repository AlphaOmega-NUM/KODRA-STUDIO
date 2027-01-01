/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import heroAtelierImg from './assets/images/hero_atelier_flatlay_1798286315705.jpg';
import { AuthModal } from './components/AuthModal';
import { BatchQueuePanel } from './components/BatchQueuePanel';
import { CustomizationPanel } from './components/CustomizationPanel';
import { EditorialImage } from './components/EditorialImage';
import { Navbar } from './components/Navbar';
import { PreviewExportPanel } from './components/PreviewExportPanel';
import { ShowcaseSections } from './components/ShowcaseSections';
import { Toast } from './components/Toast';
import { UpgradeModal, UpgradeReason } from './components/UpgradeModal';
import {
  refreshAuthUser,
  resendVerificationEmail,
  signOutAccount,
  subscribeToAuthState,
} from './lib/authService';
import { getShortFirstName } from './lib/authValidation';
import {
  parseCheckoutReturnParam,
  parseCheckoutSessionId,
  resolvePlanTierFromProfile,
  stripCheckoutParamsFromUrl,
  type BillingInterval,
  type BillingProfile,
} from './lib/billing';
import {
  createBillingPortalSession,
  createCheckoutSession,
  fetchSubscriptionStatus,
} from './lib/billingClient';
import {
  deleteUserQrLink,
  loadUserQrLinks,
  replaceUserQrLinksBatch,
  saveUserQrLink,
} from './lib/qrRepository';
import {
  DEFAULT_QR_ITEMS,
  DEFAULT_STYLE_CONFIG,
  FREE_EXPORT_FORMATS,
  FREE_LIMIT,
  PRO_LIMIT,
} from './lib/presets';
import { createQrItem, formatCounter, getPlanLimit } from './lib/queue';
import {
  AuthModalMode,
  AuthModalReason,
  AuthUser,
  CustomizationTab,
  ExportFormat,
  PlanTier,
  QrItem,
  QrStyleConfig,
} from './lib/types';

type PendingAuthAction =
  | { type: 'add-link' }
  | { type: 'export-single' }
  | { type: 'export-batch' }
  | { type: 'checkout'; interval: BillingInterval }
  | null;

export default function App() {
  const [billingProfile, setBillingProfile] = useState<BillingProfile | null>(null);
  const [billingReady, setBillingReady] = useState(false);
  const [items, setItems] = useState<QrItem[]>(DEFAULT_QR_ITEMS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<CustomizationTab>('geometry');
  const [style, setStyle] = useState<QrStyleConfig>(DEFAULT_STYLE_CONFIG);
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('png');

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthModalMode>('signin');
  const [authReason, setAuthReason] = useState<AuthModalReason>('nav');
  const [pendingAction, setPendingAction] = useState<PendingAuthAction>(null);
  const [autoExportRequest, setAutoExportRequest] = useState<{
    id: number;
    type: 'single' | 'batch';
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<UpgradeReason>('nav');
  const [upgradeBilling, setUpgradeBilling] = useState<BillingInterval>('annual');
  const [lockedFormatLabel, setLockedFormatLabel] = useState<string>();
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [portalUrl, setPortalUrl] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);

  const isRunningInIframe = () => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  };

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Strict server-verified plan gating: Pro is unlocked ONLY by verified active/trialing Stripe subscription status.
  const tier: PlanTier = user ? resolvePlanTierFromProfile(billingProfile) : 'free';
  const limit = getPlanLimit(tier);
  const isAuthenticated = user !== null;
  const canPersistCloud = Boolean(user && user.emailVerified);

  // Enforce Free-tier constraints only after billing verification completes (prevents slicing Pro links during load).
  useEffect(() => {
    if (!authReady || (user && !billingReady)) return;
    if (tier !== 'free') return;
    const isFreeFmt = FREE_EXPORT_FORMATS.some((f) => f.id === selectedFormat);
    if (!isFreeFmt) {
      setSelectedFormat('png');
    }
    if (items.length > FREE_LIMIT) {
      setItems((prev) => prev.slice(0, FREE_LIMIT));
      setActiveIndex((prev) => Math.min(prev, FREE_LIMIT - 1));
    }
  }, [authReady, user, billingReady, tier, selectedFormat, items.length]);

  // Subscribe to Firebase Authentication state changes
  useEffect(() => {
    const unsubscribe = subscribeToAuthState((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setBillingProfile(null);
        setBillingReady(false);
      }
    });
    return unsubscribe;
  }, []);

  // Fetch server-verified Stripe subscription status when a user signs in (no Firebase upgrade/IAM needed).
  useEffect(() => {
    if (!authReady || !user) {
      setBillingProfile(null);
      setBillingReady(!user && authReady);
      return;
    }
    if (parseCheckoutReturnParam(window.location.search) === 'success') {
      return;
    }
    let cancelled = false;
    setBillingReady(false);
    void fetchSubscriptionStatus(null).then((profile) => {
      if (cancelled) return;
      setBillingProfile(profile);
      setBillingReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Handle Stripe Checkout return query params (?checkout=success | ?checkout=cancel).
  const checkoutParamHandledRef = useRef(false);
  useEffect(() => {
    if (!authReady || checkoutParamHandledRef.current) return;
    const result = parseCheckoutReturnParam(window.location.search);
    if (!result) return;
    const checkoutSessionId = parseCheckoutSessionId(window.location.search);
    checkoutParamHandledRef.current = true;

    const cleanedPath = stripCheckoutParamsFromUrl(window.location.href);
    window.history.replaceState({}, '', cleanedPath);

    if (result === 'cancel') {
      showToast('Checkout was canceled. Your current plan was not changed.');
      return;
    }

    if (user) {
      void fetchSubscriptionStatus(checkoutSessionId).then((profile) => {
        if (profile) {
          setBillingProfile(profile);
        }
        setBillingReady(true);
        const resolved = resolvePlanTierFromProfile(profile);
        showToast(
          resolved === 'pro'
            ? 'Studio Pro is now active on your account.'
            : 'Payment received. Your subscription is being confirmed by Stripe.'
        );
      });
    } else {
      setBillingReady(true);
      showToast('Payment completed. Sign in to view your updated subscription status.');
    }
  }, [authReady, user, showToast]);

  // Load saved QR links from Firestore once per signed-in verified user and tier
  const loadedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!authReady || !billingReady) return;
    if (!user || !user.emailVerified) {
      loadedKeyRef.current = null;
      return;
    }
    const loadKey = `${user.id}:${tier}`;
    if (loadedKeyRef.current === loadKey) return;
    loadedKeyRef.current = loadKey;

    let cancelled = false;
    void loadUserQrLinks(user.id)
      .then((cloudItems) => {
        if (cancelled) return;
        if (cloudItems.length > 0) {
          setItems(cloudItems.slice(0, tier === 'pro' ? PRO_LIMIT : FREE_LIMIT));
          setActiveIndex(0);
        }
      })
      .catch((error) => {
        console.error('Failed to load saved QR links:', error);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, billingReady, user, tier]);

  const openAuthModal = (
    reason: AuthModalReason,
    mode: AuthModalMode = 'signin',
    pending: PendingAuthAction = null
  ) => {
    setAuthReason(reason);
    setAuthMode(mode);
    setPendingAction(pending);
    setAuthOpen(true);
  };

  const handleCloseAuth = () => {
    setAuthOpen(false);
    setPendingAction(null);
  };

  const openUpgradeModal = (
    reason: UpgradeReason,
    formatLabel?: string,
    billingInterval: BillingInterval = 'annual'
  ) => {
    setUpgradeReason(reason);
    setLockedFormatLabel(formatLabel);
    setUpgradeBilling(billingInterval);
    setCheckoutError(null);
    setCheckoutUrl(null);
    setPortalUrl(null);
    setUpgradeOpen(true);
  };

  const handleStartCheckout = useCallback(
    async (interval: BillingInterval) => {
      if (!user) {
        setUpgradeOpen(false);
        openAuthModal('nav', 'signin', { type: 'checkout', interval });
        return;
      }

      setCheckoutLoading(true);
      setCheckoutError(null);
      setCheckoutUrl(null);
      const res = await createCheckoutSession(interval);
      if (!res.ok) {
        setCheckoutLoading(false);
        setCheckoutError(res.error);
        return;
      }

      if (isRunningInIframe()) {
        setCheckoutLoading(false);
        setCheckoutUrl(res.url);
        return;
      }

      window.location.assign(res.url);
    },
    [user]
  );

  const handleManageBilling = useCallback(async () => {
    if (!user) {
      openAuthModal('nav', 'signin');
      return;
    }

    setPortalLoading(true);
    setCheckoutError(null);
    setPortalUrl(null);
    const res = await createBillingPortalSession();
    setPortalLoading(false);

    if (!res.ok) {
      if (upgradeOpen) {
        setCheckoutError(res.error);
      } else {
        showToast(res.error);
      }
      return;
    }

    if (isRunningInIframe()) {
      setPortalUrl(res.url);
      if (!upgradeOpen) {
        setUpgradeReason('nav');
        setUpgradeOpen(true);
      }
      return;
    }

    window.location.assign(res.url);
  }, [user, upgradeOpen, showToast]);

  const handleResendVerification = () => {
    void resendVerificationEmail().then((res) => {
      if (res.ok && res.data) {
        showToast(`Verification email sent to ${res.data.email}.`);
      } else {
        showToast(res.error || 'Could not send verification email.');
      }
    });
  };

  const handleRefreshVerification = () => {
    void refreshAuthUser().then((res) => {
      if (res.ok && res.data) {
        setUser(res.data);
        if (res.data.emailVerified) {
          loadedKeyRef.current = null;
          showToast('Email verified. Cloud QR sync is now active.');
        } else {
          showToast('Email is not verified yet. Please check your inbox.');
        }
      } else {
        showToast(res.error || 'Unable to refresh account status.');
      }
    });
  };

  const handleSignOut = () => {
    void signOutAccount()
      .then(() => {
        loadedKeyRef.current = null;
        setUser(null);
        setBillingProfile(null);
        setBillingReady(false);
        setAutoExportRequest(null);
        showToast('You have signed out.');
      })
      .catch(() => {
        showToast('Unable to sign out right now. Please try again.');
      });
  };

  const handleAuthenticated = (
    nextUser: AuthUser,
    action: 'signin' | 'signup' | 'google'
  ) => {
    setUser(nextUser);
    setAuthOpen(false);
    const shortName = getShortFirstName(nextUser.name, nextUser.email);
    const pending = pendingAction;
    setPendingAction(null);

    if (pending?.type === 'checkout') {
      showToast(`Signed in as ${shortName}. Ready to continue to checkout.`);
      openUpgradeModal('nav', undefined, pending.interval);
      return;
    }

    if (pending?.type === 'add-link') {
      if (items.length < limit) {
        const nextNumber = items.length + 1;
        const newItem = createQrItem(
          `https://kodra.io/link-${String(nextNumber).padStart(2, '0')}`,
          items.length
        );
        setItems((prev) => [...prev, newItem]);
        setActiveIndex(items.length);
        if (nextUser.emailVerified) {
          void saveUserQrLink(nextUser.id, newItem).catch((err) => {
            console.error('Failed to save QR link:', err);
          });
        }
        showToast(`Signed in as ${shortName}. Added a new link slot.`);
      } else {
        showToast(`Signed in as ${shortName}.`);
        if (tier === 'free') {
          openUpgradeModal('limit');
        }
      }
      return;
    }

    if (pending?.type === 'export-single') {
      setAutoExportRequest({ id: Date.now(), type: 'single' });
      showToast(`Signed in as ${shortName}. Starting your download.`);
      return;
    }

    if (pending?.type === 'export-batch') {
      setAutoExportRequest({ id: Date.now(), type: 'batch' });
      showToast(`Signed in as ${shortName}. Preparing your ZIP archive.`);
      return;
    }

    if (action === 'signup') {
      showToast(
        nextUser.emailVerified
          ? `Account created. Welcome to KODRA, ${shortName}.`
          : `Account created, ${shortName}. Please verify your email to sync links to the cloud.`
      );
    } else if (action === 'google') {
      showToast(`Signed in with Google as ${shortName}.`);
    } else {
      showToast(`Welcome back, ${shortName}.`);
    }
  };

  const handleAddItem = () => {
    if (items.length >= limit) {
      if (tier === 'free') {
        openUpgradeModal('limit');
      }
      return;
    }
    const nextNumber = items.length + 1;
    const newItem = createQrItem(
      `https://kodra.io/link-${String(nextNumber).padStart(2, '0')}`,
      items.length
    );
    setItems((prev) => [...prev, newItem]);
    setActiveIndex(items.length);
    if (canPersistCloud && user) {
      void saveUserQrLink(user.id, newItem).catch((err) => {
        console.error('Failed to save QR link:', err);
      });
    }
  };

  const handleUpdateItem = (id: string, patch: Partial<QrItem>) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleCommitItem = (item: QrItem) => {
    if (!canPersistCloud || !user) return;
    void saveUserQrLink(user.id, item).catch((err) => {
      console.error('Failed to save edited QR link:', err);
    });
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) return;
    const removeIdx = items.findIndex((item) => item.id === id);
    if (removeIdx < 0) return;
    const nextLength = items.length - 1;
    setItems((prev) => prev.filter((item) => item.id !== id));
    setActiveIndex((prev) => {
      if (prev >= nextLength) return Math.max(0, nextLength - 1);
      if (removeIdx < prev) return Math.max(0, prev - 1);
      return prev;
    });
    if (canPersistCloud && user) {
      void deleteUserQrLink(user.id, id).catch((err) => {
        console.error('Failed to delete QR link:', err);
      });
    }
  };

  const handleReplaceQueue = (newItems: QrItem[]) => {
    const bounded = newItems.slice(0, limit);
    const previousIds = items.map((item) => item.id);
    setItems(bounded);
    setActiveIndex(0);
    if (canPersistCloud && user) {
      void replaceUserQrLinksBatch(user.id, bounded, previousIds).catch((err) => {
        console.error('Failed to sync bulk QR links:', err);
      });
    }
  };

  const handleStyleChange = (patch: Partial<QrStyleConfig>) => {
    setStyle((prev) => ({ ...prev, ...patch }));
  };

  const scrollToStudio = () => {
    const el = document.getElementById('studio');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        tier={tier}
        user={user}
        authReady={authReady}
        billingProfile={billingProfile}
        billingLoading={portalLoading}
        onOpenUpgrade={() => openUpgradeModal('nav')}
        onManageBilling={() => void handleManageBilling()}
        onOpenAuth={() => openAuthModal('nav', 'signin')}
        onResendVerification={handleResendVerification}
        onRefreshVerification={handleRefreshVerification}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        {/* Hero Header + Above-the-Fold QR Workbench */}
        <section id="studio" className="relative isolate scroll-mt-24 pt-7 sm:pt-9 pb-16 sm:pb-20 overflow-x-clip">
          {/* Quiet Luxury Architectural Alabaster Backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-0 top-0 h-[380px] sm:h-[460px] overflow-hidden z-0"
          >
            <EditorialImage
              src={heroAtelierImg}
              alt=""
              decorative
              priority
              tone="light"
              className="w-full h-full"
              imgClassName="opacity-[0.34] sm:opacity-[0.46] object-[20%_52%] sm:object-[68%_50%]"
            />
            <div className="absolute inset-0 bg-[#F6F6F3]/42 sm:bg-transparent" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#F6F6F3]/72 via-[#F6F6F3]/38 to-[#F6F6F3]" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#F6F6F3]/92 via-[#F6F6F3]/68 to-[#F6F6F3]/22" />
          </div>

          <div className="kodra-container relative z-10">
            {/* Editorial 12-col Hero */}
            <header className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-end pb-6 sm:pb-7 border-b border-[#D8D7CE]">
              <div className="lg:col-span-8 anim-hero">
                <p className="kodra-mono text-[11.5px] font-medium tracking-[0.06em] uppercase text-[#575B63]">
                  ENTERPRISE QR STUDIO · VECTOR PRECISION
                </p>
                <h1 className="kodra-h1 mt-3.5 max-w-[18ch]">
                  Turn links into sharp,{' '}
                  <span className="kodra-serif-accent">branded</span> QR codes.
                </h1>
              </div>

              <div className="lg:col-span-4 space-y-4 anim-hero-delay">
                <p className="text-[15px] leading-[1.65] text-[#575B63]">
                  Generate up to 3 QR codes free with custom geometry, or scale to 36 concurrent links with SVG vector export, brand logos, and full typography controls.
                </p>
                <div className="flex items-center justify-between pt-3 border-t border-[#E2E2DC]">
                  <span className="kodra-mono text-[11px] tracking-[0.05em] text-[#6C7078]">
                    ACTIVE CAPACITY
                  </span>
                  <span
                    className={`kodra-mono text-[12px] font-medium ${
                      tier === 'pro' ? 'text-[#7E5D2B]' : 'text-[#0D5C46]'
                    }`}
                  >
                    {formatCounter(items.length, tier === 'pro' ? PRO_LIMIT : FREE_LIMIT)} ·{' '}
                    {tier === 'pro' ? 'STUDIO PRO' : 'FREE'}
                  </span>
                </div>
              </div>
            </header>

            {/* Asymmetric 12-Col QR Workbench */}
            <div className="mt-7 sm:mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start anim-workbench">
              {/* Left Control Column */}
              <div className="order-2 lg:order-1 lg:col-span-7 space-y-6">
                <BatchQueuePanel
                  items={items}
                  activeIndex={activeIndex}
                  tier={tier}
                  isAuthenticated={isAuthenticated}
                  onSelectIndex={setActiveIndex}
                  onUpdateItem={handleUpdateItem}
                  onAddItem={handleAddItem}
                  onRemoveItem={handleRemoveItem}
                  onReplaceQueue={handleReplaceQueue}
                  onTriggerLimitUpgrade={() => openUpgradeModal('limit')}
                  onRequireAuth={() =>
                    openAuthModal('add-link', 'signin', { type: 'add-link' })
                  }
                  onCommitItem={handleCommitItem}
                />

                <CustomizationPanel
                  style={style}
                  tier={tier}
                  activeTab={activeTab}
                  onTabChange={setActiveTab}
                  onStyleChange={handleStyleChange}
                  onOpenUpgrade={() => openUpgradeModal('pro-feature')}
                />
              </div>

              {/* Right Sticky Live Preview & Export Stage */}
              <div className="order-1 lg:order-2 lg:col-span-5">
                <PreviewExportPanel
                  items={items}
                  activeIndex={activeIndex}
                  style={style}
                  tier={tier}
                  selectedFormat={selectedFormat}
                  isAuthenticated={isAuthenticated}
                  autoExportRequest={autoExportRequest}
                  onAutoExportHandled={() => setAutoExportRequest(null)}
                  onSelectIndex={setActiveIndex}
                  onFormatChange={setSelectedFormat}
                  onLockedFormatClick={(label) =>
                    openUpgradeModal('format', label)
                  }
                  onRequireAuth={(type) =>
                    openAuthModal('export', 'signin', {
                      type: type === 'batch' ? 'export-batch' : 'export-single',
                    })
                  }
                />
              </div>
            </div>
          </div>
        </section>

        <ShowcaseSections
          onStartDesigning={scrollToStudio}
          onSelectFree={scrollToStudio}
          onActivatePro={(interval) => openUpgradeModal('nav', undefined, interval)}
        />
      </main>

      <UpgradeModal
        open={upgradeOpen}
        reason={upgradeReason}
        lockedFormatLabel={lockedFormatLabel}
        tier={tier}
        initialBilling={upgradeBilling}
        isAuthenticated={isAuthenticated}
        emailVerified={Boolean(user?.emailVerified)}
        billingProfile={billingProfile}
        checkoutLoading={checkoutLoading || portalLoading}
        checkoutError={checkoutError}
        checkoutUrl={checkoutUrl}
        portalUrl={portalUrl}
        onClose={() => {
          setUpgradeOpen(false);
          setCheckoutError(null);
          setCheckoutUrl(null);
          setPortalUrl(null);
        }}
        onStartCheckout={(interval) => void handleStartCheckout(interval)}
        onManageBilling={() => void handleManageBilling()}
      />

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        reason={authReason}
        onClose={handleCloseAuth}
        onAuthenticated={handleAuthenticated}
      />

      <Toast
        message={toastMessage}
        onDismiss={() => setToastMessage(null)}
      />
    </div>
  );
}
