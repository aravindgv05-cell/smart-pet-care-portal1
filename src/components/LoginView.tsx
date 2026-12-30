import { useState, type FormEvent } from 'react';
import { CalendarDays, Eye, EyeOff, HeartPulse, Moon, ShieldCheck, Sun } from 'lucide-react';
import { api } from '../lib/api.ts';
import { LOGIN_HERO_IMAGE } from '../lib/petHelpers.ts';
import type { ThemeMode } from '../lib/theme.ts';
import type { UserProfile } from '../types.ts';

interface LoginViewProps {
  onAuthenticated: (user: UserProfile) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function LoginView({ onAuthenticated, theme, onToggleTheme }: LoginViewProps) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [heroError, setHeroError] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const session =
        mode === 'signin'
          ? await api.login(email.trim(), password)
          : await api.register(name.trim(), email.trim(), password);
      onAuthenticated(session.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F9FC] dark:bg-[#0F172A] flex flex-col transition-colors duration-200">
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-screen">
        {/* Left column: Auth form */}
        <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16 bg-white dark:bg-[#162032] border-r border-slate-200 dark:border-slate-700/80">
          <header className="flex items-center justify-between gap-4">
            <span className="font-display text-xl font-bold tracking-tight text-slate-800 dark:text-white whitespace-nowrap shrink-0">
              Smart Pet Care
            </span>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className="h-9 w-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </header>

          <main className="w-full max-w-md mx-auto py-10">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-800 dark:text-white text-balance leading-[1.15]">
              {mode === 'signin'
                ? 'Welcome back to your care portal'
                : 'Create your pet care account'}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              {mode === 'signin'
                ? 'Sign in with your account to access pet needs analysis, holiday safety planning, and community profiles.'
                : 'No sample accounts or demo data. Create your login to manage your pets and visit member profiles.'}
            </p>

            {/* Interactive mode toggle */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="mt-7 grid grid-cols-2 gap-1 p-1 bg-[#EFF4F9] dark:bg-[#1E293B] rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => {
                  setMode('signin');
                  setError('');
                }}
                className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-[#162032] text-slate-800 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white dark:bg-[#162032] text-slate-800 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                Create account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
                  >
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    autoComplete="name"
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-300 dark:border-slate-600 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-600 dark:focus:border-sky-500 transition-colors"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-300 dark:border-slate-600 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-600 dark:focus:border-sky-500 transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'register' ? 8 : 1}
                    maxLength={128}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'register' ? 'At least 8 characters' : 'Enter your password'
                    }
                    className="w-full h-11 pl-3.5 pr-11 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-300 dark:border-slate-600 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-600 dark:focus:border-sky-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 px-5 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                {submitting
                  ? mode === 'signin'
                    ? 'Signing in…'
                    : 'Creating account…'
                  : mode === 'signin'
                    ? 'Sign in'
                    : 'Create account'}
              </button>
            </form>

            <p className="mt-5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Your password is protected with per-user salted hashing and your private health
              records stay strictly scoped to your account.
            </p>
          </main>

          <footer className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-slate-200 dark:border-slate-700/80 text-xs text-slate-500 dark:text-slate-400">
            <span>Smart Pet Care Portal</span>
            <span>Private household workspace</span>
          </footer>
        </div>

        {/* Right column: Full-height editorial photography */}
        <div className="hidden lg:block lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-sky-50 dark:bg-slate-900">
          {!heroError ? (
            <img
              src={LOGIN_HERO_IMAGE}
              alt="Calm golden retriever resting near a sunlit window and ceramic water bowl"
              referrerPolicy="no-referrer"
              onError={() => setHeroError(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-sky-800 via-sky-700 to-slate-700" />
          )}

          {/* Measured contrast scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />

          <div className="absolute inset-x-0 bottom-0 p-10 xl:p-14 text-white max-w-2xl">
            <h2 className="font-display text-3xl xl:text-4xl font-semibold tracking-tight leading-tight text-balance">
              Thoughtful daily care, mapped to the calendar year ahead.
            </h2>
            <div className="mt-6 grid grid-cols-3 gap-6 pt-6 border-t border-white/25 text-sm">
              <div>
                <HeartPulse size={18} className="text-sky-300 mb-2" />
                <div className="font-medium">Full needs analysis</div>
                <p className="mt-1 text-xs text-white/80 leading-relaxed">
                  Nutrition, activity, grooming, and preventive health guidance.
                </p>
              </div>
              <div>
                <CalendarDays size={18} className="text-sky-300 mb-2" />
                <div className="font-medium">Holiday calendar</div>
                <p className="mt-1 text-xs text-white/80 leading-relaxed">
                  Public holidays, pet observances, and seasonal safety dates.
                </p>
              </div>
              <div>
                <ShieldCheck size={18} className="text-sky-300 mb-2" />
                <div className="font-medium">Private by default</div>
                <p className="mt-1 text-xs text-white/80 leading-relaxed">
                  Zero sample users. Every pet and record belongs to you.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
