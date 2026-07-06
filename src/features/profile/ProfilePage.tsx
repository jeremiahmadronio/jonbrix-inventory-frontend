import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { format, isToday, isYesterday, parseISO } from 'date-fns';
import {
  Camera,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Pencil,
  Smartphone,
} from 'lucide-react';
import { toast } from 'sonner';
import defaultCoverBg from '../../assets/profile-cover-shop.svg';
import { BaseModal } from '../../components/ui';
import { authApi } from '../../config/api/auth.api';
import {
  profileApi,
  type MfaSetupResponse,
  type ProfileActivityItem,
} from '../../config/api/profile.api';
import { settingsApi } from '../../config/api/settings.api';
import { useAuth } from '../../hooks/useAuth';

function getInitials(name?: string | null): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatActivityTime(iso: string): string {
  try {
    const date = parseISO(iso);
    if (isToday(date)) return `Today at ${format(date, 'h:mm a')}`;
    if (isYesterday(date)) return `Yesterday at ${format(date, 'h:mm a')}`;
    return format(date, 'MMM d, yyyy · h:mm a');
  } catch {
    return iso;
  }
}

function formatActivityLabel(item: ProfileActivityItem): string {
  if (item.details && item.details.trim()) return item.details.trim();
  return item.action
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = Boolean(
    user?.isRootAdmin || user?.role?.toLowerCase() === 'administrator'
  );

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [editing, setEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [fullName, setFullName] = useState(
    user?.fullName || user?.username || 'User'
  );
  const [email, setEmail] = useState(user?.email || '');
  const [address, setAddress] = useState(user?.address || '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    user?.avatarUrl ?? null
  );
  const [totpEnabled, setTotpEnabled] = useState(Boolean(user?.totpEnabled));
  const [recentActivity, setRecentActivity] = useState<ProfileActivityItem[]>(
    []
  );

  // Saved snapshot for Cancel
  const [savedSnapshot, setSavedSnapshot] = useState({
    fullName: user?.fullName || user?.username || 'User',
    email: user?.email || '',
    address: user?.address || '',
  });

  // Change password modal
  const [pwdOpen, setPwdOpen] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [enforceStrongPwd, setEnforceStrongPwd] = useState(true);

  // Admin-only 2FA modals
  const [mfaSetupOpen, setMfaSetupOpen] = useState(false);
  const [mfaSetupLoading, setMfaSetupLoading] = useState(false);
  const [mfaSetupData, setMfaSetupData] = useState<MfaSetupResponse | null>(
    null
  );
  const [mfaCode, setMfaCode] = useState('');
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [mfaSubmitting, setMfaSubmitting] = useState(false);

  const [mfaDisableOpen, setMfaDisableOpen] = useState(false);
  const [mfaDisablePwd, setMfaDisablePwd] = useState('');
  const [showDisablePwd, setShowDisablePwd] = useState(false);
  const [mfaDisableError, setMfaDisableError] = useState<string | null>(null);

  const reloadProfile = async () => {
    const res = await profileApi.getProfile();
    if (!res.data) return;
    const u = res.data.user;
    const nextFullName = u.fullName || u.username || 'User';
    const nextEmail = u.email || '';
    const nextAddress = u.address || '';
    setFullName(nextFullName);
    setEmail(nextEmail);
    setAddress(nextAddress);
    setAvatarUrl(u.avatarUrl ?? null);
    setTotpEnabled(Boolean(u.totpEnabled));
    setRecentActivity(res.data.recentActivity || []);
    setSavedSnapshot({
      fullName: nextFullName,
      email: nextEmail,
      address: nextAddress,
    });
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [res, settingsRes] = await Promise.all([
          profileApi.getProfile(),
          settingsApi.getSystemSettings().catch(() => null),
        ]);
        if (cancelled) return;
        if (settingsRes?.data) {
          setEnforceStrongPwd(Boolean(settingsRes.data.enforceStrongPassword));
        }
        if (!res.data) return;
        const u = res.data.user;
        const nextFullName = u.fullName || u.username || 'User';
        const nextEmail = u.email || '';
        const nextAddress = u.address || '';
        setFullName(nextFullName);
        setEmail(nextEmail);
        setAddress(nextAddress);
        setAvatarUrl(u.avatarUrl ?? null);
        setTotpEnabled(Boolean(u.totpEnabled));
        setRecentActivity(res.data.recentActivity || []);
        setSavedSnapshot({
          fullName: nextFullName,
          email: nextEmail,
          address: nextAddress,
        });
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : 'Failed to load profile.'
          );
        }
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const hasMinLength = newPwd.length >= (enforceStrongPwd ? 8 : 6);
  const hasUpper = /[A-Z]/.test(newPwd);
  const hasLower = /[a-z]/.test(newPwd);
  const hasDigit = /\d/.test(newPwd);
  const hasSpecial = /[^A-Za-z0-9]/.test(newPwd);
  const passwordsMatch = confirmPwd.length > 0 && newPwd === confirmPwd;
  const isPasswordValid = enforceStrongPwd
    ? hasMinLength && hasUpper && hasLower && hasDigit && hasSpecial
    : hasMinLength;

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!fullName.trim()) {
      toast.error('Full name cannot be empty.');
      return;
    }

    setSavingProfile(true);
    try {
      await profileApi.updateProfile({
        fullName: fullName.trim(),
        email: email.trim() || undefined,
        address: address.trim() || undefined,
      });
      await Promise.all([reloadProfile(), refreshUser()]);
      setEditing(false);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file (PNG, JPG, WEBP, or GIF).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be 2MB or smaller.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      await profileApi.updateAvatar(dataUrl);
      await Promise.all([reloadProfile(), refreshUser()]);
      toast.success('Profile picture updated.');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update profile picture.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSavePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPwdError(null);
    if (!currentPwd) {
      setPwdError('Enter your current password.');
      return;
    }
    if (!isPasswordValid) {
      setPwdError(
        enforceStrongPwd
          ? 'Password must be at least 8 characters with uppercase, lowercase, number, and special character.'
          : 'Password must be at least 6 characters.'
      );
      return;
    }
    if (!passwordsMatch) {
      setPwdError('Passwords do not match.');
      return;
    }

    setSavingPwd(true);
    try {
      await authApi.changePassword({
        currentPassword: currentPwd,
        newPassword: newPwd,
        confirmPassword: confirmPwd,
      });
      setPwdOpen(false);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      await reloadProfile();
      toast.success('Password updated successfully.');
    } catch (err) {
      setPwdError(
        err instanceof Error ? err.message : 'Failed to update password.'
      );
    } finally {
      setSavingPwd(false);
    }
  };

  const handleOpenEnableMfa = async () => {
    setMfaError(null);
    setMfaCode('');
    setMfaSetupData(null);
    setMfaSetupOpen(true);
    setMfaSetupLoading(true);
    try {
      const res = await profileApi.setupMfa();
      if (res.data) {
        setMfaSetupData(res.data);
      }
    } catch (err) {
      setMfaError(
        err instanceof Error ? err.message : 'Failed to initialize 2FA setup.'
      );
    } finally {
      setMfaSetupLoading(false);
    }
  };

  const handleConfirmEnableMfa = async (event: FormEvent) => {
    event.preventDefault();
    if (!mfaSetupData) return;
    const cleanCode = mfaCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setMfaError('Enter the 6-digit code from your authenticator app.');
      return;
    }

    setMfaError(null);
    setMfaSubmitting(true);
    try {
      await profileApi.enableMfa({
        secret: mfaSetupData.secret,
        code: cleanCode,
      });
      await Promise.all([reloadProfile(), refreshUser()]);
      setMfaSetupOpen(false);
      setMfaCode('');
      setMfaSetupData(null);
      toast.success('Two-Factor Authentication enabled.');
    } catch (err) {
      setMfaError(
        err instanceof Error ? err.message : 'Invalid authentication code.'
      );
    } finally {
      setMfaSubmitting(false);
    }
  };

  const handleConfirmDisableMfa = async (event: FormEvent) => {
    event.preventDefault();
    if (!mfaDisablePwd) {
      setMfaDisableError('Enter your current password to disable 2FA.');
      return;
    }

    setMfaDisableError(null);
    setMfaSubmitting(true);
    try {
      await profileApi.disableMfa({ currentPassword: mfaDisablePwd });
      await Promise.all([reloadProfile(), refreshUser()]);
      setMfaDisableOpen(false);
      setMfaDisablePwd('');
      toast.success('Two-Factor Authentication disabled.');
    } catch (err) {
      setMfaDisableError(
        err instanceof Error ? err.message : 'Failed to disable 2FA.'
      );
    } finally {
      setMfaSubmitting(false);
    }
  };

  const handleCopySecret = async () => {
    if (!mfaSetupData?.secret) return;
    try {
      await navigator.clipboard.writeText(mfaSetupData.secret);
      toast.success('Setup key copied to clipboard.');
    } catch {
      toast.error('Unable to copy setup key.');
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Hidden Avatar File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleAvatarSelected}
        className="hidden"
      />

      {/* Full-Width Profile Hero Card */}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="relative h-52 sm:h-64 lg:h-72 w-full overflow-hidden bg-[#0b0b0e]">
          <img
            src={defaultCoverBg}
            alt="Profile cover background"
            className="h-full w-full object-cover object-center"
          />
        </div>

        <div className="px-5 pb-5 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              {/* Avatar overlaps the cover edge cleanly */}
              <div className="relative -mt-12 shrink-0">
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-card bg-zinc-900 text-2xl font-bold text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(fullName)
                  )}
                </div>
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  title="Change profile picture"
                  aria-label="Change profile picture"
                  className="absolute bottom-0.5 right-0.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-border bg-white dark:bg-zinc-900 text-foreground shadow-xs hover:bg-muted transition-colors disabled:opacity-60"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {/* Name & meta sit 100% cleanly on the card surface below cover */}
              <div className="min-w-0 pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-bold tracking-tight text-foreground">
                    {fullName}
                  </h1>
                  <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-xs font-medium text-foreground">
                    {user?.role || 'Administrator'}
                  </span>
                </div>
                <p className="mt-1 font-mono text-sm font-medium tracking-wide text-muted-foreground tabular-nums">
                  {user?.employeeCode || 'EMP-0001'}
                </p>
              </div>
            </div>

            {!editing && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 self-start rounded-lg border border-border bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors sm:self-center"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit Profile</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Balanced 2-Column Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Personal Info + Account Security */}
        <div className="space-y-6 lg:col-span-7">
          {/* Personal Information Card */}
          <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="border-b border-border pb-3.5">
              <h2 className="text-base font-semibold text-foreground">
                Personal Information
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Basic contact and account details on file
              </p>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-foreground">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={!editing || savingProfile}
                    className={`h-10 w-full rounded-lg border border-border px-3 text-sm outline-none transition-colors ${
                      editing
                        ? 'bg-white dark:bg-zinc-900 text-foreground focus:border-zinc-400 dark:focus:border-zinc-500'
                        : 'bg-background text-muted-foreground cursor-default'
                    }`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-foreground">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={!editing || savingProfile}
                    placeholder="No email set"
                    className={`h-10 w-full rounded-lg border border-border px-3 text-sm outline-none transition-colors ${
                      editing
                        ? 'bg-white dark:bg-zinc-900 text-foreground focus:border-zinc-400 dark:focus:border-zinc-500'
                        : 'bg-background text-muted-foreground cursor-default'
                    }`}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-sm font-medium text-foreground">
                    Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    disabled={!editing || savingProfile}
                    placeholder="No address set"
                    className={`h-10 w-full rounded-lg border border-border px-3 text-sm outline-none transition-colors ${
                      editing
                        ? 'bg-white dark:bg-zinc-900 text-foreground focus:border-zinc-400 dark:focus:border-zinc-500'
                        : 'bg-background text-muted-foreground cursor-default'
                    }`}
                  />
                </div>
              </div>

              {editing && (
                <div className="flex justify-end gap-2 border-t border-border pt-4">
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={() => {
                      setFullName(savedSnapshot.fullName);
                      setEmail(savedSnapshot.email);
                      setAddress(savedSnapshot.address);
                      setEditing(false);
                    }}
                    className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground hover:bg-muted transition-colors disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors disabled:opacity-60"
                  >
                    {savingProfile && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>Save Changes</span>
                  </button>
                </div>
              )}
            </form>
          </section>

          {/* Security Card */}
          <section className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
            <div className="border-b border-border pb-3.5">
              <h2 className="text-base font-semibold text-foreground">
                Account Security
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {isAdmin
                  ? 'Password management and two-factor authentication'
                  : 'Manage your account password'}
              </p>
            </div>

            <div className="divide-y divide-border/70">
              <div className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Password
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Use a strong password with uppercase, lowercase, number,
                      and symbol.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPwdError(null);
                    setCurrentPwd('');
                    setNewPwd('');
                    setConfirmPwd('');
                    setPwdOpen(true);
                  }}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  Change Password
                </button>
              </div>

              {/* Admin-only Two-Factor Authentication (2FA) */}
              {isAdmin && (
                <div className="flex flex-col gap-3 py-3 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <Smartphone className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-foreground">
                          Two-Factor Authentication (2FA)
                        </p>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            totpEnabled
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400'
                              : 'border-border bg-muted/50 text-muted-foreground'
                          }`}
                        >
                          {totpEnabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Add an extra verification step using an authenticator
                        app.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (totpEnabled) {
                        setMfaDisableError(null);
                        setMfaDisablePwd('');
                        setMfaDisableOpen(true);
                      } else {
                        void handleOpenEnableMfa();
                      }
                    }}
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                  >
                    {totpEnabled ? 'Disable 2FA' : 'Enable 2FA'}
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Recent Account Activity */}
        <section className="rounded-xl border border-border bg-card p-5 sm:p-6 lg:col-span-5">
          <div className="border-b border-border pb-3.5">
            <h2 className="text-base font-semibold text-foreground">
              Recent Account Activity
            </h2>
          </div>

          {loadingProfile ? (
            <div className="flex items-center justify-center py-10 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
          ) : recentActivity.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No recent account activity recorded yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border/70">
              {recentActivity.slice(0, 6).map((item) => (
                <div key={item.logId} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm text-foreground">
                    {formatActivityLabel(item)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatActivityTime(item.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Change Password Modal */}
      <BaseModal
        isOpen={pwdOpen}
        onClose={() => setPwdOpen(false)}
        title="Change Password"
        maxWidth="md"
      >
        <form onSubmit={handleSavePassword} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">
              Current Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                required
                className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-10 text-sm text-foreground outline-none focus:border-zinc-400"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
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
            <label className="text-sm font-medium text-foreground">
              New Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                required
                className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-10 text-sm text-foreground outline-none focus:border-zinc-400"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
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
            <label className="text-sm font-medium text-foreground">
              Confirm New Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                required
                className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-10 text-sm text-foreground outline-none focus:border-zinc-400"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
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

          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-muted/30 p-3 text-xs">
            {(enforceStrongPwd
              ? [
                  { ok: hasMinLength, label: '8+ characters' },
                  { ok: hasUpper, label: 'Uppercase (A-Z)' },
                  { ok: hasLower, label: 'Lowercase (a-z)' },
                  { ok: hasDigit, label: 'Number (0-9)' },
                  { ok: hasSpecial, label: 'Special symbol' },
                  { ok: passwordsMatch, label: 'Passwords match' },
                ]
              : [
                  { ok: hasMinLength, label: '6+ characters' },
                  { ok: passwordsMatch, label: 'Passwords match' },
                ]
            ).map((rule) => (
              <div
                key={rule.label}
                className={`flex items-center gap-1.5 ${
                  rule.ok
                    ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                    : 'text-muted-foreground'
                }`}
              >
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>{rule.label}</span>
              </div>
            ))}
          </div>

          {pwdError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              {pwdError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              disabled={savingPwd}
              onClick={() => setPwdOpen(false)}
              className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPwd}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors disabled:opacity-60"
            >
              {savingPwd && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Update Password</span>
            </button>
          </div>
        </form>
      </BaseModal>

      {/* Admin-Only Enable 2FA Modal */}
      {isAdmin && (
        <BaseModal
          isOpen={mfaSetupOpen}
          onClose={() => setMfaSetupOpen(false)}
          title="Enable Two-Factor Authentication"
          maxWidth="md"
        >
          {mfaSetupLoading ? (
            <div className="flex items-center justify-center py-10 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : mfaSetupData ? (
            <form onSubmit={handleConfirmEnableMfa} className="space-y-4">
              <p className="text-xs text-muted-foreground">
                Scan the QR code below using Google Authenticator or Microsoft
                Authenticator, or enter the setup key manually.
              </p>

              <div className="flex justify-center rounded-xl border border-border bg-white p-4">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                    mfaSetupData.otpauthUrl
                  )}`}
                  alt="2FA Authenticator QR Code"
                  className="h-44 w-44"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Manual Setup Key
                </label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded-lg border border-border bg-muted/40 px-3 py-2 font-mono text-xs font-semibold tracking-wider text-foreground">
                    {mfaSetupData.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopySecret()}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  6-Digit Verification Code{' '}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) =>
                    setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="000000"
                  required
                  className="h-11 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-center font-mono text-lg font-semibold tracking-[0.35em] text-foreground outline-none focus:border-zinc-400"
                />
              </div>

              {mfaError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {mfaError}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  disabled={mfaSubmitting}
                  onClick={() => setMfaSetupOpen(false)}
                  className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={mfaSubmitting || mfaCode.length !== 6}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors disabled:opacity-60"
                >
                  {mfaSubmitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Verify &amp; Enable</span>
                </button>
              </div>
            </form>
          ) : (
            <p className="py-6 text-center text-xs text-red-600 dark:text-red-400">
              {mfaError || 'Unable to load 2FA setup.'}
            </p>
          )}
        </BaseModal>
      )}

      {/* Admin-Only Disable 2FA Modal */}
      {isAdmin && (
        <BaseModal
          isOpen={mfaDisableOpen}
          onClose={() => setMfaDisableOpen(false)}
          title="Disable Two-Factor Authentication"
          maxWidth="sm"
        >
          <form onSubmit={handleConfirmDisableMfa} className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Enter your current password to turn off Two-Factor Authentication
              for your administrator account.
            </p>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">
                Current Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showDisablePwd ? 'text' : 'password'}
                  value={mfaDisablePwd}
                  onChange={(e) => setMfaDisablePwd(e.target.value)}
                  required
                  className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-10 text-sm text-foreground outline-none focus:border-zinc-400"
                />
                <button
                  type="button"
                  onClick={() => setShowDisablePwd((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                >
                  {showDisablePwd ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {mfaDisableError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {mfaDisableError}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                disabled={mfaSubmitting}
                onClick={() => setMfaDisableOpen(false)}
                className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground hover:bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={mfaSubmitting}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 transition-colors disabled:opacity-60"
              >
                {mfaSubmitting && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>Disable 2FA</span>
              </button>
            </div>
          </form>
        </BaseModal>
      )}
    </div>
  );
}
