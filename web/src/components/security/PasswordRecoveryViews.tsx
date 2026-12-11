import { useState } from 'react';
import type { FormEvent } from 'react';
import { changePassword, forgotPassword, forgotPasswordByPhone, resetPassword, resetPasswordByPhone } from '../../services/api';

interface ForgotResetProps {
  initialMode?: 'forgot' | 'reset';
  onBackToLogin: () => void;
}

export function ForgotResetPasswordView({ initialMode = 'forgot', onBackToLogin }: ForgotResetProps) {
  const [channel, setChannel] = useState<'email' | 'phone'>('email');
  const [mode, setMode] = useState<'forgot' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function handleForgot(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (channel === 'email') {
      if (!email.trim()) {
        setError('Email address is required.');
        return;
      }
    } else if (!/^\+[1-9]\d{6,14}$/.test(phone.trim())) {
      setError('Enter a valid phone number with country code (e.g. +919876543210).');
      return;
    }
    setLoading(true);
    try {
      const msg = channel === 'email'
        ? await forgotPassword(email.trim())
        : await forgotPasswordByPhone(phone.trim());
      setMessage(msg);
      setMode('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request password reset.');
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!token.trim()) {
      setError('Reset token is required.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const msg = channel === 'email'
        ? await resetPassword(token.trim(), newPassword)
        : await resetPasswordByPhone(phone.trim(), token.trim(), newPassword);
      setMessage(msg);
      setToken('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={mode === 'forgot' ? handleForgot : handleReset}>
        <div className="brand auth-brand">HRMS<span>Pro</span></div>
        <h1>{mode === 'forgot' ? 'Forgot password' : 'Reset password'}</h1>
        <p>
          {mode === 'forgot'
            ? 'Enter your email to receive a password reset token.'
            : 'Enter your reset token and choose a new password.'}
        </p>

        {error && <div className="error-message">{error}</div>}
        {message && <div className="success-message" style={{ padding: '10px 12px', borderRadius: 8, background: '#ecfdf5', color: '#065f46', marginBottom: 12 }}>{message}</div>}

        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            className={channel === 'email' ? 'primary-btn' : 'secondary-btn'}
            style={{ flex: 1 }}
            onClick={() => { setChannel('email'); setError(''); setMessage(''); }}
          >
            Email
          </button>
          <button
            type="button"
            className={channel === 'phone' ? 'primary-btn' : 'secondary-btn'}
            style={{ flex: 1 }}
            onClick={() => { setChannel('phone'); setError(''); setMessage(''); }}
          >
            Reset using Phone
          </button>
        </div>

        {mode === 'forgot' ? (
          <>
            {channel === 'email' ? (
              <>
                <label>Email address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@company.com"
                />
              </>
            ) : (
              <>
                <label>Registered phone number (with country code)</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="+919876543210"
                />
              </>
            )}
            <button className="primary-btn full-btn" disabled={loading}>
              {loading ? 'Sending...' : channel === 'email' ? 'Send reset token' : 'Send OTP'}
            </button>
          </>
        ) : (
          <>
            <label>{channel === 'email' ? 'Reset token' : '6-digit OTP'}</label>
            <input
              type="text"
              required
              value={token}
              onChange={e => setToken(e.target.value)}
              placeholder={channel === 'email' ? 'Paste your reset token' : 'Enter 6-digit OTP'}
            />
            <label>New password</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
            />
            <label>Confirm new password</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
            />
            <button className="primary-btn full-btn" disabled={loading}>
              {loading ? 'Resetting...' : 'Reset password'}
            </button>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              setError('');
              setMode(mode === 'forgot' ? 'reset' : 'forgot');
            }}
          >
            {mode === 'forgot' ? 'Have a token?' : 'Request new token'}
          </button>
          <button type="button" className="secondary-btn" onClick={onBackToLogin}>
            Back to sign in
          </button>
        </div>
      </form>
    </div>
  );
}

interface ChangePasswordModalProps {
  onClose: () => void;
  onSuccessLogout: () => void;
}

export function ChangePasswordModal({ onClose, onSuccessLogout }: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!currentPassword) {
      setError('Current password is required.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await changePassword(currentPassword, newPassword);
      onSuccessLogout();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <form className="auth-card" style={{ maxWidth: 420, width: '100%' }} onSubmit={handleSubmit}>
        <h2>Change password</h2>
        <p>You will be signed out after changing your password.</p>
        {error && <div className="error-message">{error}</div>}
        <label>Current password</label>
        <input type="password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} />
        <label>New password</label>
        <input type="password" required minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} />
        <label>Confirm new password</label>
        <input type="password" required minLength={8} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button type="button" className="secondary-btn" onClick={onClose} disabled={loading}>Cancel</button>
          <button type="submit" className="primary-btn" disabled={loading}>
            {loading ? 'Updating...' : 'Update password'}
          </button>
        </div>
      </form>
    </div>
  );
}
