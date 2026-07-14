import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import logoLogin from '../../../assets/logo_login.png';
import { authApi } from '../../../config/api/auth.api';
import { settingsApi } from '../../../config/api/settings.api';

interface ForgotPasswordFormProps {
  onBack: () => void;
}

const RESEND_COOLDOWN_SECONDS = 60;

export function ForgotPasswordForm({ onBack }: ForgotPasswordFormProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [enforceStrongPwd, setEnforceStrongPwd] = useState(true);

  useEffect(() => {
    let cancelled = false;
    settingsApi
      .getSystemSettings()
      .then((res) => {
        if (!cancelled && res.data) {
          setEnforceStrongPwd(Boolean(res.data.enforceStrongPassword));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const hasMinLength = newPassword.length >= (enforceStrongPwd ? 8 : 6);
  const hasUppercase = /[A-Z]/.test(newPassword);
  const hasLowercase = /[a-z]/.test(newPassword);
  const hasNumber = /\d/.test(newPassword);
  const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;
  const isPasswordValid = enforceStrongPwd
    ? hasMinLength && hasUppercase && hasLowercase && hasNumber && hasSpecial
    : hasMinLength;

  const requirements = enforceStrongPwd
    ? [
        { label: 'At least 8 characters', met: hasMinLength },
        { label: 'Uppercase letter (A-Z)', met: hasUppercase },
        { label: 'Lowercase letter (a-z)', met: hasLowercase },
        { label: 'Number (0-9)', met: hasNumber },
        { label: 'Special character (!@#$...)', met: hasSpecial },
        { label: 'Passwords match', met: passwordsMatch },
      ]
    : [
        { label: 'At least 6 characters', met: hasMinLength },
        { label: 'Passwords match', met: passwordsMatch },
      ];

  const handleSendCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!username.trim() || !email.trim()) {
      setError('Enter your username and registered email.');
      return;
    }
    setLoading(true);
    try {
      await authApi.forgotPassword({
        username: username.trim(),
        email: email.trim(),
      });
      toast.success('If the details are correct, a code was sent to your email.');
      setCode('');
      setStep(2);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to send reset code.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || loading) return;
    setError(null);
    setLoading(true);
    try {
      await authApi.forgotPassword({
        username: username.trim(),
        email: email.trim(),
      });
      toast.success('A new code has been sent to your email.');
      setCode('');
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to resend the code.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const clean = code.replace(/\D/g, '');
    if (!/^\d{6}$/.test(clean)) {
      setError('Enter the 6-digit code from your email.');
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.verifyResetCode({
        username: username.trim(),
        email: email.trim(),
        code: clean,
      });
      const token = res.data?.resetToken;
      if (!token) {
        setError('Unable to verify the code. Please try again.');
        return;
      }
      setResetToken(token);
      setError(null);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!isPasswordValid) {
      setError(
        enforceStrongPwd
          ? 'Password must be at least 8 characters with uppercase, lowercase, number, and special character.'
          : 'Password must be at least 6 characters.'
      );
      return;
    }
    if (!passwordsMatch) {
      setError('New password and confirmation do not match.');
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({
        resetToken,
        newPassword,
        confirmPassword,
      });
      toast.success('Password reset successfully. Please sign in.');
      onBack();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to reset password.'
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full pl-10 pr-4 py-2.5 bg-zinc-50/80 hover:bg-zinc-50 focus:bg-white border border-zinc-200 hover:border-zinc-300 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/8 rounded-xl text-sm font-normal text-zinc-900 placeholder:text-zinc-400 transition-all outline-none disabled:opacity-60';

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
          {step === 1
            ? 'Reset password'
            : step === 2
              ? 'Enter verification code'
              : 'Set new password'}
        </h2>
        <p className="text-sm text-zinc-500 font-normal mt-1">
          {step === 1
            ? 'Enter your username and registered email to receive a reset code'
            : step === 2
              ? 'Enter the 6-digit code we emailed you. It expires in 10 minutes.'
              : 'Create a new password for your account'}
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="mb-4 text-xs font-medium text-red-600 bg-red-50 px-3.5 py-2.5 rounded-xl border border-red-200/80"
        >
          {error}
        </p>
      )}

      {step === 1 && (
        <form
          onSubmit={handleSendCode}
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
                className={inputClass}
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
                className={inputClass}
                required
              />
            </div>
          </div>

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
      )}

      {step === 2 && (
        <form
          onSubmit={handleVerifyCode}
          className="space-y-4"
          autoComplete="off"
          noValidate
        >
          <div>
            <div className="mb-1.5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-900">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <label
              htmlFor="reset-code"
              className="mt-2 block text-xs font-semibold text-zinc-700"
            >
              Verification code
            </label>
            <input
              id="reset-code"
              name="jonbrix_reset_code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              value={code}
              onChange={(e) =>
                setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
              }
              placeholder="000000"
              disabled={loading}
              className="mt-1.5 h-12 w-full rounded-xl border border-zinc-300 bg-white px-4 text-center font-mono text-2xl font-semibold tracking-[0.4em] text-zinc-950 outline-none focus:border-zinc-900 disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="w-full flex items-center justify-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white py-3 rounded-xl text-sm font-semibold transition-all shadow-md shadow-zinc-950/15 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying…</span>
              </>
            ) : (
              <span>Verify code</span>
            )}
          </button>

          <div className="flex items-center justify-center gap-1 text-xs text-zinc-500">
            <span>Didn&apos;t get the code?</span>
            <button
              type="button"
              onClick={handleResend}
              disabled={loading || cooldown > 0}
              className="font-medium text-red-600 hover:text-red-700 hover:underline transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form
          onSubmit={handleResetPassword}
          className="space-y-4"
          autoComplete="off"
          noValidate
        >
          <div>
            <label
              htmlFor="reset-new-password"
              className="block text-xs font-semibold text-zinc-700 mb-1.5"
            >
              New password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                id="reset-new-password"
                name="jonbrix_reset_new_password"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={100}
                autoFocus
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Enter new password"
                disabled={loading}
                className="w-full pl-10 pr-10 py-2.5 bg-zinc-50/80 hover:bg-zinc-50 focus:bg-white border border-zinc-200 hover:border-zinc-300 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/8 rounded-xl text-sm font-normal text-zinc-900 placeholder:text-zinc-400 transition-all outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={showNew ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer"
              >
                {showNew ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="block text-xs font-semibold text-zinc-700 mb-1.5"
            >
              Confirm new password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                id="reset-confirm-password"
                name="jonbrix_reset_confirm_password"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={100}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Re-enter new password"
                disabled={loading}
                className="w-full pl-10 pr-10 py-2.5 bg-zinc-50/80 hover:bg-zinc-50 focus:bg-white border border-zinc-200 hover:border-zinc-300 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/8 rounded-xl text-sm font-normal text-zinc-900 placeholder:text-zinc-400 transition-all outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer"
              >
                {showConfirm ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-3.5">
            <p className="mb-2 text-xs font-medium text-zinc-700">
              Password requirements
            </p>
            <ul className="grid grid-cols-1 gap-y-1.5 gap-x-3 sm:grid-cols-2 text-xs">
              {requirements.map((req) => (
                <li key={req.label} className="flex items-center gap-1.5">
                  <Check
                    className={`h-3.5 w-3.5 shrink-0 ${
                      req.met ? 'text-emerald-600' : 'text-zinc-300'
                    }`}
                  />
                  <span className={req.met ? 'text-zinc-900' : 'text-zinc-500'}>
                    {req.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="submit"
            disabled={loading || !isPasswordValid || !passwordsMatch}
            className="w-full flex items-center justify-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white py-3 rounded-xl text-sm font-semibold transition-all shadow-md shadow-zinc-950/15 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Resetting…</span>
              </>
            ) : (
              <span>Reset password</span>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
