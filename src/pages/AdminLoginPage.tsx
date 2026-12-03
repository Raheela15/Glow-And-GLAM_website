import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAdminAuth, useAuth, type AdminStatusResponse } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';

export function AdminLoginPage() {
  const { navigate } = useRouter();
  const { isAuthenticated: isCustomerSignedIn, user: customerUser } = useAuth();
  const {
    isAdminAuthenticated,
    isAdminInitializing,
    isAdminLoading,
    fetchAdminStatus,
    adminLogin,
    adminBootstrap,
  } = useAdminAuth();
  const { showToast } = useStore();

  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  // Login form state (never pre-populate or hardcode any password)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run initial password setup state (only active when DB + env have no admin password yet)
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    const res = await fetchAdminStatus();
    setStatus(res);
    if (!res.dbReady && res.error) {
      setError(res.error);
      setErrorCode(res.code || 'DB_ERROR');
    }
    setStatusLoading(false);
  }, [fetchAdminStatus]);

  useEffect(() => {
    if (isAdminAuthenticated) {
      navigate('/admin/dashboard');
    }
  }, [isAdminAuthenticated, navigate]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Please enter a valid administrator email address.');
      return;
    }
    if (!password) {
      setError('Please enter your administrator password.');
      return;
    }

    const result = await adminLogin(normalizedEmail, password);
    if (!result.ok) {
      setError(result.error || 'Invalid credentials.');
      setErrorCode(result.code || null);
      if (result.code === 'ADMIN_NOT_CONFIGURED') {
        void loadStatus();
      }
      return;
    }

    showToast('Signed in to GLOW AND GLAM Admin Portal');
    navigate('/admin/dashboard');
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode(null);

    const adminEmail = status?.adminEmail || 'raheela60@gmail.com';
    if (setupPassword.length < 8) {
      setError('Admin password must be at least 8 characters long.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setError('Passwords do not match.');
      return;
    }

    const result = await adminBootstrap({
      email: adminEmail,
      password: setupPassword,
      confirmPassword: setupConfirm,
    });
    if (!result.ok) {
      setError(result.error || 'Could not configure initial admin password.');
      setErrorCode(result.code || null);
      return;
    }

    showToast('Admin password configured. Welcome to Admin Dashboard!');
    navigate('/admin/dashboard');
  };

  if (isAdminInitializing || statusLoading) {
    return (
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-8 flex flex-col items-center gap-3 text-center max-w-md w-full">
          <RefreshCw className="w-7 h-7 text-light-primary animate-spin" aria-hidden="true" />
          <p className="font-body text-title-md text-light-on-surface">
            Verifying Administrator Portal...
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Checking session status and database connectivity.
          </p>
        </div>
      </main>
    );
  }

  const showFirstRunSetup = Boolean(status?.dbReady && !status?.configured);

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-8 lg:py-14">
      <div className="max-w-lg mx-auto flex flex-col gap-5">
        <div className="flex items-center justify-between gap-2">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 font-body text-label-lg text-light-primary hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Storefront</span>
          </a>

          <a
            href="/login"
            onClick={(e) => {
              e.preventDefault();
              navigate('/login');
            }}
            className="font-body text-label-md text-light-on-surface-variant hover:text-light-primary"
          >
            Customer Login &rarr;
          </a>
        </div>

        {isCustomerSignedIn && customerUser && (
          <div className="rounded-md bg-soft-beige/70 border border-light-outline-variant px-4 py-3 flex items-start gap-2.5 font-body text-body-md text-deep-forest-green">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-warning" aria-hidden="true" />
            <span>
              You are currently signed in as customer <strong>{customerUser.email}</strong>. Customer sessions do not grant administrator permissions.
            </span>
          </div>
        )}

        <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 sm:p-8 flex flex-col gap-6 shadow-sm">
          <div className="flex items-start gap-3 border-b border-light-outline-variant pb-4">
            <div className="h-11 w-11 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <span className="font-body text-label-md text-light-secondary uppercase tracking-wide">
                Restricted Administration
              </span>
              <h1 className="font-headline text-headline-md sm:text-headline-lg-mobile text-light-on-surface">
                {showFirstRunSetup ? 'Initial Admin Setup' : 'GLOW AND GLAM Admin Login'}
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
                {showFirstRunSetup
                  ? 'Set the initial administrator password for the store dashboard. This one-time setup locks automatically once saved.'
                  : 'Sign in with your administrator credentials to manage orders, customers, and catalog inventory.'}
              </p>
            </div>
          </div>

          {/* Database error state */}
          {status && !status.dbReady && (
            <div
              role="alert"
              className="rounded border border-light-error bg-light-tertiary-container px-4 py-3 flex flex-col gap-2"
            >
              <div className="flex items-start gap-2 text-light-error font-body text-body-md font-bold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error || 'Database connection error.'}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadStatus()}
                className="self-start rounded-full bg-light-primary text-light-on-primary px-4 py-1.5 font-body text-label-md hover:bg-light-secondary transition-colors cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          )}

          {/* First-run Admin Setup Form when ADMIN_PASSWORD is unset and no hash exists */}
          {showFirstRunSetup ? (
            <form onSubmit={handleBootstrapSubmit} className="flex flex-col gap-4" noValidate>
              <div className="rounded bg-warm-cream border border-light-outline-variant px-3.5 py-2.5 flex items-center gap-2 font-body text-body-md text-deep-forest-green">
                <KeyRound className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                <span>
                  Admin Account: <strong>{status?.adminEmail || 'raheela60@gmail.com'}</strong>
                </span>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md text-light-on-surface">
                  Create Admin Password *
                </span>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 absolute left-3.5 text-light-outline" aria-hidden="true" />
                  <input
                    type={showSetupPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                    className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-11 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSetupPassword((v) => !v)}
                    aria-label={showSetupPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 text-light-outline hover:text-light-on-surface"
                  >
                    {showSetupPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md text-light-on-surface">
                  Confirm Admin Password *
                </span>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 absolute left-3.5 text-light-outline" aria-hidden="true" />
                  <input
                    type={showSetupPassword ? 'text' : 'password'}
                    required
                    value={setupConfirm}
                    onChange={(e) => setSetupConfirm(e.target.value)}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </div>
              </label>

              {error && (
                <div
                  role="alert"
                  className="rounded border border-light-error bg-light-tertiary-container px-4 py-3 font-body text-body-md text-light-error"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isAdminLoading}
                className="mt-1 w-full inline-flex items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors disabled:opacity-60 cursor-pointer"
              >
                <span>{isAdminLoading ? 'Saving Admin Credentials...' : 'Set Password & Open Dashboard'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="flex flex-col gap-4" noValidate>
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md text-light-on-surface">
                  Administrator Email *
                </span>
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 absolute left-3.5 text-light-outline" aria-hidden="true" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="raheela60@gmail.com"
                    autoComplete="username"
                    className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-md text-light-on-surface">
                  Administrator Password *
                </span>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 absolute left-3.5 text-light-outline" aria-hidden="true" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter administrator password"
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

              {error && status?.dbReady && (
                <div
                  role="alert"
                  className="rounded border border-light-error bg-light-tertiary-container px-4 py-3 flex items-start gap-2 font-body text-body-md text-light-error"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-bold">{error}</p>
                    {errorCode === 'INVALID_CREDENTIALS' && (
                      <p className="text-[12px] mt-0.5 text-light-on-tertiary-container">
                        Verify you are using the configured administrator email and password.
                      </p>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isAdminLoading || !status?.dbReady}
                className="mt-1 w-full inline-flex items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors disabled:opacity-60 cursor-pointer"
              >
                <span>{isAdminLoading ? 'Signing In...' : 'Sign In to Admin Dashboard'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
