import React, { useEffect, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Moon,
  Palette,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Ticket,
} from 'lucide-react';
import { auth, googleAuthProvider } from '../lib/firebase';
import { api, setSessionToken } from '../services/api';
import { HERO_BANNER_SRC } from '../lib/media';
import { ALL_THEME_IDS, THEMES } from '../lib/themes';
import { BrandMark } from './BrandMark';
import { EASE_SMOOTH } from './MotionPrimitives';
import { PasswordRecoveryStatus, PlatformSettings, ThemePresetId, User } from '../types';

interface AuthGateProps {
  settings?: PlatformSettings;
  activePreset?: ThemePresetId;
  colorMode?: 'dark' | 'light';
  onQuickThemeChange?: (preset: ThemePresetId, mode: 'dark' | 'light') => void;
  onAuthenticated: (user: User) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

type AuthMode = 'login' | 'register' | 'forgot';
type ResetStep = 'request' | 'pending' | 'approved';

export const AuthGate: React.FC<AuthGateProps> = ({
  settings,
  activePreset = 'dynamic-original',
  colorMode = 'dark',
  onQuickThemeChange,
  onAuthenticated,
  onToast,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [themeBarOpen, setThemeBarOpen] = useState(false);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Registration state
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Admin-approved forgot / reset password state
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetStep, setResetStep] = useState<ResetStep>('request');
  const [recoveryRequestId, setRecoveryRequestId] = useState('');
  const [requesterKey, setRequesterKey] = useState('');
  const [recoveryStatus, setRecoveryStatus] = useState<PasswordRecoveryStatus>('pending');
  const [recoveryNote, setRecoveryNote] = useState('');
  const [approvalCode, setApprovalCode] = useState('');
  const [showManualCodeInput, setShowManualCodeInput] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  useEffect(() => {
    if (mode !== 'forgot' || resetStep !== 'pending' || !recoveryRequestId || !requesterKey) {
      return;
    }

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await api.getForgotPasswordStatus(recoveryRequestId, requesterKey);
        if (cancelled) return;
        setRecoveryStatus(res.status);
        if (res.reviewNote) setRecoveryNote(res.reviewNote);
        if (res.status === 'approved') {
          setResetStep('approved');
          onToast('success', 'Administrator approved your password reset! Create your new password below.');
        }
      } catch {
        // ignore transient polling failure
      }
    };

    const timer = window.setInterval(poll, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [mode, resetStep, recoveryRequestId, requesterKey, onToast]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.login({ identifier: loginIdentifier, password: loginPassword });
      setSessionToken(res.token);
      onToast('success', `Welcome back, ${res.user.fullName}`);
      onAuthenticated(res.user);
    } catch (err: any) {
      onToast('error', err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      onToast('error', 'Password and password confirmation must match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.register({
        fullName,
        username,
        email,
        phone,
        password,
        confirmPassword,
      });
      setSessionToken(res.token);
      onToast(
        'success',
        `Account created! Welcome to ${settings?.platformName || 'Dynamic Atelier'}, ${res.user.fullName}.`
      );
      onAuthenticated(res.user);
    } catch (err: any) {
      onToast('error', err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      const res = await api.loginWithGoogle(idToken);
      setSessionToken(res.token);
      onToast('success', `Signed in as ${res.user.fullName}`);
      onAuthenticated(res.user);
    } catch (err: any) {
      onToast('error', err.message || 'Google Sign-In could not be completed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckRecoveryNow = async () => {
    if (!recoveryRequestId || !requesterKey) return;
    setLoading(true);
    try {
      const res = await api.getForgotPasswordStatus(recoveryRequestId, requesterKey);
      setRecoveryStatus(res.status);
      setRecoveryNote(res.reviewNote || '');
      if (res.status === 'approved') {
        setResetStep('approved');
        onToast('success', 'Approved! You can now create a new password.');
      } else if (res.status === 'rejected') {
        onToast('error', res.reviewNote || 'Request was rejected by administrator.');
      } else {
        onToast('info', 'Still awaiting administrator approval.');
      }
    } catch (err: any) {
      onToast('error', err.message || 'Could not check approval status.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (resetStep === 'request') {
        const res = await api.forgotPassword(resetIdentifier);
        setRecoveryRequestId(res.requestId);
        setRequesterKey(res.requesterKey);
        setRecoveryStatus(res.status);
        setRecoveryNote('');
        setResetStep('pending');
        onToast('info', res.message);
      } else if (resetStep === 'approved' || (showManualCodeInput && approvalCode.trim().length >= 6)) {
        if (newPassword !== confirmNewPassword) {
          onToast('error', 'New passwords do not match.');
          setLoading(false);
          return;
        }
        const res = await api.resetPassword({
          requestId: !showManualCodeInput && recoveryRequestId ? recoveryRequestId : undefined,
          requesterKey: !showManualCodeInput && requesterKey ? requesterKey : undefined,
          identifier: resetIdentifier,
          code: approvalCode.trim() || undefined,
          newPassword,
          confirmPassword: confirmNewPassword,
        });
        onToast('success', res.message);
        setMode('login');
        setLoginIdentifier(resetIdentifier);
        setResetStep('request');
        setRecoveryRequestId('');
        setRequesterKey('');
        setApprovalCode('');
        setShowManualCodeInput(false);
        setNewPassword('');
        setConfirmNewPassword('');
      }
    } catch (err: any) {
      onToast('error', err.message || 'Password recovery action failed.');
    } finally {
      setLoading(false);
    }
  };

  const platformTitle = settings?.platformName || 'Dynamic Atelier';
  const enabledThemes: ThemePresetId[] =
    Array.isArray(settings?.enabledThemes) && settings.enabledThemes.length > 0
      ? settings.enabledThemes
      : ALL_THEME_IDS;

  return (
    <div className="min-h-[100dvh] de-canvas grid lg:grid-cols-12 relative overflow-hidden">
      {/* Left Architectural Showcase Column */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-10 xl:p-14 overflow-hidden border-r border-[var(--surface-border)] bg-[#09090B] text-zinc-100">
        <img
          src={HERO_BANNER_SRC}
          alt={`${platformTitle} Main Stage`}
          className="absolute inset-0 w-full h-full object-cover opacity-50 scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/60 to-[#09090B]/35" />
        <div
          className="absolute inset-0 pointer-events-none animate-ambient-drift"
          style={{
            background:
              'radial-gradient(circle at 18% 22%, var(--accent-glow), transparent 55%), radial-gradient(circle at 82% 78%, var(--accent-soft), transparent 55%)',
          }}
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <BrandMark
            size="lg"
            showSubtext
            logoUrl={settings?.brandLogoUrl}
            platformName={platformTitle}
          />
          <span className="text-xs font-mono uppercase tracking-[0.22em] text-zinc-300">
            SEASON 2026
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_SMOOTH }}
          className="relative z-10 max-w-2xl space-y-7"
        >
          <p className="text-xs font-mono uppercase tracking-[0.24em] de-text-accent">
            CURATED EXPERIENCES · DIGITAL PASSES · TEAM DYNAMIC
          </p>
          <h1 className="font-display text-4xl xl:text-6xl font-extrabold tracking-tight text-white leading-[0.98] text-balance">
            Live culture, concerts, and summits in one stage.
          </h1>
          <p className="text-base text-zinc-300 leading-relaxed max-w-lg">
            Discover curated festivals, tech gatherings, and creative showcases. Reserve consolidated passes, unlock verified QR entry, and share community memories.
          </p>

          <div className="grid grid-cols-3 gap-5 pt-6 border-t border-white/15">
            <div>
              <div className="flex items-center gap-1.5 de-text-accent text-xs font-semibold mb-1.5">
                <Ticket className="w-4 h-4" />
                Digital Gate Passes
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Signed QR passes with instant PNG and PDF exports.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 de-text-accent text-xs font-semibold mb-1.5">
                <ShieldCheck className="w-4 h-4" />
                Verified Transfers
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Telebirr, CBE, and bank proof approval in real time.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 de-text-accent text-xs font-semibold mb-1.5">
                <Sparkles className="w-4 h-4" />
                Attendee Reels
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Share photos and clips across every live experience.
              </p>
            </div>
          </div>
        </motion.div>

        <div className="relative z-10 flex items-center justify-between text-xs text-zinc-400">
          <span>© 2026 TEAM DYNAMIC · {platformTitle}</span>
          <span className="font-mono uppercase tracking-wider text-[11px] de-text-accent">
            {THEMES[activePreset]?.name}
          </span>
        </div>
      </div>

      {/* Right Authentication Form Column */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-6 py-8 sm:px-10 md:px-14 de-canvas de-hero-mesh relative">
        {/* Top Row: Mobile Brand + Live Theme Switcher */}
        <div className="flex items-center justify-between gap-3">
          <div className="lg:hidden">
            <BrandMark
              size="md"
              showSubtext
              logoUrl={settings?.brandLogoUrl}
              platformName={platformTitle}
            />
          </div>
          <div className="hidden lg:block" />

          {onQuickThemeChange && (
            <div className="flex items-center gap-2 relative">
              <button
                type="button"
                onClick={() =>
                  onQuickThemeChange(activePreset, colorMode === 'dark' ? 'light' : 'dark')
                }
                className="w-10 h-10 rounded-xl border de-surface flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)]"
                aria-label="Toggle color mode"
              >
                {colorMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setThemeBarOpen((v) => !v)}
                className="h-10 px-3 rounded-xl border de-surface text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
              >
                <Palette className="w-3.5 h-3.5 de-text-accent" />
                <span className="hidden sm:inline">{THEMES[activePreset]?.name}</span>
              </button>

              {themeBarOpen && (
                <div className="absolute right-0 top-12 z-30 w-64 rounded-2xl border de-modal p-3 space-y-1.5 animate-modal-reveal">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] px-1 pb-1">
                    Preview Atmosphere
                  </div>
                  {enabledThemes.map((id) => {
                    const def = THEMES[id];
                    const selected = activePreset === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          onQuickThemeChange(id, colorMode);
                          setThemeBarOpen(false);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between ${
                          selected
                            ? 'de-bg-accent'
                            : 'hover:bg-[var(--surface-subtle)] text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full border border-white/30"
                            style={{ backgroundColor: def.dark.accent }}
                          />
                          {def.name}
                        </span>
                        <span className="text-[10px] font-mono opacity-75">{def.badge}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center Form */}
        <div className="w-full max-w-md mx-auto py-8 space-y-6">
          {mode !== 'login' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setResetStep('request');
                setShowManualCodeInput(false);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </button>
          )}

          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">
              {mode === 'login' && 'Welcome back'}
              {mode === 'register' && 'Join the stage'}
              {mode === 'forgot' && 'Password Recovery'}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {mode === 'login' &&
                'Sign in to discover upcoming events, access your QR passes, and share moments.'}
              {mode === 'register' &&
                'Create your member profile to reserve passes and connect with attendees.'}
              {mode === 'forgot' &&
                (resetStep === 'request'
                  ? 'Submit a password reset request for administrator approval.'
                  : resetStep === 'pending'
                    ? 'Once an administrator approves your request, this screen automatically unlocks password creation.'
                    : 'Administrator approval confirmed. Create your new password below.')}
            </p>
          </div>

          {mode !== 'forgot' && (
            <div className="relative grid grid-cols-2 p-1 rounded-2xl de-surface-subtle border">
              {(['login', 'register'] as const).map((tabId) => {
                const active = mode === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => setMode(tabId)}
                    className={`relative min-h-[44px] rounded-xl text-sm font-semibold whitespace-nowrap transition-colors z-10 ${
                      active
                        ? 'text-[var(--accent-foreground)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="auth-mode-pill"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-xl de-bg-accent -z-10 shadow-sm"
                      />
                    )}
                    {tabId === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                );
              })}
            </div>
          )}

          <AnimatePresence mode="wait">
            {mode === 'login' && (
              <motion.form
                key="login"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: EASE_SMOOTH }}
                onSubmit={handleLogin}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Email or Username
                  </label>
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="you@example.com or @username"
                    className="w-full h-12 px-4 rounded-xl de-input border text-sm"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setResetStep('request');
                        setResetIdentifier(loginIdentifier);
                      }}
                      className="text-xs font-semibold de-text-accent hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-12 pl-4 pr-12 rounded-xl de-input border text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 rounded-xl de-bg-accent disabled:opacity-50 font-semibold text-sm flex items-center justify-center gap-2 whitespace-nowrap shadow-sm"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="relative py-2">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[var(--surface-border)]" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="px-3 bg-[var(--surface-canvas)] text-[var(--text-muted)]">
                      Or continue with
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full h-12 rounded-xl de-surface border hover:border-[var(--accent)] font-medium text-sm flex items-center justify-center gap-2.5 whitespace-nowrap"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
                    />
                  </svg>
                  Sign in with Google
                </button>
              </motion.form>
            )}

            {mode === 'register' && (
              <motion.form
                key="register"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: EASE_SMOOTH }}
                onSubmit={handleRegister}
                className="space-y-3.5"
              >
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Abebe Kebede"
                      className="w-full h-11 px-3.5 rounded-xl de-input border text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="abebe_k"
                      className="w-full h-11 px-3.5 rounded-xl de-input border text-sm"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 px-3.5 rounded-xl de-input border text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+251 911 000 000"
                      className="w-full h-11 px-3.5 rounded-xl de-input border text-sm"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Password
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 8 characters"
                      className="w-full h-11 px-3.5 rounded-xl de-input border text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Confirm Password
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full h-11 px-3.5 rounded-xl de-input border text-sm"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPassword}
                    onChange={(e) => setShowPassword(e.target.checked)}
                    className="rounded accent-[var(--accent)]"
                  />
                  Show passwords
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 rounded-xl de-bg-accent disabled:opacity-50 font-semibold text-sm flex items-center justify-center gap-2 whitespace-nowrap shadow-sm"
                >
                  {loading ? 'Creating account...' : 'Create Account'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.form>
            )}

            {mode === 'forgot' && (
              <motion.form
                key="forgot"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: EASE_SMOOTH }}
                onSubmit={handleForgotSubmit}
                className="space-y-4"
              >
                {resetStep === 'request' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                        Email or Username
                      </label>
                      <input
                        type="text"
                        required
                        value={resetIdentifier}
                        onChange={(e) => setResetIdentifier(e.target.value)}
                        placeholder="Enter your account email or username"
                        className="w-full h-12 px-4 rounded-xl de-input border text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-12 rounded-xl de-bg-accent disabled:opacity-50 font-semibold text-sm flex items-center justify-center gap-2"
                    >
                      <KeyRound className="w-4 h-4" />
                      {loading ? 'Sending request...' : 'Request Admin Approval'}
                    </button>
                  </>
                )}

                {resetStep === 'pending' && (
                  <div className="space-y-4">
                    <div
                      className={`p-4 rounded-2xl border space-y-2.5 ${
                        recoveryStatus === 'rejected'
                          ? 'bg-red-500/10 border-red-500/40'
                          : 'de-surface-subtle'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {recoveryStatus === 'rejected' ? (
                          <ShieldAlert className="w-5 h-5 text-red-500 shrink-0" />
                        ) : (
                          <Clock className="w-5 h-5 de-text-accent shrink-0" />
                        )}
                        <div>
                          <div className="text-sm font-bold">
                            {recoveryStatus === 'rejected'
                              ? 'Recovery Request Rejected'
                              : 'Waiting for Administrator Approval'}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            Account: <span className="font-mono font-semibold">{resetIdentifier}</span>
                          </div>
                        </div>
                      </div>

                      {recoveryNote ? (
                        <p className="text-xs text-[var(--text-secondary)]">{recoveryNote}</p>
                      ) : (
                        <p className="text-xs text-[var(--text-secondary)]">
                          An administrator has been notified. Keep this screen open to unlock password reset automatically.
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={handleCheckRecoveryNow}
                          className="min-h-[38px] px-3.5 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                          Check Approval Now
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowManualCodeInput((v) => !v)}
                          className="min-h-[38px] px-3.5 rounded-xl de-surface border text-xs font-semibold"
                        >
                          {showManualCodeInput ? 'Hide Code Entry' : 'Have an Admin Code?'}
                        </button>
                      </div>
                    </div>

                    {showManualCodeInput && (
                      <div className="p-4 rounded-2xl border de-surface space-y-3">
                        <div>
                          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                            6-Digit Admin Approval Code
                          </label>
                          <input
                            type="text"
                            required
                            value={approvalCode}
                            onChange={(e) => setApprovalCode(e.target.value)}
                            placeholder="123456"
                            className="w-full h-11 px-4 rounded-xl de-input border font-mono text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                            New Password
                          </label>
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            className="w-full h-11 px-4 rounded-xl de-input border text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                            Confirm New Password
                          </label>
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={confirmNewPassword}
                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                            placeholder="Repeat new password"
                            className="w-full h-11 px-4 rounded-xl de-input border text-sm"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full h-11 rounded-xl de-bg-accent font-semibold text-sm"
                        >
                          {loading ? 'Updating Password...' : 'Create New Password'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {resetStep === 'approved' && (
                  <>
                    <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-xs flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-emerald-500">Approved by Administrator</div>
                        <p className="text-[var(--text-secondary)] mt-0.5">
                          You are authorized to set a new password for{' '}
                          <span className="font-mono">{resetIdentifier}</span>.
                        </p>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                        New Password
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full h-11 px-4 rounded-xl de-input border text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                        Confirm New Password
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Repeat new password"
                        className="w-full h-11 px-4 rounded-xl de-input border text-sm"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showPassword}
                        onChange={(e) => setShowPassword(e.target.checked)}
                        className="rounded accent-[var(--accent)]"
                      />
                      Show passwords
                    </label>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-12 rounded-xl de-bg-accent font-semibold text-sm"
                    >
                      {loading ? 'Saving Password...' : 'Save New Password'}
                    </button>
                  </>
                )}
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        <p className="text-center text-xs text-[var(--text-muted)] lg:hidden">
          © 2026 TEAM DYNAMIC · {platformTitle}
        </p>
        <div className="hidden lg:block text-[11px] text-[var(--text-muted)]">
          Verified Digital Ticketing · Permanent Session Storage
        </div>
      </div>
    </div>
  );
};
