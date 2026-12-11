import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  approveLeave,
  getPendingLeaveApprovals,
  rejectLeave,
  type LeaveRequestItem,
} from '../services/leaveService';
import {
  approveShiftChangeRequest,
  getPendingShiftChangeRequests,
  rejectShiftChangeRequest,
  type ShiftChangeRequest,
} from '../services/shiftService';
import {
  approveSalaryAdvance,
  listSalaryAdvances,
  rejectSalaryAdvance,
  type SalaryAdvanceItem,
} from '../services/salaryAdvanceService';
import {
  approveReimbursement,
  listAllReimbursements,
  rejectReimbursement,
  type ReimbursementItem,
} from '../services/reimbursementService';
import {
  EmptyState,
  ErrorState,
  FilterChips,
  LoadingState,
  ScreenHeader,
  StatusBadge,
  StitchButton,
  StitchCard,
} from '../components/StitchUI';
import { stitchColors, stitchSpacing } from '../theme/stitchTheme';
import { formatDate, formatINR, getReadableErrorMessage } from '../utils/formatters';

interface ApprovalsCenterScreenProps {
  roles: string[];
  onNavigate?: (screen: 'leaves' | 'shifts' | 'salary-advance' | 'reimbursements') => void;
}

function hasRole(roles: string[], allowed: string[]): boolean {
  return roles.some((r) => allowed.includes(r.replace(/^ROLE_/, '').toUpperCase()));
}

