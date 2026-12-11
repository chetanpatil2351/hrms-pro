import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { StitchButton, StitchCard } from '../components/StitchUI';
import { forgotPassword, forgotPasswordByPhone, resetPassword, resetPasswordByPhone } from '../services/authService';
import { stitchColors, stitchRadius, stitchSpacing } from '../theme/stitchTheme';

export default function AuthRecoveryScreen({
  onBack,
  onResetSuccess,
}: {
  onBack: () => void;
  onResetSuccess?: () => void;
}) {
  const [channel, setChannel] = useState<'email' | 'phone'>('email');
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function handleRequestReset() {
    if (channel === 'email') {
      const trimmed = email.trim();
      if (!trimmed || !trimmed.includes('@')) {
        setError('Please enter a valid work email.');
        return;
      }
    } else if (!/^\+[1-9]\d{6,14}$/.test(phone.trim())) {
      setError('Enter a valid phone number with country code (e.g. +919876543210).');
      return;
    }
    setLoading(true);
    setError('');
    setInfo('');
    try {
      const msg = channel === 'email'
        ? await forgotPassword(email.trim())
        : await forgotPasswordByPhone(phone.trim());
      setInfo(msg);
      setStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset request.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword() {
    if (!token.trim()) {
      setError('Please enter the reset token sent to your email.');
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
    setError('');
    setInfo('');
    try {
      if (channel === 'email') {
        await resetPassword(token.trim(), newPassword);
      } else {
        await resetPasswordByPhone(phone.trim(), token.trim(), newPassword);
      }
      if (onResetSuccess) {
        onResetSuccess();
      } else {
        onBack();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <StitchCard>
        <Text style={styles.title}>{step === 'email' ? 'Forgot Password' : 'Reset Password'}</Text>
        <Text style={styles.subtitle}>
          {step === 'email'
            ? 'Enter your work email to receive a password reset token.'
            : `Enter the reset token sent to ${email.trim()} and choose a new password.`}
        </Text>

        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          <View style={{ flex: 1 }}>
            <StitchButton
              title="Email"
              variant={channel === 'email' ? 'primary' : 'secondary'}
              onPress={() => { setChannel('email'); setError(''); setInfo(''); }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <StitchButton
              title="Reset using Phone"
              variant={channel === 'phone' ? 'primary' : 'secondary'}
              onPress={() => { setChannel('phone'); setError(''); setInfo(''); }}
            />
          </View>
        </View>

        {info ? <Text style={styles.info}>{info}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {step === 'email' ? (
          channel === 'email' ? (
            <TextInput
              style={styles.input}
              placeholder="Work Email"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              editable={!loading}
            />
          ) : (
            <TextInput
              style={styles.input}
              placeholder="Phone with country code (e.g. +919876543210)"
              autoCapitalize="none"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              editable={!loading}
            />
          )
        ) : (
          <>
            <TextInput
              style={styles.input}
              placeholder={channel === 'email' ? 'Reset Token' : '6-digit OTP'}
              autoCapitalize="none"
              keyboardType={channel === 'email' ? 'default' : 'number-pad'}
              value={token}
              onChangeText={setToken}
              editable={!loading}
            />
            <TextInput
              style={styles.input}
              placeholder="New Password (min. 8 characters)"
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
              editable={!loading}
            />
            <TextInput
              style={styles.input}
              placeholder="Confirm New Password"
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              editable={!loading}
            />
          </>
        )}

        <View style={styles.actions}>
          {loading ? (
            <ActivityIndicator size="small" color={stitchColors.primary} />
          ) : (
            <StitchButton
              title={step === 'email' ? 'Send Reset Token' : 'Reset Password'}
              onPress={() => void (step === 'email' ? handleRequestReset() : handleResetPassword())}
            />
          )}
          <StitchButton title="Back to Login" variant="secondary" onPress={onBack} />
        </View>
      </StitchCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: stitchSpacing.xl, backgroundColor: stitchColors.bg },
  title: { fontSize: 20, fontWeight: '700', color: stitchColors.onSurface, marginBottom: stitchSpacing.xs },
  subtitle: { fontSize: 13, color: stitchColors.onSurfaceVariant, marginBottom: stitchSpacing.lg },
  info: {
    backgroundColor: '#dcfce7',
    color: '#166534',
    padding: stitchSpacing.sm,
    borderRadius: stitchRadius.md,
    marginBottom: stitchSpacing.md,
    fontSize: 13,
  },
  error: {
    backgroundColor: '#fee2e2',
    color: '#b91c1c',
    padding: stitchSpacing.sm,
    borderRadius: stitchRadius.md,
    marginBottom: stitchSpacing.md,
    fontSize: 13,
  },
  input: {
    borderWidth: 1,
    borderColor: stitchColors.outlineVariant,
    borderRadius: stitchRadius.md,
    padding: stitchSpacing.md,
    marginBottom: stitchSpacing.md,
    backgroundColor: stitchColors.surfaceDim,
  },
  actions: { gap: stitchSpacing.sm },
});
