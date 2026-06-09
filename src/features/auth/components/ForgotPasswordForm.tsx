import { useState, type FormEvent } from 'react';
import { ChevronLeft, Loader2, Mail, User } from 'lucide-react';
import logoLogin from '../../../assets/logo_login.png';

export interface ForgotPasswordValues {
  username: string;
  email: string;
}

interface ForgotPasswordFormProps {
  onSubmit: (values: ForgotPasswordValues) => Promise<void> | void;
  onBack: () => void;
  error?: string | null;
  loading?: boolean;
}

export function ForgotPasswordForm({
  onSubmit,
  onBack,
  error,
  loading = false,
}: ForgotPasswordFormProps) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await onSubmit({
      username: username.trim(),
      email: email.trim(),
    });
  };

  return (
    <div className="w-full flex flex-col">
      {/* Back to Login */}
      <button
        type="button"
        onClick={onBack}
        disabled={loading}
        className="mb-4 inline-flex w-fit items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>Back to sign in</span>
      </button>

      {/* Mobile-only logo badge */}
      <div className="mb-4 flex flex-col items-center text-center md:hidden">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-200/80 bg-zinc-50 p-2.5 shadow-sm">
          <img
            src={logoLogin}
            alt="JONBRIX Logo"
            className="h-full w-full object-contain select-none"
          />
        </div>
      </div>

      {/* Header */}
      <div className="mb-6 text-center md:text-left">
        <h2 className="text-2xl sm:text-[26px] font-bold text-zinc-900 tracking-tight leading-snug">
          Reset password
        </h2>
        <p className="text-sm text-zinc-500 font-normal mt-1">
          Enter your username and registered email to receive a reset code
        </p>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4"
        autoComplete="off"
        noValidate
      >
        <div>
          <label
            htmlFor="reset-username"
            className="block text-xs font-semibold text-zinc-700 mb-1.5"
          >
            Username
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <input
              id="reset-username"
              name="jonbrix_reset_user"
              type="text"
              autoComplete="off"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              disabled={loading}
              className="w-full pl-10 pr-4 py-2.5 bg-zinc-50/80 hover:bg-zinc-50 focus:bg-white border border-zinc-200 hover:border-zinc-300 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/8 rounded-xl text-sm font-normal text-zinc-900 placeholder:text-zinc-400 transition-all outline-none disabled:opacity-60"
              required
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="reset-email"
            className="block text-xs font-semibold text-zinc-700 mb-1.5"
          >
            Registered email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <input
              id="reset-email"
              name="jonbrix_reset_email"
              type="email"
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              disabled={loading}
              className="w-full pl-10 pr-4 py-2.5 bg-zinc-50/80 hover:bg-zinc-50 focus:bg-white border border-zinc-200 hover:border-zinc-300 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/8 rounded-xl text-sm font-normal text-zinc-900 placeholder:text-zinc-400 transition-all outline-none disabled:opacity-60"
              required
            />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="text-xs font-medium text-red-600 bg-red-50 px-3.5 py-2.5 rounded-xl border border-red-200/80"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white py-3 rounded-xl text-sm font-semibold transition-all shadow-md shadow-zinc-950/15 active:scale-[0.99] disabled:opacity-50 cursor-pointer mt-3"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Sending…</span>
            </>
          ) : (
            <span>Send reset code</span>
          )}
        </button>
      </form>
    </div>
  );
}
