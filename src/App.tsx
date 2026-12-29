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
  | null;

export default function App() {
  const [tier, setTier] = useState<PlanTier>('free');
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
  const [lockedFormatLabel, setLockedFormatLabel] = useState<string>();

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const limit = getPlanLimit(tier);
  const isAuthenticated = user !== null;
  const canPersistCloud = Boolean(user && user.emailVerified);

  // Subscribe to Firebase Authentication state changes
  useEffect(() => {
    const unsubscribe = subscribeToAuthState((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load saved QR links from Firestore once per signed-in verified user
  const loadedUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (!authReady) return;
    if (!user || !user.emailVerified) {
      loadedUidRef.current = null;
      return;
    }
    if (loadedUidRef.current === user.id) return;
    loadedUidRef.current = user.id;

    let cancelled = false;
    void loadUserQrLinks(user.id)
      .then((cloudItems) => {
        if (cancelled) return;
        if (cloudItems.length > 0) {
          setItems(cloudItems);
          setActiveIndex(0);
          if (cloudItems.length > FREE_LIMIT) {
            setTier('pro');
          }
        }
      })
      .catch((error) => {
        console.error('Failed to load saved QR links:', error);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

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
          loadedUidRef.current = null;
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
        loadedUidRef.current = null;
        setUser(null);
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

  const handleTierChange = (nextTier: PlanTier) => {
    setTier(nextTier);
    if (nextTier === 'free') {
      const isFreeFmt = FREE_EXPORT_FORMATS.some((f) => f.id === selectedFormat);
      if (!isFreeFmt) {
        setSelectedFormat('png');
      }
      if (items.length > FREE_LIMIT) {
        setItems((prev) => prev.slice(0, FREE_LIMIT));
        setActiveIndex((prev) => Math.min(prev, FREE_LIMIT - 1));
      }
    }
  };

  const openUpgradeModal = (reason: UpgradeReason, formatLabel?: string) => {
    setUpgradeReason(reason);
    setLockedFormatLabel(formatLabel);
    setUpgradeOpen(true);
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
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (activeIndex >= items.length - 1) {
      setActiveIndex(Math.max(0, items.length - 2));
    } else if (removeIdx >= 0 && removeIdx < activeIndex) {
      setActiveIndex((prev) => Math.max(0, prev - 1));
    }
    if (canPersistCloud && user) {
      void deleteUserQrLink(user.id, id).catch((err) => {
        console.error('Failed to delete QR link:', err);
      });
    }
  };

  const handleReplaceQueue = (newItems: QrItem[]) => {
    const previousIds = items.map((item) => item.id);
    setItems(newItems);
    setActiveIndex(0);
    if (canPersistCloud && user) {
      void replaceUserQrLinksBatch(user.id, newItems, previousIds).catch((err) => {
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
        onTierChange={handleTierChange}
        onOpenUpgrade={() => openUpgradeModal('nav')}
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
                  onActivatePreviewPro={() => handleTierChange('pro')}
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
          onSelectFree={() => {
            handleTierChange('free');
            scrollToStudio();
          }}
          onActivatePro={() => {
            handleTierChange('pro');
            scrollToStudio();
          }}
        />
      </main>

      <UpgradeModal
        open={upgradeOpen}
        reason={upgradeReason}
        lockedFormatLabel={lockedFormatLabel}
        tier={tier}
        onClose={() => setUpgradeOpen(false)}
        onActivatePreviewPro={() => handleTierChange('pro')}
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
