import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, Eye, EyeOff, KeyRound } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { Modal } from '../components/common/Modal';
import { Spinner } from '../components/common/UI';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi, getErrorMessage } from '../api/client';

export const LoginPage = () => {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Forgot / Reset password modal
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [devNote, setDevNote] = useState('');

  useEffect(() => {
    const tokenFromUrl = searchParams.get('resetToken');
    if (tokenFromUrl) {
      setResetToken(tokenFromUrl);
      setResetMode(true);
      setForgotOpen(true);
    }
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      toast.success('Welcome back!');
      navigate('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setResetBusy(true);
    setDevNote('');
    try {
      const { data } = await authApi.forgotPassword(forgotEmail.trim());
      toast.success(data.message);
      if (data.devResetToken) {
        setResetToken(data.devResetToken);
        setDevNote(data.devResetNote || 'Dev reset token filled automatically.');
        setResetMode(true);
      } else {
        setForgotOpen(false);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setResetBusy(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.warning('New password must be at least 8 characters.');
      return;
    }
    setResetBusy(true);
    try {
      const { data } = await authApi.resetPassword({ token: resetToken.trim(), newPassword });
      toast.success(data.message || 'Password reset! Please sign in.');
      setForgotOpen(false);
      setResetMode(false);
      setNewPassword('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-block">
            <BrandLogo />
          </Link>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Sign in to DocuVault
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Access your private documents and AI assistant
          </p>
        </div>

        <div className="card p-6 sm:p-8">
          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotEmail(email);
                    setResetMode(false);
                    setDevNote('');
                    setForgotOpen(true);
                  }}
                  className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? <Spinner className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-semibold text-brand-600 dark:text-brand-400 hover:underline">
              Create one
            </Link>
          </p>
        </div>
      </div>

      {/* Forgot / Reset Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title={resetMode ? 'Set New Password' : 'Reset Password'}
        subtitle={
          resetMode
            ? 'Enter your reset token and choose a new password.'
            : 'Enter your registered email to receive a password reset link.'
        }
        maxWidth="max-w-md"
      >
        {!resetMode ? (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div>
              <label className="label">Email Address</label>
              <input
                type="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="you@example.com"
                className="input"
                required
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setResetMode(true)}
                className="text-xs text-slate-500 hover:text-brand-600"
              >
                I already have a token
              </button>
              <button type="submit" disabled={resetBusy} className="btn-primary">
                {resetBusy ? <Spinner className="w-4 h-4" /> : <KeyRound className="w-4 h-4" />}
                Send Reset Link
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            {devNote && (
              <div className="rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-800 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
                {devNote}
              </div>
            )}
            <div>
              <label className="label">Reset Token</label>
              <input
                type="text"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                className="input font-mono text-xs"
                required
              />
            </div>
            <div>
              <label className="label">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="input"
                minLength={8}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResetMode(false)} className="btn-secondary">
                Back
              </button>
              <button type="submit" disabled={resetBusy} className="btn-primary">
                {resetBusy ? 'Resetting...' : 'Reset Password'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
