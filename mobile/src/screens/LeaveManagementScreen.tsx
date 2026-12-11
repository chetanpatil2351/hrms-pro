import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  applyLeave,
  approveLeave,
  cancelLeave,
  getLeaveTypes,
  getMyLeaveBalances,
  getMyLeaves,
  getPendingLeaveApprovals,
  rejectLeave,
  type LeaveBalanceItem,
  type LeaveRequestItem,
  type LeaveTypeItem,
} from '../services/leaveService';
import {
  EmptyState,
  ErrorState,
  FilterChips,
  FormField,
  LoadingState,
  ScreenHeader,
  StatusBadge,
  StitchButton,
  StitchCard,
} from '../components/StitchUI';
import { stitchColors, stitchRadius, stitchSpacing } from '../theme/stitchTheme';
import { formatDate, getReadableErrorMessage } from '../utils/formatters';

const LEAVE_APPROVER_ROLES = ['COMPANY_ADMIN', 'HR_MANAGER', 'BRANCH_MANAGER', 'SUPER_ADMIN'];

export default function LeaveManagementScreen({ roles = [] }: { roles?: string[] }) {
  const canApprove = roles.some((r) =>
    LEAVE_APPROVER_ROLES.includes(r.replace(/^ROLE_/, '').toUpperCase()),
  );
  const [tab, setTab] = useState<'my' | 'approvals'>('my');
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [balances, setBalances] = useState<LeaveBalanceItem[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequestItem[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<LeaveRequestItem[]>([]);

  const [leaveType, setLeaveType] = useState('CASUAL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [halfDay, setHalfDay] = useState(false);
  const [reason, setReason] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [selectedLeave, setSelectedLeave] = useState<LeaveRequestItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [typesRes, balRes, myRes] = await Promise.all([
          getLeaveTypes().catch(() => []),
          getMyLeaveBalances().catch(() => []),
          getMyLeaves(),
        ]);
        setLeaveTypes(typesRes);
        if (typesRes.length > 0 && !typesRes.some((t) => (t.code || t.name) === leaveType)) {
          setLeaveType(typesRes[0].code || typesRes[0].name);
        }
        setBalances(balRes);
        setLeaves(myRes);

        if (canApprove) {
          const pending = await getPendingLeaveApprovals().catch(() => []);
          setPendingApprovals(pending);
        }
      } catch (e: unknown) {
        setError(getReadableErrorMessage(e, 'Failed to load leaves'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [canApprove, leaveType],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const selectedBalance = useMemo(() => {
    return balances.find(
      (b) =>
        (b.leaveTypeCode || b.leaveType || b.leaveTypeName || '').toUpperCase() ===
        leaveType.toUpperCase(),
    );
  }, [balances, leaveType]);

  const handleApply = async () => {
    if (submitting) return;
    if (!startDate.trim() || !endDate.trim() || !reason.trim()) {
      setError('Start date, end date, and reason are required.');
      return;
    }
    const available = selectedBalance?.availableDays ?? selectedBalance?.remainingDays;
    if (available !== undefined && available <= 0) {
      Alert.alert(
        'Insufficient Balance',
        `You have ${available} days available for ${leaveType}.`,
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await applyLeave({
        leaveType,
        startDate: startDate.trim(),
        endDate: endDate.trim(),
        reason: reason.trim(),
        halfDay,
      });
      setStartDate('');
      setEndDate('');
      setHalfDay(false);
      setReason('');
      setSuccess('Leave request submitted successfully.');
      await load(true);
    } catch (e: unknown) {
      setError(getReadableErrorMessage(e, 'Failed to apply leave'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelLeave = (id: string) => {
    if (actingId) return;
    Alert.alert('Cancel Leave', 'Are you sure you want to cancel this leave request?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          setActingId(id);
          try {
            await cancelLeave(id);
            setSelectedLeave(null);
            setSuccess('Leave request cancelled.');
            await load(true);
          } catch (e: unknown) {
            Alert.alert('Error', getReadableErrorMessage(e, 'Failed to cancel leave'));
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  const handleApprove = (id: string) => {
    if (actingId) return;
    Alert.alert('Approve Leave', 'Approve this leave request?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve',
        onPress: async () => {
          setActingId(id);
          setError(null);
          try {
            await approveLeave(id);
            setSuccess('Leave approved.');
            await load(true);
          } catch (e: unknown) {
            setError(getReadableErrorMessage(e, 'Failed to approve leave'));
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  const handleReject = (id: string) => {
    if (actingId) return;
    Alert.alert('Reject Leave', 'Reject this leave request?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject',
        style: 'destructive',
        onPress: async () => {
          setActingId(id);
          setError(null);
          try {
            await rejectLeave(id, rejectReason.trim() || undefined);
            setRejectReason('');
            setSuccess('Leave rejected.');
            await load(true);
          } catch (e: unknown) {
            setError(getReadableErrorMessage(e, 'Failed to reject leave'));
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  const tabOptions = useMemo(() => {
    const opts = [{ label: 'My Leaves', value: 'my' }];
    if (canApprove) {
      opts.push({ label: `Approvals (${pendingApprovals.length})`, value: 'approvals' });
    }
    return opts;
  }, [canApprove, pendingApprovals.length]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
    >
      <ScreenHeader title="Leave Management" subtitle="Balances, leave applications, and approvals" />

      {canApprove ? (
        <FilterChips
          options={tabOptions}
          selected={tab}
          onSelect={(v) => setTab(v as 'my' | 'approvals')}
        />
      ) : null}

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}
      {success ? (
        <StitchCard style={styles.successBanner}>
          <Text style={styles.successText}>{success}</Text>
        </StitchCard>
      ) : null}

      {loading ? (
        <LoadingState message="Loading leave data..." />
      ) : tab === 'approvals' && canApprove ? (
        <>
          <FormField
            label="Rejection Reason (optional)"
            inputProps={{
              value: rejectReason,
              onChangeText: setRejectReason,
              placeholder: 'Enter reason if rejecting',
            }}
          />
          {pendingApprovals.length === 0 ? (
            <EmptyState
              title="No Pending Leave Approvals"
              message="All leave requests have been processed."
            />
          ) : (
            pendingApprovals.map((item) => (
              <StitchCard key={item.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{item.employeeName || 'Employee'}</Text>
                  <StatusBadge status={item.status} />
                </View>
                <Text style={styles.metaText}>
                  {item.leaveTypeName || item.leaveType || 'Leave'} • {formatDate(item.startDate)} to{' '}
                  {formatDate(item.endDate)}
                </Text>
                {item.reason ? <Text style={styles.metaText}>Reason: {item.reason}</Text> : null}
                <View style={styles.actionsRow}>
                  <StitchButton
                    title="Approve"
                    onPress={() => handleApprove(item.id)}
                    loading={actingId === item.id}
                    disabled={Boolean(actingId)}
                    style={styles.flexBtn}
                  />
                  <StitchButton
                    title="Reject"
                    variant="danger"
                    onPress={() => handleReject(item.id)}
                    loading={actingId === item.id}
                    disabled={Boolean(actingId)}
                    style={styles.flexBtn}
                  />
                </View>
              </StitchCard>
            ))
          )}
        </>
      ) : (
        <>
          {/* Leave Balances */}
          {balances.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.balanceScroll}
            >
              {balances.map((b, idx) => (
                <StitchCard key={b.id || b.leaveType || idx} style={styles.balanceCard}>
                  <Text style={styles.balanceType}>
                    {b.leaveTypeName || b.leaveType || b.leaveTypeCode || 'Leave'}
                  </Text>
                  <Text style={styles.balanceValue}>
                    {b.availableDays ?? b.remainingDays ?? 0} days
                  </Text>
                  <Text style={styles.balanceSub}>
                    Used: {b.usedDays ?? 0} / {b.allocatedDays ?? 0}
                  </Text>
                </StitchCard>
              ))}
            </ScrollView>
          ) : null}

          {/* Apply Leave Form */}
          <StitchCard>
            <Text style={styles.sectionTitle}>Apply for Leave</Text>
            {leaveTypes.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.typePicker}
              >
                {leaveTypes.map((lt) => {
                  const code = lt.code || lt.name;
                  const active = code === leaveType;
                  return (
                    <TouchableOpacity
                      key={lt.id}
                      onPress={() => setLeaveType(code)}
                      style={[styles.typeChip, active && styles.typeChipActive]}
                    >
                      <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>
                        {lt.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (
              <FormField
                label="Leave Type"
                required
                inputProps={{
                  value: leaveType,
                  onChangeText: setLeaveType,
                  placeholder: 'CASUAL',
                }}
              />
            )}

            <FormField
              label="Start Date (YYYY-MM-DD)"
              required
              inputProps={{
                value: startDate,
                onChangeText: setStartDate,
                placeholder: '2026-12-15',
              }}
            />
            <FormField
              label="End Date (YYYY-MM-DD)"
              required
              inputProps={{
                value: endDate,
                onChangeText: setEndDate,
                placeholder: '2026-12-16',
              }}
            />
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Half Day</Text>
              <Switch value={halfDay} onValueChange={setHalfDay} />
            </View>
            <FormField
              label="Reason"
              required
              inputProps={{
                value: reason,
                onChangeText: setReason,
                placeholder: 'Reason for leave',
                multiline: true,
              }}
            />
            <StitchButton
              title="Submit Leave Request"
              onPress={handleApply}
              loading={submitting}
            />
          </StitchCard>

          <Text style={styles.sectionTitle}>My Leave History</Text>
          {leaves.length === 0 ? (
            <EmptyState
              title="No Leave Requests"
              message="You have not submitted any leave requests yet."
            />
          ) : (
            leaves.map((l) => (
              <TouchableOpacity
                key={l.id}
                onPress={() => setSelectedLeave(l)}
                activeOpacity={0.8}
              >
                <StitchCard>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>
                      {l.leaveTypeName || l.leaveType || 'Leave'}
                    </Text>
                    <StatusBadge status={l.status} />
                  </View>
                  <Text style={styles.metaText}>
                    {formatDate(l.startDate)} to {formatDate(l.endDate)}
                    {l.halfDay ? ' (Half Day)' : ''}
                  </Text>
                  {l.reason ? <Text style={styles.metaText}>{l.reason}</Text> : null}
                </StitchCard>
              </TouchableOpacity>
            ))
          )}
        </>
      )}

      {/* Leave Detail Modal */}
      <Modal
        visible={Boolean(selectedLeave)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedLeave(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Leave Details</Text>
            {selectedLeave ? (
              <>
                <Text style={styles.detailLine}>
                  Type: {selectedLeave.leaveTypeName || selectedLeave.leaveType}
                </Text>
                <Text style={styles.detailLine}>Status: {selectedLeave.status}</Text>
                <Text style={styles.detailLine}>
                  Dates: {formatDate(selectedLeave.startDate)} to {formatDate(selectedLeave.endDate)}
                </Text>
                {selectedLeave.totalDays ? (
                  <Text style={styles.detailLine}>Total Days: {selectedLeave.totalDays}</Text>
                ) : null}
                {selectedLeave.reason ? (
                  <Text style={styles.detailLine}>Reason: {selectedLeave.reason}</Text>
                ) : null}
                {selectedLeave.rejectionReason ? (
                  <Text style={styles.detailLine}>
                    Rejection Reason: {selectedLeave.rejectionReason}
                  </Text>
                ) : null}
                <View style={styles.actionsRow}>
                  {selectedLeave.status?.toUpperCase() === 'PENDING' ? (
                    <StitchButton
                      title="Cancel Request"
                      variant="danger"
                      onPress={() => handleCancelLeave(selectedLeave.id)}
                      loading={actingId === selectedLeave.id}
                      style={styles.flexBtn}
                    />
                  ) : null}
                  <StitchButton
                    title="Close"
                    variant="secondary"
                    onPress={() => setSelectedLeave(null)}
                    style={styles.flexBtn}
                  />
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: stitchColors.bg },
  content: { padding: stitchSpacing.lg, paddingBottom: 32 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: stitchColors.onSurface,
    marginBottom: stitchSpacing.sm,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: stitchColors.onSurface },
  metaText: { fontSize: 13, color: stitchColors.onSurfaceVariant, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: stitchSpacing.sm, marginTop: stitchSpacing.md },
  flexBtn: { flex: 1 },
  balanceScroll: { marginBottom: stitchSpacing.md, flexGrow: 0 },
  balanceCard: { minWidth: 140, marginRight: stitchSpacing.sm, marginBottom: 0 },
  balanceType: { fontSize: 12, fontWeight: '600', color: stitchColors.onSurfaceVariant },
  balanceValue: { fontSize: 18, fontWeight: '700', color: stitchColors.primary, marginTop: 4 },
  balanceSub: { fontSize: 11, color: stitchColors.outline, marginTop: 2 },
  typePicker: { marginBottom: stitchSpacing.md, flexGrow: 0 },
  typeChip: {
    paddingHorizontal: stitchSpacing.md,
    paddingVertical: 8,
    borderRadius: stitchRadius.md,
    borderWidth: 1,
    borderColor: stitchColors.outlineVariant,
    marginRight: stitchSpacing.sm,
  },
  typeChipActive: {
    backgroundColor: stitchColors.primary,
    borderColor: stitchColors.primary,
  },
  typeChipText: { fontSize: 13, fontWeight: '600', color: stitchColors.onSurfaceVariant },
  typeChipTextActive: { color: stitchColors.onPrimary },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: stitchSpacing.md,
  },
  switchLabel: { fontSize: 14, fontWeight: '600', color: stitchColors.onSurface },
  successBanner: {
    backgroundColor: stitchColors.successContainer,
    borderColor: stitchColors.successContainer,
  },
  successText: { color: stitchColors.onSuccessContainer, fontWeight: '600', fontSize: 13 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: stitchSpacing.lg,
  },
  modalCard: {
    backgroundColor: stitchColors.surface,
    borderRadius: stitchRadius.xl,
    padding: stitchSpacing.lg,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: stitchColors.onSurface,
    marginBottom: stitchSpacing.md,
  },
  detailLine: { fontSize: 14, color: stitchColors.onSurface, marginBottom: stitchSpacing.xs },
});
