import React, { useState } from 'react';
import { Save, KeyRound, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi, getErrorMessage } from '../api/client';
import { Badge } from '../components/common/UI';
import { formatBytes, formatDate } from '../utils/format';

export const ProfilePage = () => {
  const { user, updateUserState } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await authApi.updateProfile({ name: name.trim(), bio: bio.trim() });
      updateUserState(data.user);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.warning('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.warning('Passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      const { data } = await authApi.changePassword({ currentPassword, newPassword });
      toast.success(data.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingPw(false);
    }
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Profile</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Manage your personal details and account security.
        </p>
      </div>

      {/* Overview Card */}
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-500 text-white text-xl font-bold flex items-center justify-center shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{user?.name}</h2>
            <Badge variant="brand">
              <Shield className="w-3 h-3" /> {user?.role}
            </Badge>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">{user?.email}</p>
          <p className="text-xs text-slate-400 mt-1">
            Joined {formatDate(user?.createdAt)} · Storage: {formatBytes(user?.storageUsed || 0)} /{' '}
            {formatBytes(user?.storageQuota || 0)}
          </p>
        </div>
      </div>

      {/* Edit Profile */}
      <form onSubmit={handleSaveProfile} className="card p-6 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Account Information</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
              required
              minLength={2}
            />
          </div>
          <div>
            <label className="label">Email Address</label>
            <input type="email" value={user?.email || ''} className="input opacity-70" disabled />
          </div>
        </div>
        <div>
          <label className="label">Bio</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell us about your role or workspace..."
            className="input resize-none"
          />
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={savingProfile} className="btn-primary text-xs sm:text-sm">
            <Save className="w-4 h-4" /> {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="card p-6 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-slate-400" /> Change Password
        </h3>
        <div>
          <label className="label">Current Password</label>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="input"
            required
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="input"
              minLength={8}
              required
            />
          </div>
          <div>
            <label className="label">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input"
              required
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={savingPw} className="btn-secondary text-xs sm:text-sm">
            {savingPw ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  );
};
