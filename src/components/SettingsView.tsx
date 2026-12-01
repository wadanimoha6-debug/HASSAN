import React, { useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, User } from 'firebase/auth';
import { BellRing, Camera, Download, Moon, Plus, ShieldCheck, Sun, Trash2, Upload } from 'lucide-react';
import {
  AuditLog,
  ProfileVisibility,
  ThemeMode,
  TIMEZONE_OPTIONS,
  Trade,
  TradingAccount,
  UserProfile,
} from '../types/trading.ts';
import {
  buildOtpAuthUri,
  compressImageToDataUrl,
  generateTotpCode,
  generateTotpSecret,
  verifyTotpCode,
} from '../lib/firebase.ts';
import {
  createDemoWorkspaceForUser,
  deleteAccountWithData,
  patchProfile,
  writeAuditLog,
} from '../lib/firestoreService.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { triggerDeviceNotification } from '../hooks/usePWAInstall.ts';

interface SettingsViewProps {
  user: User;
  profile: UserProfile | null;
  accounts: TradingAccount[];
  activeAccount: TradingAccount | null;
  trades: Trade[];
  auditLogs: AuditLog[];
  onAddAccount: () => void;
  onSelectAccount: (accountId: string) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  profile,
  accounts,
  activeAccount,
  trades,
  auditLogs,
  onAddAccount,
  onSelectAccount,
  theme,
  onToggleTheme,
}) => {
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [timezone, setTimezone] = useState(profile?.timezone || 'America/New_York');
  const [photoDataUrl, setPhotoDataUrl] = useState(profile?.photoDataUrl || '');
  const [profileVisibility, setProfileVisibility] = useState<ProfileVisibility>(
    profile?.profileVisibility || 'PUBLIC'
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [notifStatus, setNotifStatus] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  // Password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  // 2FA TOTP Setup
  const [pendingSecret, setPendingSecret] = useState('');
  const [previewCode, setPreviewCode] = useState('');
  const [totpInput, setTotpInput] = useState('');
  const [totpMsg, setTotpMsg] = useState<string | null>(null);
  const [totpErr, setTotpErr] = useState<string | null>(null);

  const isPasswordProvider = user.providerData.some((p) => p.providerId === 'password');

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file, 320, 60000);
    setPhotoDataUrl(dataUrl);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      await patchProfile(user.uid, {
        fullName: fullName.trim() || 'Trader',
        username: username.trim() || 'trader',
        timezone,
        photoDataUrl: photoDataUrl || undefined,
        profileVisibility,
      });
      await writeAuditLog(user.uid, 'UPDATE_PROFILE', 'UserProfile', user.uid, 'Updated profile settings');
      setProfileMsg('Profile & visibility saved.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
    if (perm === 'granted') {
      await triggerDeviceNotification(
        'RISK RAZOR Alerts Active',
        'Admin news & trade alerts will now appear on your mobile & desktop screen.',
        'rr-settings-notif'
      );
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr(null);
    setPwMsg(null);
    if (!user.email || newPassword.length < 8) {
      setPwErr('New password must be at least 8 characters.');
      return;
    }
    try {
      const cred = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, newPassword);
      await writeAuditLog(user.uid, 'CHANGE_PASSWORD', 'UserProfile', user.uid, 'Password updated');
      setPwMsg('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Failed to update password.');
    }
  };

  const handleStart2FA = async () => {
    const sec = generateTotpSecret();
    setPendingSecret(sec);
    const code = await generateTotpCode(sec);
    setPreviewCode(code);
    setTotpErr(null);
    setTotpMsg(null);
  };

  const handleVerifyEnable2FA = async () => {
    setTotpErr(null);
    const ok = await verifyTotpCode(pendingSecret, totpInput);
    if (!ok) {
      setTotpErr('Invalid 6-digit TOTP code. Verify your authenticator clock and try again.');
      return;
    }
    await patchProfile(user.uid, { twoFactorEnabled: true, twoFactorSecret: pendingSecret });
    await writeAuditLog(user.uid, 'ENABLE_2FA', 'UserProfile', user.uid, 'Enabled TOTP Two-Factor Authentication');
    setPendingSecret('');
    setTotpInput('');
    setTotpMsg('Two-Factor Authentication enabled.');
  };

  const handleDisable2FA = async () => {
    await patchProfile(user.uid, { twoFactorEnabled: false, twoFactorSecret: '' });
    await writeAuditLog(user.uid, 'DISABLE_2FA', 'UserProfile', user.uid, 'Disabled TOTP Two-Factor Authentication');
    setTotpMsg('Two-Factor Authentication disabled.');
  };

  const handleExportBackupJson = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      profile,
      accounts,
      trades,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `risk_razor_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cardCls = 'bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl p-5';
  const inputCls = 'w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white';

  return (
    <div className="space-y-6">
      {/* App Appearance, PWA Download & Push Notifications Strip */}
      <div className={`${cardCls} flex flex-col lg:flex-row lg:items-center justify-between gap-4`}>
        <div>
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">
            App Experience, Theme & Mobile Alerts
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Switch between Dark & White Light theme, install RISK RAZOR as a mobile/desktop app, and enable background notifications
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#171B23] text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 flex items-center gap-1.5"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{theme === 'dark' ? 'Switch to White Mode' : 'Switch to Dark Mode'}</span>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={handleEnableNotifications}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              notifStatus === 'granted'
                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-sky-600 hover:bg-sky-500 text-white'
            }`}
          >
            <BellRing className="w-3.5 h-3.5" />
            <span>{notifStatus === 'granted' ? 'Alerts Enabled' : 'Enable Notifications'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Settings + Photo Upload / Camera Capture */}
        <form onSubmit={handleSaveProfile} className={`${cardCls} space-y-4`}>
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">Trader Profile & Avatar</h3>
          {profileMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{profileMsg}</p>}
          <div className="flex flex-wrap items-center gap-3">
            {photoDataUrl ? (
              <img src={photoDataUrl} alt="Profile avatar" className="w-16 h-16 rounded-full object-cover border border-slate-300 dark:border-white/15" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-[#090B0E] border border-slate-300 dark:border-white/15 flex items-center justify-center font-bold text-slate-700 dark:text-slate-300">
                {(fullName || 'RR').slice(0, 2).toUpperCase()}
              </div>
            )}
            <label className="px-3 py-2 bg-slate-100 dark:bg-[#171B23] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/5 cursor-pointer flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" /> Upload Photo
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </label>
            <label className="px-3 py-2 bg-slate-100 dark:bg-[#171B23] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/5 cursor-pointer flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5" /> Take Selfie / Photo
              <input type="file" accept="image/*" capture="user" onChange={handleAvatarUpload} className="hidden" />
            </label>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">Full Name</label>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">Username</label>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className={inputCls} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">Email</label>
              <input type="text" disabled value={user.email || ''} className="w-full px-3 py-2 bg-slate-100 dark:bg-[#090B0E]/60 border border-slate-200 dark:border-white/5 rounded-lg text-xs text-slate-500 dark:text-slate-400" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500 dark:text-slate-400">Default Timezone</label>
              <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputCls}>
                {TIMEZONE_OPTIONS.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="text-xs text-slate-500 dark:text-slate-400 block">
              Profile Privacy (Public vs Private)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setProfileVisibility('PUBLIC')}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                  profileVisibility === 'PUBLIC'
                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-50 dark:bg-[#090B0E] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                }`}
              >
                Public (Photo & Bio Visible)
              </button>
              <button
                type="button"
                onClick={() => setProfileVisibility('PRIVATE')}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                  profileVisibility === 'PRIVATE'
                    ? 'bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-50 dark:bg-[#090B0E] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                }`}
              >
                Private (Friend Request Only)
              </button>
            </div>
          </div>

          <button type="submit" disabled={savingProfile} className="px-4 py-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:opacity-90">
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        {/* Security: Password & 2FA */}
        <div className={`${cardCls} space-y-5`}>
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">Security & Two-Factor Authentication</h3>

          {isPasswordProvider ? (
            <form onSubmit={handleChangePassword} className="space-y-3 border-b border-slate-200 dark:border-white/[0.08] pb-4">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">Change Password</p>
              {pwErr && <p className="text-xs text-red-600 dark:text-red-400">{pwErr}</p>}
              {pwMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{pwMsg}</p>}
              <div className="grid sm:grid-cols-2 gap-3">
                <input type="password" required placeholder="Current Password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={inputCls} />
                <input type="password" required placeholder="New Password (8+ chars)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputCls} />
              </div>
              <button type="submit" className="px-3.5 py-2 bg-slate-100 dark:bg-[#171B23] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-900 dark:text-white rounded-lg hover:bg-slate-200 dark:hover:bg-white/5">
                Update Password
              </button>
            </form>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/[0.08] pb-4">
              Signed in via Google OAuth. Password management is handled by your Google Account security settings.
            </p>
          )}

          {/* 2FA */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className={`w-4 h-4 ${profile?.twoFactorEnabled ? 'text-emerald-500' : 'text-slate-400'}`} />
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Authenticator App 2FA (TOTP) · {profile?.twoFactorEnabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              {profile?.twoFactorEnabled ? (
                <button type="button" onClick={handleDisable2FA} className="px-3 py-1.5 text-xs text-red-600 dark:text-red-400 border border-red-500/30 rounded-lg hover:bg-red-500/10">
                  Disable 2FA
                </button>
              ) : (
                !pendingSecret && (
                  <button type="button" onClick={handleStart2FA} className="px-3 py-1.5 text-xs bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold rounded-lg hover:opacity-90">
                    Enable 2FA
                  </button>
                )
              )}
            </div>

            {totpMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{totpMsg}</p>}
            {totpErr && <p className="text-xs text-red-600 dark:text-red-400">{totpErr}</p>}

            {pendingSecret && (
              <div className="p-3 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg space-y-2.5 text-xs">
                <p className="text-slate-700 dark:text-slate-300">Add this Base32 secret to Google Authenticator / Authy, then verify with a 6-digit code:</p>
                <p className="font-mono text-sky-600 dark:text-sky-400 break-all">{pendingSecret}</p>
                <p className="text-[11px] text-slate-500 font-mono break-all">URI: {buildOtpAuthUri(user.email || 'trader', pendingSecret)}</p>
                <p className="text-[11px] text-slate-500 font-mono">Current step check code: {previewCode}</p>
                <div className="flex items-center gap-2">
                  <input type="text" maxLength={6} value={totpInput} onChange={(e) => setTotpInput(e.target.value)} placeholder="6-digit code" className="w-32 px-3 py-1.5 bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/10 rounded text-xs font-mono text-slate-900 dark:text-white" />
                  <button type="button" onClick={handleVerifyEnable2FA} className="px-3 py-1.5 bg-emerald-500 text-slate-950 font-semibold rounded text-xs">
                    Verify & Activate
                  </button>
                  <button type="button" onClick={() => setPendingSecret('')} className="px-2 py-1.5 text-slate-500 text-xs">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Multi-Account Manager & Data Backup */}
      <div className={`${cardCls} space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-display font-semibold text-slate-900 dark:text-white">Trading Accounts & Backups</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Manage Prop Firm, Live, Personal, and clearly labeled Demo accounts</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBackupJson}
              className="px-3 py-2 bg-slate-100 dark:bg-[#171B23] border border-slate-200 dark:border-white/10 text-xs text-slate-800 dark:text-slate-200 rounded-lg hover:bg-slate-200 dark:hover:bg-white/5 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Backup JSON
            </button>
            <button
              type="button"
              onClick={async () => {
                const id = await createDemoWorkspaceForUser(user.uid, timezone);
                onSelectAccount(id);
              }}
              className="px-3 py-2 bg-slate-100 dark:bg-[#171B23] border border-slate-200 dark:border-white/10 text-xs text-amber-600 dark:text-amber-300 rounded-lg hover:bg-slate-200 dark:hover:bg-white/5"
            >
              + Add Demo Sample Account
            </button>
            <button
              type="button"
              onClick={onAddAccount}
              className="px-3.5 py-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:opacity-90 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> New Account
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
          {accounts.map((acc) => (
            <div key={acc.id} className="py-3 flex items-center justify-between gap-4 text-xs">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {acc.name} {activeAccount?.id === acc.id && <span className="text-sky-600 dark:text-sky-400 font-mono ml-2">ACTIVE</span>}
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  {acc.accountType} · {acc.brokerName} · {acc.currency} {acc.startingBalance.toLocaleString()} · Leverage {acc.leverage}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {activeAccount?.id !== acc.id && (
                  <button type="button" onClick={() => onSelectAccount(acc.id)} className="px-2.5 py-1 bg-slate-100 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
                    Switch
                  </button>
                )}
                {accounts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteAccountWithData(user.uid, acc.id, acc.name)}
                    className="p-1.5 text-slate-400 hover:text-red-500"
                    title="Delete account"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Audit Logs */}
      <div className={`${cardCls} space-y-3`}>
        <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-white">Security & Activity Audit Log</h3>
        <div className="max-h-60 overflow-y-auto divide-y divide-slate-200 dark:divide-white/[0.05] text-xs">
          {auditLogs.length === 0 ? (
            <p className="text-slate-500 py-4">No audit events recorded yet.</p>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="py-2 flex items-center justify-between gap-4">
                <div>
                  <span className="font-mono text-sky-600 dark:text-sky-400 mr-2">{log.action}</span>
                  <span className="text-slate-700 dark:text-slate-300">{log.summary}</span>
                </div>
                <span className="font-mono text-[11px] text-slate-500 shrink-0">{log.entityType}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
