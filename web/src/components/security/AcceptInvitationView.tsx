import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  acceptAuthenticatedInvitation,
  acceptInvitation,
  isExistingAccountInvitationError,
  isWrongAccountInvitationError,
  normalizedEmail,
  previewInvitation,
  resolveInvitationStage,
  type InvitationPreview,
} from '../../services/tenantService';
import { getCurrentUserEmail, login, type AuthResponse } from '../../services/authService';

interface AcceptInvitationViewProps {
  initialToken?: string;
  onBackToLogin: () => void;
  onAuthenticated: (session: AuthResponse) => void;
  onAcceptanceComplete: (tenantId?: string) => void;
  onSignOut: () => void;
}

type Stage = 'new-user' | 'sign-in' | 'authenticated' | 'wrong-account';

export function AcceptInvitationView({
  initialToken = '',
  onBackToLogin,
  onAuthenticated,
  onAcceptanceComplete,
  onSignOut,
}: AcceptInvitationViewProps) {
  const [token, setToken] = useState(initialToken);
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [stage, setStage] = useState<Stage>('new-user');
  const [sessionEmail, setSessionEmail] = useState<string | null>(() => getCurrentUserEmail());
  const [signInEmail, setSignInEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const acceptanceStarted = useRef(false);

  const validateToken = async (tokenToCheck: string) => {
    const trimmed = tokenToCheck.trim();
    if (!trimmed) {
      setError('Please enter an invitation token.');
      setPreview(null);
      return;
    }

    setValidating(true);
    setError('');
    setSuccess('');
    setPreview(null);
    setStage('new-user');
    acceptanceStarted.current = false;
    try {
      const response = await previewInvitation(trimmed);
      const invitation = response.data;
      setPreview(invitation);
      setSignInEmail(invitation.email);

      const current = getCurrentUserEmail();
      setSessionEmail(current);
      const resolved = resolveInvitationStage(current, invitation.email);
      if (resolved === 'authenticated') {
        setStage('authenticated');
      } else if (resolved === 'wrong-account') {
        setError(
          `You are signed in as ${current}. This invitation is for ${invitation.email}. ` +
            'Sign out and sign in with the invited email.'
        );
        setStage('wrong-account');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Invalid, expired, already-used, or revoked invitation token.'
      );
    } finally {
      setValidating(false);
    }
  };

  useEffect(() => {
    if (initialToken.trim()) {
      void validateToken(initialToken);
    }
  }, [initialToken]);

  const handleNewUserSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    const trimmedToken = token.trim();
    if (!trimmedToken) {
      setError('Invitation token is required.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (acceptanceStarted.current) return;

    acceptanceStarted.current = true;
    setSubmitting(true);
    try {
      await acceptInvitation(trimmedToken, password);
      setSuccess('Invitation accepted! Redirecting to sign in...');
      setTimeout(() => {
        onBackToLogin();
      }, 1500);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to accept invitation. The token may be invalid, expired, already used, or revoked.';
      if (isExistingAccountInvitationError(message)) {
        setPassword('');
        setConfirmPassword('');
        setSignInEmail(preview?.email ?? '');
        setStage('sign-in');
      }
      setError(message);
      acceptanceStarted.current = false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignInSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    const invitedEmail = (preview?.email ?? signInEmail).trim();
    if (!invitedEmail || !signInPassword) {
      setError('Email and password are required.');
      return;
    }
    if (submitting) return;

    setSubmitting(true);
    try {
      const session = await login(invitedEmail, signInPassword);
      const signedInEmail = session.user.email ?? getCurrentUserEmail();

      if (!signedInEmail || normalizedEmail(signedInEmail) !== normalizedEmail(invitedEmail)) {
        onSignOut();
        setSessionEmail(null);
        setSignInPassword('');
        setError(
          `You signed in as ${signedInEmail ?? 'an unknown account'}, but this invitation is for ` +
            `${invitedEmail}. Sign in with the invited email.`
        );
        return;
      }

      setSessionEmail(signedInEmail);
      setSignInPassword('');
      onAuthenticated(session);
      setStage('authenticated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuthenticatedAccept = async () => {
    setError('');
    if (submitting || acceptanceStarted.current) return;

    const trimmedToken = token.trim();
    if (!trimmedToken) {
      setError('Invitation token is required.');
      return;
    }

    const current = getCurrentUserEmail();
    setSessionEmail(current);
    if (!current) {
      setStage('sign-in');
      setError('Please sign in with the invited email to accept this invitation.');
      return;
    }
    if (!preview || normalizedEmail(current) !== normalizedEmail(preview.email)) {
      setStage('wrong-account');
      setError(
        `You are signed in as ${current}, but this invitation is for ` +
          `${preview?.email ?? 'another account'}. Sign out and sign in with the invited email.`
      );
      return;
    }

    acceptanceStarted.current = true;
    setSubmitting(true);
    try {
      await acceptAuthenticatedInvitation(trimmedToken);
      setSuccess('Invitation accepted. Opening your company dashboard...');
      onAcceptanceComplete(preview.tenantId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to accept invitation.';
      if (isWrongAccountInvitationError(message)) {
        setStage('wrong-account');
        setError(`${message} Sign out and sign in with the invited email.`);
      } else if (/session expired/i.test(message)) {
        onSignOut();
        setSessionEmail(null);
        setSignInPassword('');
        setStage('sign-in');
        setError('Your session expired. Sign in again with the invited email.');
      } else {
        setError(message);
      }
      acceptanceStarted.current = false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = () => {
    onSignOut();
    setSessionEmail(getCurrentUserEmail());
    setSignInPassword('');
    setError('');
    setStage('sign-in');
  };

  const showNewUserFields = stage === 'new-user';
  const showSignInFields = stage === 'sign-in';
  const showAuthenticatedPanel = stage === 'authenticated';
  const showWrongAccountPanel = stage === 'wrong-account';

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand auth-brand">
          HRMS<span>Pro</span>
        </div>
        <h1>Accept Invitation</h1>
        <p>
          {showNewUserFields
            ? 'Verify your invitation, then set a password to create your account.'
            : showSignInFields
              ? `This invitation is for ${preview?.email ?? signInEmail}. Sign in with that account to accept it.`
              : showWrongAccountPanel
                ? 'You are signed in with a different account. Switch to the invited account to continue.'
                : 'Your account is verified. Confirm the invitation to join the company.'}
        </p>

        {error && <div className="error-message">{error}</div>}
        {success && (
          <div
            style={{
              background: '#ecfdf5',
              color: '#065f46',
              border: '1px solid #a7f3d0',
              borderRadius: 8,
              padding: '10px 12px',
              marginBottom: 14,
              fontSize: 14,
            }}
          >
            {success}
          </div>
        )}

        <label>Invitation token</label>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="text"
            required
            value={token}
            disabled={submitting || Boolean(success)}
            onChange={e => setToken(e.target.value)}
            placeholder="Paste your invitation token"
            style={{ flex: 1 }}
          />
          <button
            type="button"
            className="secondary-btn"
            disabled={validating || submitting || Boolean(success) || !token.trim()}
            onClick={() => void validateToken(token)}
          >
            {validating ? 'Checking...' : 'Verify'}
          </button>
        </div>

        {preview && (
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '10px 12px',
              marginTop: 10,
              marginBottom: 12,
              fontSize: 13,
            }}
          >
            {preview.companyName && (
              <div>
                <strong>Company:</strong> {preview.companyName}
              </div>
            )}
            {preview.roleName && (
              <div>
                <strong>Assigned Role:</strong> {preview.roleName}
              </div>
            )}
            <div>
              <strong>Email:</strong> {preview.email}
            </div>
          </div>
        )}

        {showNewUserFields && (
          <form onSubmit={handleNewUserSubmit}>
            <label>Set password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
            />

            <label>Confirm password</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
            />

            <button
              className="primary-btn full-btn"
              disabled={submitting || validating || Boolean(success)}
            >
              {submitting ? 'Activating account...' : 'Accept Invitation'}
            </button>

            <button
              type="button"
              className="secondary-btn full-btn"
              style={{ marginTop: 8 }}
              disabled={!preview || submitting || Boolean(success)}
              onClick={() => {
                setError('');
                setSignInEmail(preview?.email ?? '');
                setStage('sign-in');
              }}
            >
              I already have an account
            </button>

            <button
              type="button"
              className="secondary-btn full-btn"
              style={{ marginTop: 8 }}
              onClick={onBackToLogin}
            >
              Back to Sign in
            </button>
          </form>
        )}

        {showSignInFields && (
          <form onSubmit={handleSignInSubmit}>
            <label>Invited email</label>
            <input
              type="email"
              required
              readOnly
              value={signInEmail || preview?.email || ''}
              placeholder="you@company.com"
            />

            <label>Password</label>
            <input
              type="password"
              required
              value={signInPassword}
              onChange={e => setSignInPassword(e.target.value)}
              placeholder="Enter your password"
            />

            <button className="primary-btn full-btn" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>

            <button
              type="button"
              className="secondary-btn full-btn"
              style={{ marginTop: 8 }}
              onClick={onBackToLogin}
            >
              Back to Sign in
            </button>
          </form>
        )}

        {showAuthenticatedPanel && (
          <div>
            {sessionEmail && (
              <p style={{ fontSize: 13 }}>
                Signed in as <strong>{sessionEmail}</strong>
              </p>
            )}
            <button
              type="button"
              className="primary-btn full-btn"
              disabled={submitting || validating || Boolean(success)}
              onClick={() => void handleAuthenticatedAccept()}
            >
              {submitting ? 'Accepting invitation...' : 'Accept Invitation'}
            </button>
            <button
              type="button"
              className="secondary-btn full-btn"
              style={{ marginTop: 8 }}
              onClick={handleSignOut}
            >
              Sign out / switch account
            </button>
          </div>
        )}

        {showWrongAccountPanel && (
          <div>
            {sessionEmail && (
              <p style={{ fontSize: 13 }}>
                Currently signed in as <strong>{sessionEmail}</strong>
              </p>
            )}
            <button type="button" className="primary-btn full-btn" onClick={handleSignOut}>
              Sign out and switch account
            </button>
            <button
              type="button"
              className="secondary-btn full-btn"
              style={{ marginTop: 8 }}
              onClick={onBackToLogin}
            >
              Back to Sign in
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
