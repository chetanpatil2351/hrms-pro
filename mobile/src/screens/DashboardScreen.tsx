import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StitchBadge, StitchButton, StitchCard } from '../components/StitchUI';
import { stitchColors, stitchSpacing } from '../theme/stitchTheme';
import { getMyAttendance, type AttendanceRecord } from '../services/attendanceService';
import { listNotifications } from '../services/notificationService';

export default function DashboardScreen({
  tenantName,
  roles,
  onNavigate,
}: {
  tenantName: string;
  roles: string[];
  onNavigate: (screen: 'attendance' | 'leaves' | 'payslips' | 'notifications' | 'profile') => void;
}) {
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState<AttendanceRecord | null>(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [attList, notifRes] = await Promise.all([
          getMyAttendance().catch(() => [] as AttendanceRecord[]),
          listNotifications().catch(() => []),
        ]);
        if (!mounted) return;
        const firstAtt = Array.isArray(attList) && attList.length > 0 ? attList[0] : null;
        setToday(firstAtt);
        const unreadCount = Array.isArray(notifRes)
          ? notifRes.filter((n: { read?: boolean; isRead?: boolean }) => !n.read && !n.isRead).length
          : 0;
        setUnread(unreadCount);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={stitchColors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Welcome to {tenantName || 'HRMS Pro'}</Text>
      <Text style={styles.subtitle}>Role: {roles.join(', ') || 'Employee'}</Text>

      <StitchCard>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>Today&apos;s Attendance</Text>
          <StitchBadge
            label={today?.checkInTime ? 'Checked In' : 'Not Checked In'}
            variant={today?.checkInTime ? 'success' : 'warning'}
          />
        </View>
        <Text style={styles.meta}>
          {today?.checkInTime ? `Check-in: ${today.checkInTime}` : 'Tap below to mark your attendance.'}
        </Text>
        <View style={{ marginTop: stitchSpacing.md }}>
          <StitchButton title="Open Attendance" onPress={() => onNavigate('attendance')} />
        </View>
      </StitchCard>

      <StitchCard>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>Unread Notifications</Text>
          <StitchBadge label={`${unread} unread`} variant={unread > 0 ? 'indigo' : 'neutral'} />
        </View>
        <View style={{ marginTop: stitchSpacing.md }}>
          <StitchButton title="View Notifications" variant="secondary" onPress={() => onNavigate('notifications')} />
        </View>
      </StitchCard>

      <StitchCard>
        <Text style={styles.cardTitle}>Quick Actions</Text>
        <View style={styles.actions}>
          <StitchButton title="Apply Leave" variant="secondary" onPress={() => onNavigate('leaves')} />
          <StitchButton title="My Payslips" variant="secondary" onPress={() => onNavigate('payslips')} />
          <StitchButton title="My Profile" variant="secondary" onPress={() => onNavigate('profile')} />
        </View>
      </StitchCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: stitchColors.bg },
  content: { padding: stitchSpacing.lg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: stitchColors.bg },
  title: { fontSize: 20, fontWeight: '700', color: stitchColors.onSurface },
  subtitle: { fontSize: 13, color: stitchColors.onSurfaceVariant, marginBottom: stitchSpacing.lg, marginTop: 2 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: stitchColors.onSurface },
  meta: { fontSize: 13, color: stitchColors.onSurfaceVariant, marginTop: stitchSpacing.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actions: { gap: stitchSpacing.sm, marginTop: stitchSpacing.md },
});
