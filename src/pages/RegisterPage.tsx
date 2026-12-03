import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';

export function RegisterPage() {
  const { navigate } = useRouter();
  const { register, isAuthenticated, isLoading } = useAuth();
  const { showToast } = useStore();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (phone.trim().length < 7) {
      setError('Please enter a valid phone number.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const result = await register({
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password,
      confirmPassword,
    });

    if (!result.ok) {
      setError(result.error || 'Could not create account.');
      return;
    }

    showToast('Account created! Welcome to GLOW AND GLAM.');
    navigate('/account');
  };

  if (isAuthenticated) {
    return (
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-12">
        <div className="max-w-lg mx-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 sm:p-8 text-center flex flex-col items-center gap-4">
          <ShieldCheck className="w-10 h-10 text-light-primary" aria-hidden="true" />
          <h1 className="font-headline text-headline-md text-light-on-surface">
            You Are Already Signed In
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage your profile, saved delivery details, wishlist, and order history in your account dashboard.
          </p>
          <button
            type="button"
            onClick={() => navigate('/account')}
            className="inline-flex items-center gap-2 rounded-full bg-light-primary px-6 py-3 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors"
          >
            <span>Go to My Account</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-8 lg:py-12">
      <div className="max-w-xl mx-auto rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-col gap-1.5 border-b border-light-outline-variant pb-4">
          <span className="font-body text-label-md text-light-secondary uppercase tracking-wide">
            GLOW AND GLAM Member Account
          </span>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
            Create Your Account
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Save your delivery details for faster WhatsApp checkout, manage your wishlist, and view your order history.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-md text-light-on-surface">Full Name *</span>
            <div className="relative flex items-center">
              <User className="w-4 h-4 absolute left-3.5 text-light-outline" aria-hidden="true" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ayesha Khan"
                autoComplete="name"
                className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
          </label>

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
            <span className="font-body text-label-md text-light-on-surface">Phone Number *</span>
            <div className="relative flex items-center">
              <Phone className="w-4 h-4 absolute left-3.5 text-light-outline" aria-hidden="true" />
              <input
                type="tel"
                inputMode="numeric"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03001234567"
                autoComplete="tel"
                className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-md text-light-on-surface">
              Password (minimum 8 characters) *
            </span>
            <div className="relative flex items-center">
              <Lock className="w-4 h-4 absolute left-3.5 text-light-outline" aria-hidden="true" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                autoComplete="new-password"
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

          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-md text-light-on-surface">
              Confirm Password *
            </span>
            <div className="relative flex items-center">
              <Lock className="w-4 h-4 absolute left-3.5 text-light-outline" aria-hidden="true" />
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-11 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 text-light-outline hover:text-light-on-surface"
              >
                {showConfirmPassword ? (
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
              className="rounded border border-light-error bg-light-error-container/30 px-4 py-3 font-body text-body-md text-light-error"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3.5 text-light-on-primary font-body text-label-lg hover:bg-light-secondary transition-colors disabled:opacity-60"
          >
            <span>{isLoading ? 'Creating Account...' : 'Create Account'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>

        <div className="border-t border-light-outline-variant pt-4 flex flex-wrap items-center justify-between gap-2 font-body text-body-md">
          <span className="text-light-on-surface-variant">Already have an account?</span>
          <a
            href="/login"
            onClick={(e) => {
              e.preventDefault();
              navigate('/login');
            }}
            className="font-bold text-light-primary hover:underline"
          >
            Sign In to Your Account
          </a>
        </div>
      </div>
    </main>
  );
}
