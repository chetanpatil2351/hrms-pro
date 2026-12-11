import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { getMemberships, login, logout, switchTenant, type AuthResponse } from '../services/authService';
import {
  acceptAuthenticatedInvitation,
  acceptInvitation,
  isExistingAccountInvitationError,
  isWrongAccountInvitationError,
  previewInvitation,
  type InvitationPreview,
} from '../services/tenantService';

type Stage = 'new-user' | 'sign-in' | 'authenticated' | 'wrong-account';

export default function AcceptInvitationScreen({
  initialToken = '',
  currentEmail,
  onBack,
  onAccepted,
}: {
  initialToken?: string;
  currentEmail?: string | null;
  onBack: () => void;
  onAccepted: (auth?: AuthResponse) => void;
}) {
  const [token, setToken] = useState(initialToken);
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [stage, setStage] = useState<Stage>('new-user');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const acceptanceStarted = useRef(false);

  const validateToken = async (rawToken: string) => {
    const trimmed = rawToken.trim();
    if (!trimmed) {
      setError('Please enter an invitation token.');
      setPreview(null);
      return;
    }
    setValidating(true);
    setError(null);
    setSuccess(null);
    setPreview(null);
    acceptanceStarted.current = false;
    try {
      const inv = await previewInvitation(trimmed);
      setPreview(inv);
      if (currentEmail) {
        if (currentEmail.trim().toLowerCase() === inv.email.trim().toLowerCase()) {
          setStage('authenticated');
        } else {
          setStage('wrong-account');
          setError(
            `You are signed in as ${currentEmail}. This invitation is for ${inv.email}. Sign out to continue.`
          );
        }
      } else {
        setStage('new-user');
      }
    } catch (e: any) {
      setError(e?.message || 'Invalid, expired, already-used, or revoked invitation.');
    } finally {
      setValidating(false);
    }
  };

  useEffect(() => {
    if (initialToken.trim()) {
      void validateToken(initialToken);
    }
  }, [initialToken]);

  const handleNewUserAccept = async () => {
    if (submitting || acceptanceStarted.current) return;
    if (!token.trim()) {
      setError('Invitation token is required.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    acceptanceStarted.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await acceptInvitation(token.trim(), password);
      setSuccess('Invitation accepted! Please sign in with your new password.');
      setPassword('');
      setConfirmPassword('');
      onAccepted();
    } catch (e: any) {
      const msg = e?.message || 'Failed to accept invitation.';
      if (isExistingAccountInvitationError(msg)) {
        setPassword('');
        setConfirmPassword('');
        setStage('sign-in');
      }
      setError(msg);
      acceptanceStarted.current = false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleExistingSignIn = async () => {
    if (submitting || !preview?.email || !signInPassword) {
      if (!signInPassword) setError('Password is required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(preview.email, signInPassword);
      setSignInPassword('');
      setStage('authenticated');
    } catch (e: any) {
      setError(e?.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuthenticatedAccept = async () => {
    if (submitting || acceptanceStarted.current || !preview) return;
    acceptanceStarted.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await acceptAuthenticatedInvitation(token.trim());
      const memberships = await getMemberships();
      const matched = memberships.find((m) => m.tenantId === preview.tenantId);
      if (!matched) {
        throw new Error('Invitation accepted, but the invited company membership is not available yet.');
      }
      const auth = await switchTenant(preview.tenantId);
      setSuccess('Invitation accepted! Opening company workspace...');
      onAccepted(auth);
    } catch (e: any) {
      const msg = e?.message || 'Failed to accept invitation.';
      if (isWrongAccountInvitationError(msg)) {
        setStage('wrong-account');
      }
      setError(msg);
      acceptanceStarted.current = false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOutForInvite = async () => {
    await logout();
    setError(null);
    setStage('sign-in');
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>Accept Invitation</Text>

          <TextInput
            style={styles.input}
            value={token}
            onChangeText={setToken}
            placeholder="Paste invitation token"
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => void validateToken(token)}
            disabled={validating || submitting}
          >
            <Text style={styles.secondaryBtnText}>
              {validating ? 'Checking...' : 'Verify Invitation'}
            </Text>
          </TouchableOpacity>

          {validating && <ActivityIndicator size="small" color="#2563eb" />}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {success ? <Text style={styles.success}>{success}</Text> : null}

          {preview && (
            <View style={styles.previewBox}>
              <Text style={styles.previewTitle}>{preview.tenantName}</Text>
              <Text style={styles.previewText}>Invited Email: {preview.email}</Text>
              {preview.inviterName ? (
                <Text style={styles.previewText}>Invited By: {preview.inviterName}</Text>
              ) : null}
              {preview.roles?.length ? (
                <Text style={styles.previewText}>Role(s): {preview.roles.join(', ')}</Text>
              ) : null}
              {preview.status ? (
                <Text style={styles.previewText}>Status: {preview.status}</Text>
              ) : null}
            </View>
          )}

          {preview && stage === 'new-user' && (
            <>
              <TextInput
                style={styles.input}
                placeholder="Create Password (min 8 chars)"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
              <TextInput
                style={styles.input}
                placeholder="Confirm Password"
                secureTextEntry
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => void handleNewUserAccept()}
                disabled={submitting}
              >
                <Text style={styles.primaryBtnText}>
                  {submitting ? 'Accepting...' : 'Create Account & Accept'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          {preview && stage === 'sign-in' && (
            <>
              <Text style={styles.previewText}>Sign in as {preview.email} to accept:</Text>
              <TextInput
                style={styles.input}
                placeholder="Password"
                secureTextEntry
                value={signInPassword}
                onChangeText={setSignInPassword}
              />
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => void handleExistingSignIn()}
                disabled={submitting}
              >
                <Text style={styles.primaryBtnText}>{submitting ? 'Signing in...' : 'Sign In'}</Text>
              </TouchableOpacity>
            </>
          )}

          {preview && stage === 'authenticated' && (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => void handleAuthenticatedAccept()}
              disabled={submitting}
            >
              <Text style={styles.primaryBtnText}>
                {submitting ? 'Joining Company...' : 'Accept & Join Company'}
              </Text>
            </TouchableOpacity>
          )}

          {preview && stage === 'wrong-account' && (
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => void handleSignOutForInvite()}
            >
              <Text style={styles.secondaryBtnText}>Sign Out &amp; Switch Account</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.linkBtn} onPress={onBack} disabled={submitting}>
            <Text style={styles.linkText}>Back</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#171d2d' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 20, gap: 10 },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, backgroundColor: '#fff' },
  primaryBtn: { backgroundColor: '#2563eb', paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '600' },
  secondaryBtn: { backgroundColor: '#e2e8f0', paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  secondaryBtnText: { color: '#0f172a', fontWeight: '600' },
  previewBox: { backgroundColor: '#f8fafc', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0', gap: 4 },
  previewTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  previewText: { fontSize: 13, color: '#475569' },
  error: { color: '#dc2626', fontSize: 13 },
  success: { color: '#16a34a', fontSize: 13 },
  linkBtn: { alignItems: 'center', paddingVertical: 8 },
  linkText: { color: '#2563eb', fontWeight: '600' },
});
