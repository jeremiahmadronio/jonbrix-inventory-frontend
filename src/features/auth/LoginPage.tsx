import { useState } from 'react';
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

type AuthView = 'login' | 'forgot-password';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, login } = useAuth();
  const [view, setView] = useState<AuthView>('login');
  const [error, setError] = useState<string | null>(null);
  const [hasSessionConflict, setHasSessionConflict] = useState(false);
  const [loading, setLoading] = useState(false);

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
    forceDisconnect = false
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
      });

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
