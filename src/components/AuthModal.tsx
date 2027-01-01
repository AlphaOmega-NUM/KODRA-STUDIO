import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  refreshAuthUser,
  requestPasswordReset,
  resendVerificationEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/authService';
import {
  hasValidPasswordLength,
  MIN_PASSWORD_LENGTH,
  validateResetForm,
  validateSignInForm,
  validateSignUpForm,
} from '../lib/authValidation';
import {
  AuthFieldErrors,
  AuthModalMode,
  AuthModalReason,
  AuthUser,
} from '../lib/types';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthModalMode;
  reason: AuthModalReason;
  onClose: () => void;
  onAuthenticated: (
    user: AuthUser,
    action: 'signin' | 'signup' | 'google'
  ) => void;
}

function GoogleMark() {
  return (
    <svg
      aria-hidden="true"
      className="w-4 h-4 shrink-0"
      viewBox="0 0 24 24"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function AuthModal({
  open,
  initialMode = 'signin',
  reason,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [shouldRender, setShouldRender] = useState(open);
  const [isClosing, setIsClosing] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errors, setErrors] = useState<AuthFieldErrors>({});
  const [submitting, setSubmitting] = useState<
    'none' | 'form' | 'google' | 'resend' | 'refresh'
  >('none');
  const [resetSentEmail, setResetSentEmail] = useState<string | null>(null);
  const [pendingVerifyUser, setPendingVerifyUser] = useState<AuthUser | null>(
    null
  );
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setShouldRender(true);
      setIsClosing(false);
      setMode(initialMode);
      setErrors({});
      setResetSentEmail(null);
      setPendingVerifyUser(null);
      setVerifyFeedback(null);
      setShowPassword(false);
      setShowConfirmPassword(false);
      setPassword('');
      setConfirmPassword('');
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
  }, [open, initialMode, shouldRender]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && submitting === 'none') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  if (!shouldRender) return null;

  const switchMode = (nextMode: AuthModalMode) => {
    setMode(nextMode);
    setErrors({});
    setResetSentEmail(null);
    setPendingVerifyUser(null);
    setVerifyFeedback(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const contextSubtitle = pendingVerifyUser
    ? 'We sent a verification link so your QR links can sync securely to the cloud.'
    : reason === 'export'
      ? 'Sign in or create a free KODRA account to download your QR codes and ZIP archives.'
      : reason === 'add-link'
        ? 'Sign in or create a free KODRA account to add more links to your queue.'
        : mode === 'signup'
          ? 'Create your workspace account to manage exports and sync your QR links.'
          : mode === 'reset'
            ? 'Enter your account email and we will send a password reset link.'
            : 'Sign in with Google or your email to export QR assets and sync your queue.';

  const heading = pendingVerifyUser
    ? 'Verify your email'
    : mode === 'signup'
      ? 'Create your account'
      : mode === 'reset'
        ? 'Reset your password'
        : 'Sign in to KODRA';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting !== 'none') return;

    if (mode === 'signin') {
      const validation = validateSignInForm({ email, password });
      if (Object.keys(validation).length > 0) {
        setErrors(validation);
        return;
      }
      setErrors({});
      setSubmitting('form');
      const result = await signInWithEmail({ email, password });
      setSubmitting('none');
      if (!result.ok || !result.data) {
        setErrors({ form: result.error || 'Unable to sign in.' });
        return;
      }
      onAuthenticated(result.data, 'signin');
      return;
    }

    if (mode === 'signup') {
      const validation = validateSignUpForm({
        name,
        email,
        password,
        confirmPassword,
      });
      if (Object.keys(validation).length > 0) {
        setErrors(validation);
        return;
      }
      setErrors({});
      setSubmitting('form');
      const result = await signUpWithEmail({ name, email, password });
      setSubmitting('none');
      if (!result.ok || !result.data) {
        setErrors({ form: result.error || 'Unable to create account.' });
        return;
      }
      if (!result.data.emailVerified) {
        setPendingVerifyUser(result.data);
        return;
      }
      onAuthenticated(result.data, 'signup');
      return;
    }

    const validation = validateResetForm({ email });
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    setErrors({});
    setSubmitting('form');
    const result = await requestPasswordReset(email);
    setSubmitting('none');
    if (result.ok && result.data) {
      setResetSentEmail(result.data.email);
    } else {
      setErrors({ form: result.error || 'Unable to send password reset email.' });
    }
  };

  const handleGoogleContinue = async () => {
    if (submitting !== 'none') return;
    setErrors({});
    setSubmitting('google');
    const result = await signInWithGoogle();
    setSubmitting('none');
    if (!result.ok || !result.data) {
      setErrors({ form: result.error || 'Unable to sign in with Google.' });
      return;
    }
    onAuthenticated(result.data, 'google');
  };

  const handleResendVerify = async () => {
    if (submitting !== 'none') return;
    setVerifyFeedback(null);
    setErrors({});
    setSubmitting('resend');
    const result = await resendVerificationEmail();
    setSubmitting('none');
    if (result.ok && result.data) {
      setVerifyFeedback(`Verification link resent to ${result.data.email}.`);
    } else {
      setErrors({ form: result.error || 'Unable to resend verification email.' });
    }
  };

  const handleCheckVerified = async () => {
    if (submitting !== 'none' || !pendingVerifyUser) return;
    setVerifyFeedback(null);
    setErrors({});
    setSubmitting('refresh');
    const result = await refreshAuthUser();
    setSubmitting('none');
    if (!result.ok || !result.data) {
      setErrors({ form: result.error || 'Unable to check verification status.' });
      return;
    }
    if (result.data.emailVerified) {
      onAuthenticated(result.data, 'signup');
      return;
    }
    setVerifyFeedback('Email not verified yet. Please click the link in your inbox first.');
  };

  const passwordLongEnough = hasValidPasswordLength(password);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111214]/52 overflow-y-auto ${
        isClosing ? 'anim-modal-backdrop-out' : 'anim-modal-backdrop'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && submitting === 'none') onClose();
      }}
    >
      <div
        className={`kodra-card-obsidian isolate w-full max-w-[460px] p-6 sm:p-8 relative my-auto ${
          isClosing ? 'anim-modal-card-out' : 'anim-modal-card'
        }`}
      >
        {/* Subtle Champagne Bronze Ambient Rim Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(212,177,118,0.25)_0%,rgba(156,117,59,0.09)_40%,transparent_72%)] anim-modal-glow z-0"
        />

        <div className="relative z-10">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="absolute -top-2 -right-2 w-9 h-9 rounded-[8px] flex items-center justify-center text-[#A9AEB8] hover:text-white hover:bg-white/10 transition-all duration-200 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <p
            className="kodra-mono text-[11px] font-medium tracking-[0.06em] uppercase text-[#E5C996] anim-modal-item"
            style={{ animationDelay: '40ms' }}
          >
            KODRA Account
            {reason === 'export' && !pendingVerifyUser && (
              <span className="text-[#C2C6CE]"> · Export Access</span>
            )}
            {reason === 'add-link' && !pendingVerifyUser && (
              <span className="text-[#C2C6CE]"> · Queue Access</span>
            )}
          </p>

          <h2
            id="auth-modal-title"
            className="mt-2.5 text-[1.5rem] sm:text-[1.7rem] font-semibold leading-tight tracking-[-0.025em] text-white anim-modal-item"
            style={{ animationDelay: '75ms' }}
          >
            {heading}
          </h2>
          <p
            className="mt-2 text-[14px] leading-relaxed text-[#C2C6CE] anim-modal-item"
            style={{ animationDelay: '105ms' }}
          >
            {contextSubtitle}
          </p>

          {/* Post-Signup Email Verification Step */}
          {pendingVerifyUser ? (
            <div className="mt-6 space-y-3.5 anim-tab-blur">
              <div className="rounded-[12px] bg-[#0D5C46]/25 border border-[#4E9B84]/40 p-4 flex items-start gap-3">
                <MailCheck
                  className="w-4 h-4 mt-0.5 shrink-0 text-[#86D7BC]"
                  strokeWidth={1.9}
                />
                <div className="text-[13.5px] leading-relaxed text-[#E4E7EC]">
                  <p className="font-medium text-white">Check your inbox</p>
                  <p className="mt-1 text-[#C2C6CE]">
                    Open the link sent to{' '}
                    <span className="text-white font-medium">
                      {pendingVerifyUser.email}
                    </span>{' '}
                    to activate cloud sync.
                  </p>
                </div>
              </div>

              {errors.form && (
                <div
                  role="alert"
                  className="rounded-[10px] bg-[#B83A2D]/18 border border-[#E07C72]/40 px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[#F9C6C0]"
                >
                  <AlertCircle
                    className="w-4 h-4 mt-0.5 shrink-0 text-[#F29B92]"
                    strokeWidth={1.75}
                  />
                  <span>{errors.form}</span>
                </div>
              )}

              {verifyFeedback && (
                <p
                  role="status"
                  className="text-[12.5px] text-[#86D7BC] px-1"
                >
                  {verifyFeedback}
                </p>
              )}

              <button
                type="button"
                disabled={submitting !== 'none'}
                onClick={handleCheckVerified}
                className="kodra-btn kodra-btn-pro w-full"
              >
                {submitting === 'refresh' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                    Checking status...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
                    I&apos;ve verified my email
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={submitting !== 'none'}
                  onClick={handleResendVerify}
                  className="kodra-btn bg-white/8 text-white border border-white/14 hover:bg-white/14 !text-[13px]"
                >
                  {submitting === 'resend' ? 'Sending...' : 'Resend email'}
                </button>
                <button
                  type="button"
                  onClick={() => onAuthenticated(pendingVerifyUser, 'signup')}
                  className="kodra-btn bg-white/8 text-[#E4E7EC] border border-white/14 hover:bg-white/14 !text-[13px]"
                >
                  Continue for now
                </button>
              </div>
            </div>
          ) : mode === 'reset' && resetSentEmail ? (
            <div className="mt-6 space-y-4 anim-tab-blur">
              <div className="rounded-[12px] bg-[#0D5C46]/25 border border-[#4E9B84]/40 p-4 flex items-start gap-3">
                <Check
                  className="w-4 h-4 mt-0.5 shrink-0 text-[#86D7BC]"
                  strokeWidth={2}
                />
                <div className="text-[13.5px] leading-relaxed text-[#E4E7EC]">
                  <p className="font-medium text-white">Reset email sent</p>
                  <p className="mt-1 text-[#C2C6CE]">
                    If an account exists for{' '}
                    <span className="text-white font-medium">{resetSentEmail}</span>,
                    check your inbox for password reset instructions.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="kodra-btn w-full bg-white text-[#111214] border border-white hover:bg-[#EEEEE9]"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
                Back to Sign In
              </button>
            </div>
          ) : (
            <>
              {/* Segmented Switch between Sign In & Create Account */}
              {mode !== 'reset' && (
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="relative mt-5 p-1 rounded-[10px] bg-white/8 border border-white/10 grid grid-cols-2 items-center anim-modal-item"
                  style={{ animationDelay: '135ms' }}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-[7px] bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      transform:
                        mode === 'signup' ? 'translateX(100%)' : 'translateX(0%)',
                    }}
                  />
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signin'}
                    onClick={() => switchMode('signin')}
                    className={`relative z-10 py-2 px-3 rounded-[7px] text-[13px] font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                      mode === 'signin'
                        ? 'text-[#111214]'
                        : 'text-[#C2C6CE] hover:text-white'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signup'}
                    onClick={() => switchMode('signup')}
                    className={`relative z-10 py-2 px-3 rounded-[7px] text-[13px] font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                      mode === 'signup'
                        ? 'text-[#111214]'
                        : 'text-[#C2C6CE] hover:text-white'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              )}

              {/* Primary Real Google Sign-In Button */}
              {mode !== 'reset' && (
                <div
                  className="mt-5 space-y-4 anim-modal-item"
                  style={{ animationDelay: '165ms' }}
                >
                  <button
                    type="button"
                    onClick={handleGoogleContinue}
                    disabled={submitting !== 'none'}
                    className="kodra-btn w-full bg-white text-[#111214] border border-white/90 hover:bg-[#EEEEE9]"
                  >
                    {submitting === 'google' ? (
                      <>
                        <Loader2
                          className="w-4 h-4 animate-spin text-[#111214]"
                          strokeWidth={1.75}
                        />
                        Signing in with Google...
                      </>
                    ) : (
                      <>
                        <GoogleMark />
                        Continue with Google
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-white/10" />
                    <span className="kodra-mono text-[10.5px] tracking-[0.06em] uppercase text-[#9AA0AC]">
                      or with email
                    </span>
                    <div className="flex-1 h-px bg-white/10" />
                  </div>
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                noValidate
                className={`${mode === 'reset' ? 'mt-5' : 'mt-4'} space-y-3.5 anim-tab-blur`}
                key={mode}
              >
                {errors.form && (
                  <div
                    role="alert"
                    className="rounded-[10px] bg-[#B83A2D]/18 border border-[#E07C72]/40 px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[#F9C6C0]"
                  >
                    <AlertCircle
                      className="w-4 h-4 mt-0.5 shrink-0 text-[#F29B92]"
                      strokeWidth={1.75}
                    />
                    <span>{errors.form}</span>
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-full-name"
                      className="block text-[12.5px] font-medium text-[#E4E7EC] mb-1.5"
                    >
                      Full name
                    </label>
                    <input
                      id="auth-full-name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (errors.name)
                          setErrors((prev) => ({ ...prev, name: undefined }));
                      }}
                      placeholder="Your full name"
                      className={`w-full min-h-[44px] px-3.5 rounded-[8px] bg-white/[0.06] border text-[14px] text-white placeholder:text-[#8E94A0] transition-colors ${
                        errors.name
                          ? 'border-[#F29B92] focus:border-[#F29B92]'
                          : 'border-white/14 focus:border-[#D4B176]'
                      }`}
                    />
                    {errors.name && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#F29B92]">
                        <AlertCircle
                          className="w-3.5 h-3.5 shrink-0"
                          strokeWidth={1.75}
                        />
                        <span>{errors.name}</span>
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-[12.5px] font-medium text-[#E4E7EC] mb-1.5"
                  >
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email || errors.form) {
                        setErrors((prev) => ({
                          ...prev,
                          email: undefined,
                          form: undefined,
                        }));
                      }
                    }}
                    placeholder="you@brand.com"
                    className={`w-full min-h-[44px] px-3.5 rounded-[8px] bg-white/[0.06] border text-[14px] text-white placeholder:text-[#8E94A0] transition-colors ${
                      errors.email
                        ? 'border-[#F29B92] focus:border-[#F29B92]'
                        : 'border-white/14 focus:border-[#D4B176]'
                    }`}
                  />
                  {errors.email && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#F29B92]">
                      <AlertCircle
                        className="w-3.5 h-3.5 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>{errors.email}</span>
                    </p>
                  )}
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="text-[12.5px] font-medium text-[#E4E7EC]"
                      >
                        Password
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => switchMode('reset')}
                          className="text-[12px] font-medium text-[#E5C996] hover:text-white transition-colors cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={
                          mode === 'signup' ? 'new-password' : 'current-password'
                        }
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (errors.password || errors.form) {
                            setErrors((prev) => ({
                              ...prev,
                              password: undefined,
                              form: undefined,
                            }));
                          }
                        }}
                        placeholder={
                          mode === 'signup'
                            ? 'At least 8 characters'
                            : 'Enter your password'
                        }
                        className={`w-full min-h-[44px] pl-3.5 pr-11 rounded-[8px] bg-white/[0.06] border text-[14px] text-white placeholder:text-[#8E94A0] transition-colors ${
                          errors.password
                            ? 'border-[#F29B92] focus:border-[#F29B92]'
                            : 'border-white/14 focus:border-[#D4B176]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[6px] flex items-center justify-center text-[#A9AEB8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" strokeWidth={1.6} />
                        ) : (
                          <Eye className="w-4 h-4" strokeWidth={1.6} />
                        )}
                      </button>
                    </div>
                    {mode === 'signup' && (
                      <p
                        className={`mt-1.5 flex items-center gap-1.5 text-[12px] ${
                          passwordLongEnough ? 'text-[#86D7BC]' : 'text-[#A9AEB8]'
                        }`}
                      >
                        <Check
                          className={`w-3.5 h-3.5 shrink-0 ${
                            passwordLongEnough ? 'opacity-100' : 'opacity-35'
                          }`}
                          strokeWidth={1.9}
                        />
                        <span>At least {MIN_PASSWORD_LENGTH} characters</span>
                      </p>
                    )}
                    {errors.password && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#F29B92]">
                        <AlertCircle
                          className="w-3.5 h-3.5 shrink-0"
                          strokeWidth={1.75}
                        />
                        <span>{errors.password}</span>
                      </p>
                    )}
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-[12.5px] font-medium text-[#E4E7EC] mb-1.5"
                    >
                      Confirm password
                    </label>
                    <div className="relative">
                      <input
                        id="auth-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (errors.confirmPassword) {
                            setErrors((prev) => ({
                              ...prev,
                              confirmPassword: undefined,
                            }));
                          }
                        }}
                        placeholder="Re-enter your password"
                        className={`w-full min-h-[44px] pl-3.5 pr-11 rounded-[8px] bg-white/[0.06] border text-[14px] text-white placeholder:text-[#8E94A0] transition-colors ${
                          errors.confirmPassword
                            ? 'border-[#F29B92] focus:border-[#F29B92]'
                            : 'border-white/14 focus:border-[#D4B176]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword
                            ? 'Hide confirm password'
                            : 'Show confirm password'
                        }
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[6px] flex items-center justify-center text-[#A9AEB8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" strokeWidth={1.6} />
                        ) : (
                          <Eye className="w-4 h-4" strokeWidth={1.6} />
                        )}
                      </button>
                    </div>
                    {errors.confirmPassword && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#F29B92]">
                        <AlertCircle
                          className="w-3.5 h-3.5 shrink-0"
                          strokeWidth={1.75}
                        />
                        <span>{errors.confirmPassword}</span>
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting !== 'none'}
                  className="kodra-btn kodra-btn-pro w-full !mt-5"
                >
                  {submitting === 'form' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                      {mode === 'signup'
                        ? 'Creating account...'
                        : mode === 'reset'
                          ? 'Sending reset link...'
                          : 'Signing in...'}
                    </>
                  ) : mode === 'signup' ? (
                    <>
                      Create Account
                      <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                    </>
                  ) : mode === 'reset' ? (
                    <>
                      Send Reset Link
                      <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                    </>
                  ) : (
                    <>
                      Sign In
                      <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                    </>
                  )}
                </button>

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="kodra-btn w-full bg-white/8 text-white border border-white/14 hover:bg-white/14"
                  >
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.6} />
                    Back to Sign In
                  </button>
                )}
              </form>
            </>
          )}

          <p className="mt-5 pt-4 border-t border-white/10 text-center text-[11.5px] leading-relaxed text-[#9AA0AC]">
            Secured with Firebase Authentication and private cloud sync.
          </p>
        </div>
      </div>
    </div>
  );
}
