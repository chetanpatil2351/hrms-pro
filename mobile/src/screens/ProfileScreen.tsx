import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StitchBadge, StitchButton, StitchCard } from '../components/StitchUI';
import { getMyProfile, type EmployeeItem } from '../services/employeeService';
import { stitchColors, stitchSpacing } from '../theme/stitchTheme';

export default function ProfileScreen({
  tenantName,
  tenantId,
  roles,
  onLogout,
}: {
  tenantName: string;
  tenantId: string | null;
  roles: string[];
  onLogout: () => void;
}) {
  const [profile, setProfile] = useState<EmployeeItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMyProfile();
      setProfile(data);
    } catch (e: any) {
      setError(e?.message || 'Unable to load employee profile.');
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProfile();
  }, [tenantId]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>My Profile</Text>

      <StitchCard>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>Workspace &amp; Access</Text>
          <StitchBadge label={roles[0] || 'EMPLOYEE'} variant="indigo" />
        </View>
        <Text style={styles.meta}>Company: {tenantName || 'Active Workspace'}</Text>
        <Text style={styles.meta}>Roles: {roles.join(', ') || 'EMPLOYEE'}</Text>
      </StitchCard>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={stitchColors.primary} />
        </View>
      ) : error ? (
        <StitchCard>
          <Text style={styles.error}>{error}</Text>
          <View style={{ marginTop: stitchSpacing.sm }}>
            <StitchButton title="Retry" variant="secondary" onPress={() => void loadProfile()} />
          </View>
        </StitchCard>
      ) : !profile ? (
        <StitchCard>
          <Text style={styles.meta}>No employee profile is linked to this account.</Text>
        </StitchCard>
      ) : (
        <StitchCard>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>
              {profile.firstName} {profile.lastName}
            </Text>
            <StitchBadge label={profile.status || 'ACTIVE'} variant="success" />
          </View>
          {profile.employeeCode ? (
            <Text style={styles.meta}>Employee Code: {profile.employeeCode}</Text>
          ) : null}
          <Text style={styles.meta}>Email: {profile.email}</Text>
          {profile.department ? (
            <Text style={styles.meta}>Department: {profile.department}</Text>
          ) : null}
          {profile.designation ? (
            <Text style={styles.meta}>Designation: {profile.designation}</Text>
          ) : null}
        </StitchCard>
      )}

      <View style={{ marginTop: stitchSpacing.md }}>
        <StitchButton title="Logout" variant="secondary" onPress={onLogout} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: stitchColors.bg },
  content: { padding: stitchSpacing.lg, gap: stitchSpacing.md },
  center: { paddingVertical: 24, alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: stitchColors.onSurface },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: stitchColors.onSurface },
  meta: { fontSize: 13, color: stitchColors.onSurfaceVariant, marginTop: 3 },
  error: { fontSize: 13, color: '#dc2626' },
});
