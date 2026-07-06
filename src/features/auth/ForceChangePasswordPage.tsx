import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import logoLogin from '../../assets/logo_login.png';
import { authApi } from '../../config/api/auth.api';
import { settingsApi } from '../../config/api/settings.api';
import { useAuth } from '../../hooks/useAuth';
import { getDefaultLandingRoute } from '../../utils/permissions';

export default function ForceChangePasswordPage() {
  const navigate = useNavigate();
  const { user, refreshUser, logout } = useAuth();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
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

  const handleSubmit = async (event: FormEvent) => {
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

    setSubmitting(true);
    try {
      await authApi.changePassword({
        newPassword,
        confirmPassword,
      });
      await refreshUser();
      toast.success('Password updated successfully. Welcome to Jonbrix!');
      navigate(getDefaultLandingRoute(user), { replace: true });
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
      <section className="w-full max-w-[420px] rounded-2xl border border-border bg-card p-6 sm:p-7 shadow-sm">
        <div className="flex items-center gap-3 pb-5 border-b border-border">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-white p-1.5">
            <img
              src={logoLogin}
              alt="JONBRIX"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              Set your new password
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              Signed in as{' '}
              <span className="font-medium text-foreground">
                {user?.fullName || user?.username}
              </span>
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mt-5 space-y-4"
        >
          <p className="text-sm text-muted-foreground leading-relaxed">
            Create a strong personal password to finish setting up your account.
          </p>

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
                autoFocus
                disabled={submitting}
                placeholder="Enter new password"
                className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-10 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-500"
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
                className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-10 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-500"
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

          <div className="rounded-lg border border-border/70 bg-muted/30 p-3.5">
            <p className="mb-2 text-xs font-medium text-foreground">
              Password requirements
            </p>
            <ul className="grid grid-cols-1 gap-y-1.5 gap-x-3 sm:grid-cols-2 text-xs">
              {requirements.map((req) => (
                <li key={req.label} className="flex items-center gap-1.5">
                  <Check
                    className={`h-3.5 w-3.5 shrink-0 ${
                      req.met
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-muted-foreground/35'
                    }`}
                  />
                  <span
                    className={
                      req.met ? 'text-foreground' : 'text-muted-foreground'
                    }
                  >
                    {req.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>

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
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log out</span>
            </button>
            <button
              type="submit"
              disabled={submitting || !isPasswordValid || !passwordsMatch}
              className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-45 disabled:cursor-not-allowed dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {submitting ? 'Saving...' : 'Save New Password'}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
