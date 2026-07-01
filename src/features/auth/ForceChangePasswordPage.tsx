import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import logoLogin from '../../assets/logo_login.png';
import { authApi } from '../../config/api/auth.api';
import { useAuth } from '../../hooks/useAuth';

export default function ForceChangePasswordPage() {
  const navigate = useNavigate();
  const { user, refreshUser, logout } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const hasMinLength = newPassword.length >= 8;
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;
  const isDifferentFromCurrent =
    newPassword.length > 0 && newPassword !== currentPassword;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!currentPassword) {
      setError('Enter the temporary password sent to your email.');
      return;
    }
    if (!hasMinLength) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (!passwordsMatch) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (!isDifferentFromCurrent) {
      setError('New password must be different from your temporary password.');
      return;
    }

    setSubmitting(true);
    try {
      await authApi.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      await refreshUser();
      toast.success('Password updated successfully. Welcome to Jonbrix!');
      const isCashier = user?.role?.trim().toLowerCase() === 'cashier';
      navigate(isCashier ? '/sales' : '/dashboard', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update password.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout('Cancelled first-login password change');
    navigate('/login', { replace: true });
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4 py-10 dark:bg-zinc-950">
      <section className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
        <div className="border-b border-border bg-zinc-950 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1.5">
              <img
                src={logoLogin}
                alt="JONBRIX"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight">
                Set Your New Password
              </h1>
              <p className="text-xs text-zinc-400">
                First-time sign-in required for{' '}
                <span className="font-medium text-zinc-200">
                  {user?.fullName || user?.username}
                </span>
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-6">
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">
              For your account security, please replace the temporary password
              sent to your email before continuing.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="current-password"
              className="text-sm font-medium text-foreground"
            >
              Temporary Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="current-password"
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setError(null);
                }}
                autoFocus
                disabled={submitting}
                placeholder="Enter temporary password"
                className="h-10 w-full rounded-lg border border-input bg-background pl-3 pr-10 text-sm text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                aria-label={showCurrent ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
              >
                {showCurrent ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="new-password"
              className="text-sm font-medium text-foreground"
            >
              New Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setError(null);
                }}
                maxLength={100}
                disabled={submitting}
                placeholder="Minimum 8 characters"
                className="h-10 w-full rounded-lg border border-input bg-background pl-3 pr-10 text-sm text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={showNew ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
              >
                {showNew ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="confirm-password"
              className="text-sm font-medium text-foreground"
            >
              Confirm New Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="confirm-password"
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setError(null);
                }}
                maxLength={100}
                disabled={submitting}
                placeholder="Re-enter new password"
                className="h-10 w-full rounded-lg border border-input bg-background pl-3 pr-10 text-sm text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
              >
                {showConfirm ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <ul className="space-y-1 rounded-lg bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
            <li className="flex items-center gap-2">
              <Check
                className={`h-3.5 w-3.5 ${
                  hasMinLength ? 'text-emerald-600' : 'text-muted-foreground/40'
                }`}
              />
              <span className={hasMinLength ? 'text-foreground' : ''}>
                At least 8 characters
              </span>
            </li>
            <li className="flex items-center gap-2">
              <Check
                className={`h-3.5 w-3.5 ${
                  passwordsMatch
                    ? 'text-emerald-600'
                    : 'text-muted-foreground/40'
                }`}
              />
              <span className={passwordsMatch ? 'text-foreground' : ''}>
                Passwords match
              </span>
            </li>
          </ul>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={submitting}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log out
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {submitting ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
