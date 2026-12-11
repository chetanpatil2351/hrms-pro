import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StitchButton, StitchCard } from '../components/StitchUI';
import { changePassword } from '../services/authService';
import { stitchColors, stitchRadius, stitchSpacing } from '../theme/stitchTheme';

export default function SecuritySettingsScreen({ onLogout }: { onLogout: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleChangePassword = async () => {
    if (submitting) return;
    setError(null);
    setSuccess(null);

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

    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess('Password updated successfully.');
    } catch (e: any) {
      setError(e?.message || 'Failed to change password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Security Settings</Text>

      <StitchCard>
        <Text style={styles.cardTitle}>Change Password</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {success ? <Text style={styles.success}>{success}</Text> : null}

        <TextInput
          style={styles.input}
          placeholder="Current Password"
          secureTextEntry
          value={currentPassword}
          onChangeText={setCurrentPassword}
        />
        <TextInput
          style={styles.input}
          placeholder="New Password (min 8 chars)"
          secureTextEntry
          value={newPassword}
          onChangeText={setNewPassword}
        />
        <TextInput
          style={styles.input}
          placeholder="Confirm New Password"
          secureTextEntry
          value={confirmPassword}
          onChangeText={setConfirmPassword}
        />
        <StitchButton
          title={submitting ? 'Updating...' : 'Update Password'}
          disabled={submitting}
          onPress={() => void handleChangePassword()}
        />
      </StitchCard>

      <StitchCard>
        <Text style={styles.cardTitle}>Session Management</Text>
        <Text style={styles.meta}>Sign out of your current mobile session.</Text>
        <View style={{ marginTop: stitchSpacing.md }}>
          <StitchButton title="Sign Out" variant="secondary" onPress={onLogout} />
        </View>
      </StitchCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: stitchColors.bg },
  content: { padding: stitchSpacing.lg, gap: stitchSpacing.md },
  title: { fontSize: 20, fontWeight: '700', color: stitchColors.onSurface },
  cardTitle: { fontSize: 16, fontWeight: '700', color: stitchColors.onSurface, marginBottom: 8 },
  meta: { fontSize: 13, color: stitchColors.onSurfaceVariant },
  input: {
    borderWidth: 1,
    borderColor: stitchColors.outlineVariant,
    borderRadius: stitchRadius.md,
    padding: 10,
    marginBottom: 10,
    backgroundColor: stitchColors.surface,
  },
  error: { color: '#dc2626', fontSize: 13, marginBottom: 8 },
  success: { color: '#16a34a', fontSize: 13, marginBottom: 8 },
});
