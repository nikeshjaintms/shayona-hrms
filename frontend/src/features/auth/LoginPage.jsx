import { useState } from 'react';
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import shayonaLogo from '@/assets/shayona-logo.png';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { GlassArtPanel } from './GlassArtPanel';
import { useLoginMutation } from './authApi';

export function LoginPage() {
  const [login, { isLoading: isLoggingIn, error: serverError, reset }] =
    useLoginMutation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState('');

  const apiErrorMessage =
    serverError?.data?.message ||
    (serverError ? 'Unable to sign in. Please try again.' : '');
  const displayError = validationError || apiErrorMessage;

  const clearErrors = () => {
    if (validationError) setValidationError('');
    if (serverError) reset();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      setValidationError('Please enter both your email address and password.');
      return;
    }

    setValidationError('');
    await login({ email: trimmedEmail, password });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#edf6fb]">
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-60 h-[3px]"
        style={{ background: 'var(--brand-prism-gradient)' }}
      />

      <main className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <GlassArtPanel />

        <div className="relative z-10 w-full max-w-[540px]">
          <div className="relative overflow-hidden rounded-3xl border border-white/90 bg-white/88 p-6 shadow-[0_24px_60px_rgba(11,64,98,0.16),inset_0_1px_1px_rgba(255,255,255,0.95)] backdrop-blur-2xl backdrop-saturate-150 sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 h-40 w-[120%] -translate-x-1/2 rounded-full bg-white/45 blur-2xl"
            />

            <div className="relative mb-6 text-center">
              <img
                src={shayonaLogo}
                alt="Shayona Glass Decor"
                className="mx-auto mb-5 h-16 w-auto object-contain sm:h-20"
              />
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                Sign in
              </h1>
              <p className="mt-1 text-sm text-slate-700">
                Continue to your Shayona Glass Decor HRMS account.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="relative space-y-4" noValidate>
              {displayError && (
                <AlertBanner
                  type="error"
                  message={displayError}
                  className="rounded-xl backdrop-blur-md"
                />
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block text-sm font-medium text-slate-900"
                >
                  Work email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 z-10 h-4 w-4 -translate-y-1/2 text-slate-600" />
                  <Input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@shayonaglass.com"
                    value={email}
                    aria-invalid={Boolean(displayError)}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearErrors();
                    }}
                    disabled={isLoggingIn}
                    className="h-11 rounded-xl border-slate-300 bg-white/90 pl-10 text-slate-900 placeholder:text-slate-500 shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)] focus-visible:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-slate-900"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 z-10 h-4 w-4 -translate-y-1/2 text-slate-600" />
                  <Input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    aria-invalid={Boolean(displayError)}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearErrors();
                    }}
                    disabled={isLoggingIn}
                    className="h-11 rounded-xl border-slate-300 bg-white/90 pr-10 pl-10 text-slate-900 placeholder:text-slate-500 shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)] focus-visible:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    disabled={isLoggingIn}
                    className="absolute top-1/2 right-2.5 z-10 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={isLoggingIn}
                className="mt-2 h-11 w-full rounded-xl border border-[#005b84]/30 bg-gradient-to-b from-[#0077a8] to-[#005b84] font-semibold text-white shadow-[0_10px_24px_rgba(0,91,132,0.28)] transition-all hover:brightness-110"
              >
                {isLoggingIn ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  'Sign in'
                )}
              </Button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