export default function ApprovalsCenterScreen({
  roles,
  onNavigate,
}: ApprovalsCenterScreenProps) {
  const canApproveLeave = hasRole(roles, [
    'COMPANY_ADMIN',
    'HR_MANAGER',
    'BRANCH_MANAGER',
    'SUPER_ADMIN',
  ]);
  const canApproveShift = hasRole(roles, [
    'MANAGER',
    'BRANCH_MANAGER',
    'HR_MANAGER',
    'COMPANY_ADMIN',
    'SUPER_ADMIN',
  ]);
  const canApproveSalaryAdvance = hasRole(roles, [
    'PAYROLL_MANAGER',
    'ACCOUNTANT',
    'COMPANY_ADMIN',
    'SUPER_ADMIN',
  ]);
  const canApproveReimbursement = hasRole(roles, [
    'MANAGER',
    'HR_MANAGER',
    'COMPANY_ADMIN',
    'SUPER_ADMIN',
    'ADMIN',
  ]);

  const [category, setCategory] = useState<string>('ALL');
  const [leaves, setLeaves] = useState<LeaveRequestItem[]>([]);
  const [shifts, setShifts] = useState<ShiftChangeRequest[]>([]);
  const [advances, setAdvances] = useState<SalaryAdvanceItem[]>([]);
  const [reimbursements, setReimbursements] = useState<ReimbursementItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [leaveRes, shiftRes, advRes, reimbRes] = await Promise.all([
          canApproveLeave ? getPendingLeaveApprovals().catch(() => []) : Promise.resolve([]),
          canApproveShift ? getPendingShiftChangeRequests().catch(() => []) : Promise.resolve([]),
          canApproveSalaryAdvance ? listSalaryAdvances().catch(() => []) : Promise.resolve([]),
          canApproveReimbursement ? listAllReimbursements().catch(() => []) : Promise.resolve([]),
        ]);
        setLeaves(leaveRes);
        setShifts(shiftRes);
        setAdvances(advRes.filter((a) => a.status?.toUpperCase() === 'PENDING'));
        setReimbursements(reimbRes.filter((r) => r.status?.toUpperCase() === 'PENDING'));
      } catch (e: unknown) {
        setError(getReadableErrorMessage(e, 'Failed to load pending approvals'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [canApproveLeave, canApproveShift, canApproveSalaryAdvance, canApproveReimbursement],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const confirmAction = (title: string, message: string, onConfirm: () => Promise<void>) => {
    if (actingId) return;
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: () => {
          void onConfirm();
        },
      },
    ]);
  };

  const totalPending = leaves.length + shifts.length + advances.length + reimbursements.length;

  const filterOptions = [
    { label: `All (${totalPending})`, value: 'ALL' },
    ...(canApproveLeave ? [{ label: `Leaves (${leaves.length})`, value: 'LEAVES' }] : []),
    ...(canApproveShift ? [{ label: `Shifts (${shifts.length})`, value: 'SHIFTS' }] : []),
    ...(canApproveSalaryAdvance
      ? [{ label: `Advances (${advances.length})`, value: 'ADVANCES' }]
      : []),
    ...(canApproveReimbursement
      ? [{ label: `Reimbursements (${reimbursements.length})`, value: 'REIMBURSEMENTS' }]
      : []),
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
    >
      <ScreenHeader
        title="Approvals Center"
        subtitle={`${totalPending} pending request${totalPending === 1 ? '' : 's'} awaiting review`}
      />

      <FilterChips options={filterOptions} selected={category} onSelect={setCategory} />

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      {loading ? (
        <LoadingState message="Loading approvals..." />
      ) : totalPending === 0 ? (
        <EmptyState
          title="All Caught Up"
          message="There are no pending approvals across your authorized workflows."
        />
      ) : (
        <>
          {canApproveLeave && (category === 'ALL' || category === 'LEAVES') && leaves.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Leave Approvals ({leaves.length})</Text>
                {onNavigate ? (
                  <Text style={styles.linkText} onPress={() => onNavigate('leaves')}>
                    Open Leaves
                  </Text>
                ) : null}
              </View>
              {leaves.map((item) => (
                <StitchCard key={item.id}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{item.employeeName || 'Employee'}</Text>
                    <StatusBadge status={item.status} />
                  </View>
                  <Text style={styles.metaText}>
                    {item.leaveTypeName || item.leaveType} • {formatDate(item.startDate)} to{' '}
                    {formatDate(item.endDate)}
                  </Text>
                  <View style={styles.actionsRow}>
                    <StitchButton
                      title="Approve"
                      loading={actingId === item.id}
                      disabled={Boolean(actingId)}
                      style={styles.flexBtn}
                      onPress={() =>
                        confirmAction('Approve Leave', 'Approve this leave request?', async () => {
                          setActingId(item.id);
                          try {
                            await approveLeave(item.id);
                            await load(true);
                          } finally {
                            setActingId(null);
                          }
                        })
                      }
                    />
                    <StitchButton
                      title="Reject"
                      variant="danger"
                      loading={actingId === item.id}
                      disabled={Boolean(actingId)}
                      style={styles.flexBtn}
                      onPress={() =>
                        confirmAction('Reject Leave', 'Reject this leave request?', async () => {
                          setActingId(item.id);
                          try {
                            await rejectLeave(item.id);
                            await load(true);
                          } finally {
                            setActingId(null);
                          }
                        })
                      }
                    />
                  </View>
                </StitchCard>
              ))}
            </View>
          ) : null}

          {canApproveShift && (category === 'ALL' || category === 'SHIFTS') && shifts.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Shift Change Approvals ({shifts.length})</Text>
                {onNavigate ? (
                  <Text style={styles.linkText} onPress={() => onNavigate('shifts')}>
                    Open Shifts
                  </Text>
                ) : null}
              </View>
              {shifts.map((item) => (
                <StitchCard key={item.id}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{item.employeeName || 'Employee'}</Text>
                    <StatusBadge status={item.status || 'PENDING'} />
                  </View>
                  <Text style={styles.metaText}>
                    Requested: {item.requestedShiftName || item.requestedShiftId} •{' '}
                    {formatDate(item.effectiveDate)}
                  </Text>
                  <View style={styles.actionsRow}>
                    <StitchButton
                      title="Approve"
                      loading={actingId === item.id}
                      disabled={Boolean(actingId)}
                      style={styles.flexBtn}
                      onPress={() =>
                        confirmAction(
                          'Approve Shift Change',
                          'Approve this shift change request?',
                          async () => {
                            setActingId(item.id);
                            try {
                              await approveShiftChangeRequest(item.id);
                              await load(true);
                            } finally {
                              setActingId(null);
                            }
                          },
                        )
                      }
                    />
                    <StitchButton
                      title="Reject"
                      variant="danger"
                      loading={actingId === item.id}
                      disabled={Boolean(actingId)}
                      style={styles.flexBtn}
                      onPress={() =>
                        confirmAction(
                          'Reject Shift Change',
                          'Reject this shift change request?',
                          async () => {
                            setActingId(item.id);
                            try {
                              await rejectShiftChangeRequest(item.id);
                              await load(true);
                            } finally {
                              setActingId(null);
                            }
                          },
                        )
                      }
                    />
                  </View>
                </StitchCard>
              ))}
            </View>
          ) : null}

          {canApproveSalaryAdvance &&
          (category === 'ALL' || category === 'ADVANCES') &&
          advances.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Salary Advance Approvals ({advances.length})</Text>
                {onNavigate ? (
                  <Text style={styles.linkText} onPress={() => onNavigate('salary-advance')}>
                    Open Advances
                  </Text>
                ) : null}
              </View>
              {advances.map((item) => (
                <StitchCard key={item.id}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{item.employeeName || 'Employee'}</Text>
                    <StatusBadge status={item.status} />
                  </View>
                  <Text style={styles.metaText}>
                    Amount: {formatINR(item.requestedAmount ?? item.amount)}
                  </Text>
                  <View style={styles.actionsRow}>
                    <StitchButton
                      title="Approve"
                      loading={actingId === item.id}
                      disabled={Boolean(actingId)}
                      style={styles.flexBtn}
                      onPress={() =>
                        confirmAction(
                          'Approve Salary Advance',
                          `Approve ${formatINR(item.requestedAmount ?? item.amount)}?`,
                          async () => {
                            setActingId(item.id);
                            try {
                              await approveSalaryAdvance(
                                item.id,
                                item.requestedAmount ?? item.amount,
                              );
                              await load(true);
                            } finally {
                              setActingId(null);
                            }
                          },
                        )
                      }
                    />
                    <StitchButton
                      title="Reject"
                      variant="danger"
                      loading={actingId === item.id}
                      disabled={Boolean(actingId)}
                      style={styles.flexBtn}
                      onPress={() =>
                        confirmAction(
                          'Reject Salary Advance',
                          'Reject this salary advance request?',
                          async () => {
                            setActingId(item.id);
                            try {
                              await rejectSalaryAdvance(item.id);
                              await load(true);
                            } finally {
                              setActingId(null);
                            }
                          },
                        )
                      }
                    />
                  </View>
                </StitchCard>
              ))}
            </View>
          ) : null}

          {canApproveReimbursement &&
          (category === 'ALL' || category === 'REIMBURSEMENTS') &&
          reimbursements.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  Reimbursement Approvals ({reimbursements.length})
                </Text>
                {onNavigate ? (
                  <Text style={styles.linkText} onPress={() => onNavigate('reimbursements')}>
                    Open Reimbursements
                  </Text>
                ) : null}
              </View>
              {reimbursements.map((item) => (
                <StitchCard key={item.id}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>
                      {item.employeeName || item.title || 'Reimbursement'}
                    </Text>
                    <StatusBadge status={item.status} />
                  </View>
                  <Text style={styles.metaText}>
                    {item.title || item.category} • {formatINR(item.amount)}
                  </Text>
                  <View style={styles.actionsRow}>
                    <StitchButton
                      title="Approve"
                      loading={actingId === item.id}
                      disabled={Boolean(actingId)}
                      style={styles.flexBtn}
                      onPress={() =>
                        confirmAction(
                          'Approve Reimbursement',
                          `Approve ${formatINR(item.amount)}?`,
                          async () => {
                            setActingId(item.id);
                            try {
                              await approveReimbursement(item.id);
                              await load(true);
                            } finally {
                              setActingId(null);
                            }
                          },
                        )
                      }
                    />
                    <StitchButton
                      title="Reject"
                      variant="danger"
                      loading={actingId === item.id}
                      disabled={Boolean(actingId)}
                      style={styles.flexBtn}
                      onPress={() =>
                        confirmAction(
                          'Reject Reimbursement',
                          'Reject this reimbursement?',
                          async () => {
                            setActingId(item.id);
                            try {
                              await rejectReimbursement(item.id);
                              await load(true);
                            } finally {
                              setActingId(null);
                            }
                          },
                        )
                      }
                    />
                  </View>
                </StitchCard>
              ))}
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: stitchColors.bg },
  content: { padding: stitchSpacing.lg, paddingBottom: 32 },
  section: { marginBottom: stitchSpacing.md },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: stitchSpacing.sm,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: stitchColors.onSurface },
  linkText: { fontSize: 13, fontWeight: '600', color: stitchColors.primary },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: stitchColors.onSurface },
  metaText: { fontSize: 13, color: stitchColors.onSurfaceVariant, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: stitchSpacing.sm, marginTop: stitchSpacing.md },
  flexBtn: { flex: 1 },
});
