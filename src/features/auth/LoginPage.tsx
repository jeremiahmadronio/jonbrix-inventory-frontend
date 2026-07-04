import { useState, type FormEvent } from 'react';
import { ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import loginBgDesktop from '../../assets/login_bg.webp';
import loginBgMobile from '../../assets/login_bg_mobile.webp';
import logoLogin from '../../assets/logo_login.png';
import { ApiClientError } from '../../config/api/client';
import { useAuth } from '../../hooks/useAuth';
import { getDefaultLandingRoute } from '../../utils/permissions';
import {
  ForgotPasswordForm,
  type ForgotPasswordValues,
} from './components/ForgotPasswordForm';
import { LoginForm, type LoginFormValues } from './components/LoginForm';

type AuthView = 'login' | 'forgot-password' | 'totp';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, login } = useAuth();
  const [view, setView] = useState<AuthView>('login');
  const [error, setError] = useState<string | null>(null);
  const [hasSessionConflict, setHasSessionConflict] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pendingCreds, setPendingCreds] = useState<{
    username: string;
    password: string;
    forceDisconnect: boolean;
  } | null>(null);
  const [totpCode, setTotpCode] = useState('');

  if (isAuthenticated) {
    if (user?.mustChangePassword) {
      return <Navigate to="/change-password" replace />;
    }
    const redirectTo =
      (location.state as { from?: string } | null)?.from ||
      getDefaultLandingRoute(user);
    return <Navigate to={redirectTo} replace />;
  }

  const executeLogin = async (
    { username, password }: LoginFormValues,
    forceDisconnect = false,
    code?: string
  ) => {
    setError(null);
    setHasSessionConflict(false);

    if (!username || !password) {
      setError('Enter your username or employee code and password.');
      return;
    }

    setLoading(true);
    try {
      const result = await login({
        username,
        password,
        forceDisconnect,
        totpCode: code,
      });

      if (result.requiresTotp) {
        setPendingCreds({ username, password, forceDisconnect });
        setTotpCode('');
        setView('totp');
        return;
      }

      if (!result.user) {
        setError('Invalid login response from server.');
        return;
      }

      if (result.mustChangePassword || result.user.mustChangePassword) {
        toast.info('Please set a new password to finish signing in.');
        navigate('/change-password', { replace: true });
        return;
      }

      toast.success(`Welcome back, ${result.user.fullName || result.user.username}!`);
      const fallbackPath = getDefaultLandingRoute(result.user);
      const redirectTo =
        (location.state as { from?: string } | null)?.from || fallbackPath;
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setHasSessionConflict(true);
      }
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyTotp = async (event: FormEvent) => {
    event.preventDefault();
    if (!pendingCreds) {
      setView('login');
      return;
    }
    const cleanCode = totpCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    await executeLogin(
      { username: pendingCreds.username, password: pendingCreds.password },
      pendingCreds.forceDisconnect,
      cleanCode
    );
  };

  const handleForgotPassword = async ({
    username,
    email,
  }: ForgotPasswordValues) => {
    setError(null);

    if (!username || !email) {
      setError('Enter your username and registered email.');
      return;
    }

    setLoading(true);
    try {
      // TODO: Connect to backend forgot-password endpoint when implemented
      await new Promise((resolve) => setTimeout(resolve, 400));
      toast.info(
        'Password reset endpoint is not yet enabled on the backend. Contact your administrator.'
      );
      setView('login');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to initiate reset.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-dvh flex flex-col bg-white md:relative md:items-center md:justify-center md:p-6 md:bg-zinc-950 selection:bg-red-600 selection:text-white">
      {/* Desktop: Full-bleed storefront background + cinematic dark overlay */}
      <div
        aria-hidden="true"
        className="hidden md:block fixed inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${loginBgDesktop})` }}
      />
      <div
        aria-hidden="true"
        className="hidden md:block fixed inset-0 bg-gradient-to-t from-black/85 via-black/65 to-black/80 backdrop-blur-xs pointer-events-none"
      />

      {/* Mobile: Top storefront hero banner */}
      <div className="relative h-[200px] sm:h-[235px] w-full shrink-0 overflow-hidden bg-zinc-950 md:hidden">
        <img
          src={loginBgMobile}
          alt="Jonbrix Motorcycle Parts and Accessories"
          className="h-full w-full object-cover object-top"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/55"
        />
      </div>

      {/* Main Card: Bottom sheet on mobile / InvenSight 2-column split card on desktop */}
      <section className="relative z-10 -mt-6 flex-1 rounded-t-[28px] bg-white px-6 pt-8 pb-8 shadow-[0_-10px_35px_rgba(0,0,0,0.22)] md:mt-0 md:flex-none md:w-full md:max-w-4xl md:rounded-2xl md:p-0 md:overflow-hidden md:grid md:grid-cols-12 md:border md:border-white/15 md:shadow-2xl">
        {/* Left Panel: Branding (Desktop) */}
        <div className="hidden md:flex md:col-span-5 bg-gradient-to-b from-zinc-950 via-zinc-900 to-black p-8 sm:p-10 flex-col items-center justify-center relative overflow-hidden text-center border-r border-white/10">
          {/* Subtle Ambient Red Glow */}
          <div
            aria-hidden="true"
            className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-red-600/15 rounded-full blur-3xl pointer-events-none z-0"
          />

          <div className="z-10 w-full flex flex-col items-center my-auto">
            {/* Logo Squircle */}
            <div className="relative w-36 h-36 bg-white rounded-2xl p-4 shadow-2xl flex items-center justify-center mb-5 border border-white/20 transition-transform duration-300 hover:scale-105">
              <img
                src={logoLogin}
                alt="JONBRIX Logo"
                className="h-full w-full object-contain select-none"
              />
            </div>

            <h1 className="text-white text-xl font-extrabold tracking-[0.16em] uppercase leading-tight">
              JONBRIX
            </h1>
            <p className="mt-1.5 text-xs font-medium tracking-wide text-zinc-300">
              Motorcycle Parts &amp; Accessories
            </p>
            <div className="w-10 h-0.5 bg-red-600 rounded-full my-4" />
            <p className="text-[11px] font-medium text-zinc-400 uppercase tracking-[0.18em]">
              Sales &amp; Inventory System
            </p>
          </div>
        </div>

        {/* Right Panel: Form Content */}
        <div className="mx-auto w-full max-w-[380px] md:max-w-none md:col-span-7 md:p-10 lg:p-12 flex flex-col justify-center md:min-h-[500px] bg-white">
          {view === 'login' ? (
            <LoginForm
              onSubmit={(values) => executeLogin(values, false)}
              onForceDisconnect={(values) => executeLogin(values, true)}
              hasActiveSessionConflict={hasSessionConflict}
              onForgotPassword={() => {
                setError(null);
                setHasSessionConflict(false);
                setView('forgot-password');
              }}
              error={error}
              loading={loading}
            />
          ) : view === 'totp' ? (
            <form onSubmit={handleVerifyTotp} className="space-y-5">
              <div>
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-900">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-bold tracking-tight text-zinc-950">
                  Two-Factor Verification
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Enter the 6-digit code from your authenticator app to finish
                  signing in.
                </p>
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Authentication Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={totpCode}
                  onChange={(e) =>
                    setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="000000"
                  className="h-12 w-full rounded-xl border border-zinc-300 bg-white px-4 text-center font-mono text-2xl font-semibold tracking-[0.4em] text-zinc-950 outline-none focus:border-zinc-900"
                />
              </div>

              <button
                type="submit"
                disabled={loading || totpCode.length !== 6}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-zinc-950 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Verify &amp; Sign In</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setPendingCreds(null);
                  setTotpCode('');
                  setView('login');
                }}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to sign in</span>
              </button>
            </form>
          ) : (
            <ForgotPasswordForm
              onSubmit={handleForgotPassword}
              onBack={() => {
                setError(null);
                setHasSessionConflict(false);
                setView('login');
              }}
              error={error}
              loading={loading}
            />
          )}
        </div>
      </section>
    </main>
  );
}

export default LoginPage;
