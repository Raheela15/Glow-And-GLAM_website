import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';

export function LoginPage() {
  const { navigate } = useRouter();
  const { login, requestPasswordReset, isAuthenticated, isLoading } = useAuth();
  const { showToast } = useStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetFeedback, setResetFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    const result = await login(email.trim(), password);
    if (!result.ok) {
      setError(result.error || 'Invalid email or password.');
      setErrorCode(result.code || null);
      return;
    }
    setErrorCode(null);

    showToast('Welcome back to GLOW AND GLAM!');
    navigate('/account');
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetFeedback(null);
    const res = await requestPasswordReset(resetEmail.trim());
    setResetFeedback(res);
  };

  if (isAuthenticated) {
    return (
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-12">
        <div className="max-w-lg mx-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 sm:p-8 text-center flex flex-col items-center gap-4">
          <ShieldCheck className="w-10 h-10 text-light-primary" aria-hidden="true" />
          <h1 className="font-headline text-headline-md text-light-on-surface">
            You Are Signed In
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Visit your account dashboard to manage your delivery address, view orders, and browse your wishlist.
          </p>
          <button
            type="button"
            onClick={() => navigate('/account')}
            className="inline-flex items-center gap-2 rounded-full bg-light-primary px-6 py-3 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors"
          >
            <span>Open Account Dashboard</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-8 lg:py-12">
      <div className="max-w-xl mx-auto flex flex-col gap-6">
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col gap-1.5 border-b border-light-outline-variant pb-4">
            <span className="font-body text-label-md text-light-secondary uppercase tracking-wide">
              Welcome Back
            </span>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
              Sign In to Your Account
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Access your saved delivery address, order history, wishlist, and recently viewed beauty picks.
            </p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-4" noValidate>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-md text-light-on-surface">Email Address *</span>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 absolute left-3.5 text-light-outline" aria-hidden="true" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ayesha@example.com"
                  autoComplete="email"
                  className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-label-md text-light-on-surface">Password *</span>
                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen((v) => !v);
                    setResetEmail(email);
                  }}
                  className="font-body text-label-md text-light-primary hover:underline"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 absolute left-3.5 text-light-outline" aria-hidden="true" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-11 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 text-light-outline hover:text-light-on-surface"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </label>

            {error && (
              <div
                role="alert"
                className="rounded border border-light-error bg-light-tertiary-container px-4 py-3 font-body text-body-md text-light-error flex flex-col gap-2"
              >
                <span>{error}</span>
                {errorCode === 'USE_ADMIN_PORTAL' && (
                  <button
                    type="button"
                    onClick={() => navigate('/admin/login')}
                    className="inline-flex items-center gap-1.5 rounded-full bg-light-primary px-4 py-2 text-light-on-primary font-body text-label-md hover:bg-light-secondary transition-colors self-start cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Open Admin Login (/admin/login)</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors disabled:opacity-60"
            >
              <span>{isLoading ? 'Signing In...' : 'Login'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          {forgotOpen && (
            <form
              onSubmit={handleForgotSubmit}
              className="rounded bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col gap-3"
              noValidate
            >
              <p className="font-body text-title-md text-light-on-surface">
                Reset Password Assistance
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Enter your registered email address below and we will send recovery guidance.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="flex-1 rounded border border-light-outline-variant bg-light-surface px-3.5 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
                <button
                  type="submit"
                  className="rounded-full bg-light-secondary px-5 py-2 text-light-on-secondary font-body text-label-lg hover:bg-light-primary transition-colors whitespace-nowrap"
                >
                  Send Instructions
                </button>
              </div>
              {resetFeedback && (
                <div
                  role={resetFeedback.ok ? 'status' : 'alert'}
                  className={`flex items-start gap-2 font-body text-body-md ${
                    resetFeedback.ok ? 'text-light-primary' : 'text-light-error'
                  }`}
                >
                  {resetFeedback.ok && (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <span>{resetFeedback.message}</span>
                </div>
              )}
            </form>
          )}

          <div className="border-t border-light-outline-variant pt-4 flex flex-wrap items-center justify-between gap-2 font-body text-body-md">
            <span className="text-light-on-surface-variant">New to GLOW AND GLAM?</span>
            <a
              href="/register"
              onClick={(e) => {
                e.preventDefault();
                navigate('/register');
              }}
              className="font-bold text-light-primary hover:underline"
            >
              Create New Account
            </a>
          </div>
        </div>

        {/* Guest Preferences Quick Access */}
        <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="font-body text-title-md text-light-on-surface">
              Prefer Guest Checkout?
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant">
              View your wishlist, cart, recently viewed items, or save delivery preferences without signing in.
            </p>
          </div>
          <a
            href="/account"
            onClick={(e) => {
              e.preventDefault();
              navigate('/account');
            }}
            className="rounded-full border border-light-primary px-4 py-2 font-body text-label-md text-light-primary hover:bg-light-surface-container whitespace-nowrap shrink-0"
          >
            Open Guest Dashboard
          </a>
        </div>

        {/* Dedicated Admin Login Redirect Card */}
        <div className="rounded-md bg-warm-cream border border-light-outline-variant px-5 py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
            <p className="font-body text-body-md text-light-on-surface-variant">
              Store Administrator? Sign in through the dedicated Admin Portal.
            </p>
          </div>
          <a
            href="/admin/login"
            onClick={(e) => {
              e.preventDefault();
              navigate('/admin/login');
            }}
            className="font-body text-label-md font-bold text-light-primary hover:underline whitespace-nowrap shrink-0"
          >
            Go to Admin Login &rarr;
          </a>
        </div>
      </div>
    </main>
  );
}
