import React, { useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { Eye, EyeOff, Lock, Mail, Moon, RefreshCw, ShieldAlert, ShieldCheck, Sun, User as UserIcon } from 'lucide-react';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { ThemeMode } from '../types/trading.ts';

interface AuthScreenProps {
  pendingVerificationUser: User | null;
  onVerificationComplete: () => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  suspensionNotice?: string | null;
}

type AuthMode = 'login' | 'register' | 'forgot';

export const AuthScreen: React.FC<AuthScreenProps> = ({
  pendingVerificationUser,
  onVerificationComplete,
  theme = 'dark',
  onToggleTheme,
  suspensionNotice,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in weli lagama darin Firebase Console. Guji "Continue with Google" ee kore si aad isla markiiba u gasho, ama ka daar Email/Password Firebase Console (Authentication -> Sign-in method -> Email/Password).';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Invalid email address or password.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists.';
    }
    if (code === 'auth/weak-password') {
      return 'Password must be at least 6 characters long.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Google sign-in window was closed before completing authentication.';
    }
    return err instanceof Error ? err.message : 'Authentication failed.';
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email.trim() || !password) {
      setError('Enter both your email address and password.');
      return;
    }
    setLoading(true);
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!fullName.trim() || !username.trim() || !email.trim()) {
      setError('Complete all profile fields to create your account.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptTerms) {
      setError('You must agree to the Terms & Conditions to continue.');
      return;
    }

    setLoading(true);
    try {
      await setPersistence(auth, browserLocalPersistence);
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, {
        displayName: `${fullName.trim()}|${username.trim()}`,
      });
      await sendEmailVerification(cred.user);
      setInfo('Verification email sent. Please check your inbox and verify your email address.');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email.trim()) {
      setError('Enter your registered email address.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfo('Password reset link sent to your email address.');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!pendingVerificationUser) return;
    setLoading(true);
    setError(null);
    try {
      await reload(pendingVerificationUser);
      if (pendingVerificationUser.emailVerified) {
        await pendingVerificationUser.getIdToken(true);
        onVerificationComplete();
      } else {
        setError('Email is not verified yet. Open the verification link in your inbox and try again.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!pendingVerificationUser) return;
    setLoading(true);
    setError(null);
    try {
      await sendEmailVerification(pendingVerificationUser);
      setInfo('A new verification email has been sent.');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  if (pendingVerificationUser) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#090B0E] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded-xl p-8 space-y-6 shadow-sm">
          <div className="space-y-2">
            <p className="text-xs font-mono tracking-wider text-sky-600 dark:text-sky-400">EMAIL VERIFICATION REQUIRED</p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Verify your account</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              We sent a verification link to <span className="text-slate-900 dark:text-slate-200 font-medium">{pendingVerificationUser.email}</span>.
              Verify your email to unlock your isolated trading workspace.
            </p>
          </div>
          {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300">{error}</div>}
          {info && <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300">{info}</div>}
          <div className="space-y-3">
            <button
              onClick={handleRefreshVerification}
              disabled={loading}
              className="w-full py-2.5 px-4 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-sm rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" />
              I Verified My Email
            </button>
            <button
              onClick={handleResendVerification}
              disabled={loading}
              className="w-full py-2.5 px-4 bg-slate-100 dark:bg-[#171B23] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 font-medium text-sm rounded-lg hover:bg-slate-200 dark:hover:bg-white/5 transition-colors"
            >
              Resend Verification Email
            </button>
            <button
              onClick={() => signOut(auth)}
              className="w-full py-2 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
            >
              Sign out and use another account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090B0E] text-slate-900 dark:text-slate-100 grid lg:grid-cols-12">
      {/* Left Institutional Visual Column */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-[#0D1015] border-r border-slate-200 dark:border-white/10 flex-col justify-between p-12">
        {!imgError ? (
          <img
            src="/src/assets/images/institutional_trading_desk_1796160698878.jpg"
            alt="RISK RAZOR institutional trading workspace"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0F172A] via-[#090B0E] to-[#111827]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#090B0E] via-[#090B0E]/65 to-[#090B0E]/30" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-950 flex items-center justify-center font-display font-extrabold text-sm tracking-tight">
            RR
          </div>
          <span className="font-display font-bold tracking-tight text-lg text-white">RISK RAZOR</span>
        </div>

        <div className="relative z-10 max-w-xl space-y-6">
          <h1 className="text-4xl font-display font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
            Institutional-grade trading telemetry for disciplined Forex & Prop Firm execution.
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            Every dollar, every pip, every equity peak, and every behavioral pattern recorded in an isolated, multi-account ledger.
          </p>
          <div className="grid grid-cols-3 gap-6 pt-4 border-t border-white/10">
            <div>
              <p className="text-xl font-mono font-semibold text-white tabular-nums">13</p>
              <p className="text-xs text-slate-400">Interactive P&L & Equity Curves</p>
            </div>
            <div>
              <p className="text-xl font-mono font-semibold text-white tabular-nums">17</p>
              <p className="text-xs text-slate-400">ICT & Smart Money Concept Tags</p>
            </div>
            <div>
              <p className="text-xl font-mono font-semibold text-white tabular-nums">100%</p>
              <p className="text-xs text-slate-400">Private Per-User Isolation</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Column */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-7">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/10">
            <div className="flex items-center gap-2 lg:hidden">
              <span className="font-display font-bold text-lg text-slate-900 dark:text-white">RISK RAZOR</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Trading Journal</span>
            </div>
            <div className="hidden lg:block text-xs font-mono text-slate-500 dark:text-slate-400">
              SECURE TRADER ACCESS
            </div>
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                className="p-2 rounded-lg bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                title={theme === 'dark' ? 'Switch to White Light Mode' : 'Switch to Dark Mode'}
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
              </button>
            )}
          </div>

          {suspensionNotice && (
            <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{suspensionNotice}</span>
            </div>
          )}

          <div className="space-y-2">
            <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white tracking-tight">
              {mode === 'login' && 'Sign in to RISK RAZOR'}
              {mode === 'register' && 'Create your trader account'}
              {mode === 'forgot' && 'Reset your password'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {mode === 'login' && 'Access your isolated trading accounts, journals, and analytics.'}
              {mode === 'register' && 'Every trader receives a private database workspace.'}
              {mode === 'forgot' && 'We will send a secure password reset link to your inbox.'}
            </p>
          </div>

          {/* Primary Instant Google Sign-In */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-3 px-4 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 rounded-lg text-sm font-semibold hover:opacity-90 transition-colors flex items-center justify-center gap-2.5 disabled:opacity-50 shadow-sm"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.2-1.5 3.6-5.5 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12s4.3 9.7 9.7 9.7c5.6 0 9.3-3.9 9.3-9.4 0-.6-.1-1.1-.2-1.6H12z" />
              </svg>
              Continue with Google (Instant Access)
            </button>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-white/10" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-slate-50 dark:bg-[#090B0E] text-slate-500">Or use Email & Password</span>
            </div>
          </div>

          {/* Mode Tabs */}
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 p-1 bg-slate-200/70 dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded-lg">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(null); setInfo(null); }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white dark:bg-slate-100 text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(null); setInfo(null); }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white dark:bg-slate-100 text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Register
              </button>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 leading-relaxed space-y-2">
              <p>{error}</p>
              {error.includes('Firebase Console') && (
                <a
                  href="https://console.firebase.google.com/project/gen-lang-client-0017932815/authentication/providers"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-semibold underline text-sky-600 dark:text-sky-400"
                >
                  Open Firebase Authentication Providers →
                </a>
              )}
            </div>
          )}
          {info && (
            <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
              {info}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="trader@firm.com"
                    className="w-full pl-10 pr-3 py-2.5 bg-white dark:bg-[#11141A] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-2.5 bg-white dark:bg-[#11141A] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 dark:border-white/20 bg-white dark:bg-[#11141A] text-sky-500"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setError(null); setInfo(null); }}
                  className="text-sky-600 dark:text-sky-400 hover:text-sky-500 font-medium"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-sm rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors disabled:opacity-50"
              >
                {loading ? 'Signing in...' : 'Login'}
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Full Name</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#11141A] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Username</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="amercer_fx"
                    className="w-full px-3 py-2 bg-white dark:bg-[#11141A] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="trader@firm.com"
                  className="w-full px-3 py-2 bg-white dark:bg-[#11141A] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 chars"
                    className="w-full px-3 py-2 bg-white dark:bg-[#11141A] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Confirm Password</label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full px-3 py-2 bg-white dark:bg-[#11141A] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 dark:border-white/20 bg-white dark:bg-[#11141A] text-sky-500"
                />
                <span>
                  I agree to the Terms & Conditions and acknowledge that RISK RAZOR stores trading analytics exclusively for my private profile.
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-sm rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors disabled:opacity-50"
              >
                {loading ? 'Creating account...' : 'Create Account'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Registered Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="trader@firm.com"
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#11141A] border border-slate-300 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-sm rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors disabled:opacity-50"
              >
                {loading ? 'Sending reset link...' : 'Send Password Reset Link'}
              </button>
              <button
                type="button"
                onClick={() => { setMode('login'); setError(null); setInfo(null); }}
                className="w-full text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                Back to Login
              </button>
            </form>
          )}

          <div className="flex items-center justify-center gap-2 text-xs text-slate-500 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Encrypted session · Strictly isolated trader data</span>
          </div>
        </div>
      </div>
    </div>
  );
};
