import { useState, type FormEvent } from 'react';
import { AlertTriangle, Eye, EyeOff, Loader2, Lock, User } from 'lucide-react';
import logoLogin from '../../../assets/logo_login.png';

export interface LoginFormValues {
  username: string;
  password: string;
}

interface LoginFormProps {
  onSubmit: (values: LoginFormValues) => Promise<void> | void;
  onForgotPassword: () => void;
  onForceDisconnect?: (values: LoginFormValues) => Promise<void> | void;
  hasActiveSessionConflict?: boolean;
  error?: string | null;
  loading?: boolean;
}

export function LoginForm({
  onSubmit,
  onForgotPassword,
  onForceDisconnect,
  hasActiveSessionConflict = false,
  error,
  loading = false,
}: LoginFormProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await onSubmit({
      username: username.trim(),
      password,
    });
  };

  return (
    <div className="w-full flex flex-col">
      {/* Mobile-only logo badge */}
      <div className="mb-5 flex flex-col items-center text-center md:hidden">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-200/80 bg-zinc-50 p-2.5 shadow-sm">
          <img
            src={logoLogin}
            alt="JONBRIX Logo"
            className="h-full w-full object-contain select-none"
          />
        </div>
      </div>

      {/* Header */}
      <div className="mb-7 text-center md:text-left">
        <h2 className="text-2xl sm:text-[26px] font-bold text-zinc-900 tracking-tight leading-snug">
          Welcome back
        </h2>
        <p className="text-sm text-zinc-500 font-normal mt-1">
          Sign in with your username or employee code
        </p>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4"
        autoComplete="off"
        noValidate
      >
        {/* Username / Employee Code */}
        <div>
          <label
            htmlFor="login-username"
            className="block text-xs font-semibold text-zinc-700 mb-1.5"
          >
            Username or Employee Code
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <input
              id="login-username"
              name="jonbrix_user"
              type="text"
              autoComplete="off"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username or EMP code"
              disabled={loading}
              className="w-full pl-10 pr-4 py-2.5 bg-zinc-50/80 hover:bg-zinc-50 focus:bg-white border border-zinc-200 hover:border-zinc-300 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/8 rounded-xl text-sm font-normal text-zinc-900 placeholder:text-zinc-400 transition-all outline-none disabled:opacity-60"
              required
            />
          </div>
        </div>

        {/* Password */}
        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-zinc-700"
            >
              Password
            </label>
            <button
              type="button"
              onClick={onForgotPassword}
              disabled={loading}
              className="text-xs font-medium text-red-600 hover:text-red-700 hover:underline transition-colors cursor-pointer disabled:opacity-60"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <input
              id="login-password"
              name="jonbrix_pass"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              disabled={loading}
              className="w-full pl-10 pr-10 py-2.5 bg-zinc-50/80 hover:bg-zinc-50 focus:bg-white border border-zinc-200 hover:border-zinc-300 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/8 rounded-xl text-sm font-normal text-zinc-900 placeholder:text-zinc-400 transition-all outline-none disabled:opacity-60"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="text-xs font-medium text-red-600 bg-red-50 px-3.5 py-2.5 rounded-xl border border-red-200/80 space-y-2"
          >
            <p>{error}</p>
            {hasActiveSessionConflict && onForceDisconnect && (
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  onForceDisconnect({
                    username: username.trim(),
                    password,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-60"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Force disconnect other session</span>
              </button>
            )}
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white py-3 rounded-xl text-sm font-semibold transition-all shadow-md shadow-zinc-950/15 active:scale-[0.99] disabled:opacity-50 cursor-pointer mt-3"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Signing in…</span>
            </>
          ) : (
            <span>Sign in</span>
          )}
        </button>
      </form>

      {/* Mobile-only footer */}
      <p className="mt-6 text-center text-xs text-zinc-400 md:hidden">
        Jonbrix Motorcycle Parts &amp; Accessories
      </p>
    </div>
  );
}
