import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { AlertCircle, CheckCircle2, Globe, Moon, Sun } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';

type AuthMode = 'login' | 'register' | 'forgot';

export const AuthScreen: React.FC = () => {
  const { language, setLanguage, theme, toggleTheme, t } = useApp();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Please use Google Sign-In below or enable Email/Password in the console.';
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
      return 'Sign-in popup was closed before completing authentication.';
    }
    return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        await sendEmailVerification(cred.user).catch(() => {});
        setInfo('Account created. A verification link has been sent to your email address.');
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setInfo('Password reset link sent to your email address if an account exists.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50 dark:bg-[#070E1B] text-slate-900 dark:text-slate-100">
      {/* Left Visual Column */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#060E1E] p-12 text-white">
        {!imgFailed ? (
          <img
            src="/src/assets/images/auth_command_backdrop_1798297707684.jpg"
            alt="Cyber intelligence operations centre glass architecture"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-70"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#060E1E] via-[#0B1E3E] to-[#06324A]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#050B16]/95 via-[#071124]/60 to-[#050B16]/50" />

        <div className="relative z-10 w-fit">
          <img
            src="/assets/aistudio/logo_transparent_dark.png"
            alt="Agentic AI for Cyber Patrolling & Digital Intelligence"
            className="h-16 sm:h-20 w-auto object-contain"
          />
        </div>

        <div className="relative z-10 max-w-lg">
          <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight text-balance">
            {t.dashboardTitle}
          </h2>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed">
            Unified cybercrime indicator extraction, explainable risk scoring, passive domain and payment intelligence, SHA-256 evidence integrity, human verification, and draft notice workflows.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 text-xs text-slate-300">
            <div>
              <div className="font-mono text-lg font-semibold text-white tabular-nums">7</div>
              <div className="mt-0.5 text-slate-400">Operational Modules</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold text-white tabular-nums">EN / TA</div>
              <div className="mt-0.5 text-slate-400">Bilingual Interface</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold text-white tabular-nums">RBAC</div>
              <div className="mt-0.5 text-slate-400">5 Access Roles</div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Form Column */}
      <div className="flex flex-col min-h-screen justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center lg:hidden">
            <img
              src={theme === 'dark' ? '/assets/aistudio/logo_transparent_dark.png' : '/assets/aistudio/logo_transparent.png'}
              alt="Agentic AI for Cyber Patrolling & Digital Intelligence"
              className="h-10 w-auto object-contain"
            />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => void setLanguage(language === 'en' ? 'ta' : 'en')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              {language === 'en' ? 'தமிழ்' : 'English'}
            </button>
            <button
              type="button"
              onClick={() => void toggleTheme()}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-8">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {mode === 'login'
              ? t.auth.signInTitle
              : mode === 'register'
                ? t.auth.registerTitle
                : t.auth.forgotTitle}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {t.auth.signInSubtitle}
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 p-3 flex items-start gap-2 text-xs text-rose-800 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="mt-4 rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/40 p-3 flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{info}</span>
            </div>
          )}

          {/* Google Sign-In primary button (ready out of the box) */}
          {mode !== 'forgot' && (
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={loading}
              className="mt-6 w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1829] text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              {t.auth.googleBtn}
            </button>
          )}

          {mode !== 'forgot' && (
            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
              <span>or</span>
              <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.auth.displayName}
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1829] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/40"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.auth.email}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1829] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/40"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {t.auth.password}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError(null);
                        setInfo(null);
                      }}
                      className="text-xs text-[#0B5FFF] dark:text-[#06B6D4] hover:underline"
                    >
                      {t.auth.forgotLink}
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1829] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/40"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-60 transition-colors"
            >
              {loading
                ? '...'
                : mode === 'login'
                  ? t.auth.signInBtn
                  : mode === 'register'
                    ? t.auth.registerBtn
                    : t.auth.sendResetBtn}
            </button>
          </form>

          <div className="mt-5 text-center text-xs text-slate-600 dark:text-slate-400">
            {mode === 'login' && (
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setInfo(null);
                }}
                className="text-[#0B5FFF] dark:text-[#06B6D4] hover:underline"
              >
                {t.auth.needAccount}
              </button>
            )}
            {mode === 'register' && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setInfo(null);
                }}
                className="text-[#0B5FFF] dark:text-[#06B6D4] hover:underline"
              >
                {t.auth.haveAccount}
              </button>
            )}
            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setInfo(null);
                }}
                className="text-[#0B5FFF] dark:text-[#06B6D4] hover:underline"
              >
                {t.auth.backToLogin}
              </button>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-slate-500 dark:text-slate-500">
          {t.disclaimer.humanReviewNote}
        </p>
      </div>
    </div>
  );
};
