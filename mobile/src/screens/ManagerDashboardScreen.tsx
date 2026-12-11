import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StitchBadge, StitchButton, StitchCard } from '../components/StitchUI';
import { stitchColors, stitchRadius, stitchSpacing } from '../theme/stitchTheme';
import { listEmployees, type EmployeeItem } from '../services/employeeService';
import { approveLeave, getPendingLeaveApprovals, rejectLeave, type LeaveRequestItem } from '../services/leaveService';

type Tab = 'overview' | 'team' | 'leaves';

export default function ManagerDashboardScreen({
  onNavigate,
}: {
  onNavigate: (screen: 'attendance' | 'leaves' | 'shifts' | 'employees') => void;
}) {
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);
  const [team, setTeam] = useState<EmployeeItem[]>([]);
  const [pendingLeaves, setPendingLeaves] = useState<LeaveRequestItem[]>([]);
  const [actingId, setActingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [empRes, leaveRes] = await Promise.all([
        listEmployees().catch(() => [] as EmployeeItem[]),
        getPendingLeaveApprovals().catch(() => [] as LeaveRequestItem[]),
      ]);
      setTeam(Array.isArray(empRes) ? empRes : []);
      setPendingLeaves(Array.isArray(leaveRes) ? leaveRes : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const handleLeaveDecision = (id: string, decision: 'approve' | 'reject') => {
    const label = decision === 'approve' ? 'Approve' : 'Reject';
    Alert.alert(`${label} Leave`, `Are you sure you want to ${decision} this leave request?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: label,
        style: decision === 'reject' ? 'destructive' : 'default',
        onPress: async () => {
          setActingId(id);
          setActionError(null);
          setActionMessage(null);
          try {
            if (decision === 'approve') {
              await approveLeave(id);
            } else {
              await rejectLeave(id);
            }
            setActionMessage(`Leave request ${decision}d.`);
            await loadDashboard();
          } catch (e: any) {
            setActionError(e?.message || `Failed to ${decision} leave request`);
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={stitchColors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Manager Dashboard</Text>
      <View style={styles.tabs}>
        {(['overview', 'team', 'leaves'] as Tab[]).map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'overview' ? 'Overview' : t === 'team' ? `Team (${team.length})` : `Leaves (${pendingLeaves.length})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'overview' && (
        <>
          <StitchCard>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Team Directory</Text>
              <StitchBadge label={`${team.length} members`} variant="indigo" />
            </View>
            <View style={{ marginTop: stitchSpacing.md }}>
              <StitchButton title="Manage Employees" variant="secondary" onPress={() => onNavigate('employees')} />
            </View>
          </StitchCard>
          <StitchCard>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Pending Leave Approvals</Text>
              <StitchBadge label={`${pendingLeaves.length} pending`} variant={pendingLeaves.length > 0 ? 'warning' : 'success'} />
            </View>
            <View style={{ marginTop: stitchSpacing.md }}>
              <StitchButton title="Review Leave Requests" onPress={() => onNavigate('leaves')} />
            </View>
          </StitchCard>
          <StitchCard>
            <Text style={styles.cardTitle}>Team Attendance &amp; Shifts</Text>
            <View style={styles.actions}>
              <StitchButton title="Team Attendance" variant="secondary" onPress={() => onNavigate('attendance')} />
              <StitchButton title="Team Shift Schedule" variant="secondary" onPress={() => onNavigate('shifts')} />
            </View>
          </StitchCard>
        </>
      )}

      {tab === 'team' &&
        (team.length === 0 ? (
          <StitchCard>
            <Text style={styles.meta}>No team members found.</Text>
          </StitchCard>
        ) : (
          team.map((emp) => (
            <StitchCard key={emp.id}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>
                  {emp.firstName} {emp.lastName}
                </Text>
                <StitchBadge label={emp.status || 'ACTIVE'} variant="success" />
              </View>
              <Text style={styles.meta}>{emp.email}</Text>
            </StitchCard>
          ))
        ))}

      {tab === 'leaves' && (
        <>
          {actionMessage ? <Text style={{ color: '#16a34a', marginBottom: 8 }}>{actionMessage}</Text> : null}
          {actionError ? <Text style={{ color: '#dc2626', marginBottom: 8 }}>{actionError}</Text> : null}
          {pendingLeaves.length === 0 ? (
            <StitchCard>
              <Text style={styles.meta}>No pending leave requests.</Text>
            </StitchCard>
          ) : (
            pendingLeaves.map((lv) => (
              <StitchCard key={lv.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>
                    {lv.employeeName ? `${lv.employeeName} — ` : ''}
                    {lv.leaveTypeName || lv.leaveType || 'Leave Request'}
                  </Text>
                  <StitchBadge label={lv.status} variant="warning" />
                </View>
                <Text style={styles.meta}>
                  {lv.startDate} → {lv.endDate}
                </Text>
                {lv.reason ? <Text style={styles.meta}>Reason: {lv.reason}</Text> : null}
                <View style={{ flexDirection: 'row', gap: 8, marginTop: stitchSpacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <StitchButton
                      title={actingId === lv.id ? 'Working...' : 'Approve'}
                      disabled={actingId === lv.id}
                      onPress={() => handleLeaveDecision(lv.id, 'approve')}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <StitchButton
                      title="Reject"
                      variant="secondary"
                      disabled={actingId === lv.id}
                      onPress={() => handleLeaveDecision(lv.id, 'reject')}
                    />
                  </View>
                </View>
              </StitchCard>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: stitchColors.bg },
  content: { padding: stitchSpacing.lg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: stitchColors.bg },
  title: { fontSize: 20, fontWeight: '700', color: stitchColors.onSurface, marginBottom: stitchSpacing.md },
  tabs: { flexDirection: 'row', gap: stitchSpacing.sm, marginBottom: stitchSpacing.lg },
  tabBtn: {
    paddingVertical: stitchSpacing.sm,
    paddingHorizontal: stitchSpacing.md,
    borderRadius: stitchRadius.md,
    backgroundColor: stitchColors.surface,
    borderWidth: 1,
    borderColor: stitchColors.outlineVariant,
  },
  tabBtnActive: { backgroundColor: stitchColors.primary, borderColor: stitchColors.primary },
  tabText: { fontSize: 12, fontWeight: '600', color: stitchColors.onSurfaceVariant },
  tabTextActive: { color: stitchColors.onPrimary },
  cardTitle: { fontSize: 15, fontWeight: '600', color: stitchColors.onSurface },
  meta: { fontSize: 13, color: stitchColors.onSurfaceVariant, marginTop: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actions: { gap: stitchSpacing.sm, marginTop: stitchSpacing.md },
});
