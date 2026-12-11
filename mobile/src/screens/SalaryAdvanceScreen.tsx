import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  approveSalaryAdvance,
  cancelSalaryAdvance,
  getSalaryAdvanceRepayments,
  listMySalaryAdvances,
  listSalaryAdvances,
  rejectSalaryAdvance,
  requestSalaryAdvance,
  type SalaryAdvanceItem,
  type SalaryAdvanceRepayment,
} from '../services/salaryAdvanceService';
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
import { formatDate, formatINR, getReadableErrorMessage } from '../utils/formatters';

interface SalaryAdvanceScreenProps {
  isPayrollOrAdmin?: boolean;
}

export default function SalaryAdvanceScreen({
  isPayrollOrAdmin = false,
}: SalaryAdvanceScreenProps) {
  const [tab, setTab] = useState<'my' | 'approvals'>('my');
  const [myAdvances, setMyAdvances] = useState<SalaryAdvanceItem[]>([]);
  const [allAdvances, setAllAdvances] = useState<SalaryAdvanceItem[]>([]);
  const [amount, setAmount] = useState('');
  const [installments, setInstallments] = useState('');
  const [reason, setReason] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  const [selectedItem, setSelectedItem] = useState<SalaryAdvanceItem | null>(null);
  const [repayments, setRepayments] = useState<SalaryAdvanceRepayment[]>([]);
  const [loadingRepayments, setLoadingRepayments] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const myList = await listMySalaryAdvances();
        setMyAdvances(myList);
        if (isPayrollOrAdmin) {
          const allList = await listSalaryAdvances().catch(() => []);
          setAllAdvances(allList);
        }
      } catch (e: unknown) {
        setError(getReadableErrorMessage(e, 'Failed to load salary advances'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isPayrollOrAdmin],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const openDetails = async (item: SalaryAdvanceItem) => {
    setSelectedItem(item);
    setRepayments([]);
    setLoadingRepayments(true);
    try {
      const reps = await getSalaryAdvanceRepayments(item.id);
      setRepayments(reps);
    } catch {
      setRepayments([]);
    } finally {
      setLoadingRepayments(false);
    }
  };

  const handleRequest = async () => {
    if (submitting) return;
    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0 || !reason.trim()) {
      setError('Please enter a valid amount and reason.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await requestSalaryAdvance({
        amount: numericAmount,
        reason: reason.trim(),
        installmentCount: installments.trim() ? Number(installments) : undefined,
      });
      setAmount('');
      setInstallments('');
      setReason('');
      setSuccess('Salary advance request submitted.');
      await load(true);
    } catch (e: unknown) {
      setError(getReadableErrorMessage(e, 'Failed to submit salary advance request'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = (id: string) => {
    if (actingId) return;
    Alert.alert('Cancel Request', 'Cancel this salary advance request?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          setActingId(id);
          try {
            await cancelSalaryAdvance(id);
            setSelectedItem(null);
            setSuccess('Request cancelled.');
            await load(true);
          } catch (e: unknown) {
            Alert.alert('Error', getReadableErrorMessage(e, 'Failed to cancel request'));
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  const handleApprove = (item: SalaryAdvanceItem) => {
    if (actingId) return;
    const reqAmt = item.requestedAmount ?? item.amount;
    Alert.alert(
      'Approve Salary Advance',
      `Approve ${formatINR(reqAmt)} for ${item.employeeName || 'this employee'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            setActingId(item.id);
            try {
              await approveSalaryAdvance(item.id, reqAmt);
              setSuccess('Salary advance approved.');
              await load(true);
            } catch (e: unknown) {
              setError(getReadableErrorMessage(e, 'Approval failed'));
            } finally {
              setActingId(null);
            }
          },
        },
      ],
    );
  };

  const handleReject = (item: SalaryAdvanceItem) => {
    if (actingId) return;
    Alert.alert('Reject Salary Advance', 'Reject this salary advance request?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject',
        style: 'destructive',
        onPress: async () => {
          setActingId(item.id);
          try {
            await rejectSalaryAdvance(item.id, rejectReason.trim() || undefined);
            setRejectReason('');
            setSuccess('Salary advance rejected.');
            await load(true);
          } catch (e: unknown) {
            setError(getReadableErrorMessage(e, 'Rejection failed'));
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  const pendingApprovals = useMemo(
    () => allAdvances.filter((a) => a.status?.toUpperCase() === 'PENDING'),
    [allAdvances],
  );

  const tabOptions = useMemo(() => {
    const opts = [{ label: 'My Requests', value: 'my' }];
    if (isPayrollOrAdmin) {
      opts.push({ label: `Approvals (${pendingApprovals.length})`, value: 'approvals' });
    }
    return opts;
  }, [isPayrollOrAdmin, pendingApprovals.length]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
    >
      <ScreenHeader
        title="Salary Advances"
        subtitle="Request advances, track installments, and manage approvals"
      />

      {isPayrollOrAdmin ? (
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
        <LoadingState message="Loading salary advances..." />
      ) : tab === 'approvals' && isPayrollOrAdmin ? (
        <>
          <FormField
            label="Rejection Reason (optional)"
            inputProps={{
              value: rejectReason,
              onChangeText: setRejectReason,
              placeholder: 'Reason if rejecting a request',
            }}
          />
          {pendingApprovals.length === 0 ? (
            <EmptyState
              title="No Pending Advances"
              message="There are no pending salary advance requests."
            />
          ) : (
            pendingApprovals.map((item) => (
              <StitchCard key={item.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{item.employeeName || 'Employee'}</Text>
                  <StatusBadge status={item.status} />
                </View>
                <Text style={styles.amountText}>
                  Requested: {formatINR(item.requestedAmount ?? item.amount)}
                </Text>
                {item.reason ? <Text style={styles.metaText}>Reason: {item.reason}</Text> : null}
                <View style={styles.actionsRow}>
                  <StitchButton
                    title="Approve"
                    onPress={() => handleApprove(item)}
                    loading={actingId === item.id}
                    disabled={Boolean(actingId)}
                    style={styles.flexBtn}
                  />
                  <StitchButton
                    title="Reject"
                    variant="danger"
                    onPress={() => handleReject(item)}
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
          <StitchCard>
            <Text style={styles.sectionTitle}>Request Salary Advance</Text>
            <FormField
              label="Amount (₹)"
              required
              inputProps={{
                value: amount,
                onChangeText: setAmount,
                keyboardType: 'numeric',
                placeholder: 'e.g. 15000',
              }}
            />
            <FormField
              label="Installments (months, optional)"
              inputProps={{
                value: installments,
                onChangeText: setInstallments,
                keyboardType: 'numeric',
                placeholder: 'e.g. 3',
              }}
            />
            <FormField
              label="Reason"
              required
              inputProps={{
                value: reason,
                onChangeText: setReason,
                placeholder: 'Reason for salary advance',
                multiline: true,
              }}
            />
            <StitchButton
              title="Submit Request"
              onPress={handleRequest}
              loading={submitting}
            />
          </StitchCard>

          <Text style={styles.sectionTitle}>My Advance History</Text>
          {myAdvances.length === 0 ? (
            <EmptyState
              title="No Salary Advances"
              message="You have not requested any salary advances."
            />
          ) : (
            myAdvances.map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() => void openDetails(item)}
                activeOpacity={0.8}
              >
                <StitchCard>
                  <View style={styles.rowBetween}>
                    <Text style={styles.amountText}>
                      {formatINR(item.requestedAmount ?? item.amount)}
                    </Text>
                    <StatusBadge status={item.status} />
                  </View>
                  {item.approvedAmount !== undefined ? (
                    <Text style={styles.metaText}>
                      Approved: {formatINR(item.approvedAmount)}
                    </Text>
                  ) : null}
                  {item.outstandingBalance !== undefined ? (
                    <Text style={styles.metaText}>
                      Outstanding: {formatINR(item.outstandingBalance)}
                    </Text>
                  ) : null}
                  {item.reason ? <Text style={styles.metaText}>{item.reason}</Text> : null}
                </StitchCard>
              </TouchableOpacity>
            ))
          )}
        </>
      )}

      {/* Detail & Repayments Modal */}
      <Modal
        visible={Boolean(selectedItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Salary Advance Details</Text>
            {selectedItem ? (
              <>
                <Text style={styles.detailLine}>
                  Requested: {formatINR(selectedItem.requestedAmount ?? selectedItem.amount)}
                </Text>
                {selectedItem.approvedAmount !== undefined ? (
                  <Text style={styles.detailLine}>
                    Approved: {formatINR(selectedItem.approvedAmount)}
                  </Text>
                ) : null}
                {selectedItem.outstandingBalance !== undefined ? (
                  <Text style={styles.detailLine}>
                    Outstanding: {formatINR(selectedItem.outstandingBalance)}
                  </Text>
                ) : null}
                <Text style={styles.detailLine}>Status: {selectedItem.status}</Text>
                {selectedItem.reason ? (
                  <Text style={styles.detailLine}>Reason: {selectedItem.reason}</Text>
                ) : null}

                <Text style={[styles.sectionTitle, { marginTop: stitchSpacing.md }]}>
                  Installments
                </Text>
                {loadingRepayments ? (
                  <LoadingState message="Loading installments..." />
                ) : repayments.length === 0 ? (
                  <Text style={styles.metaText}>No installment schedule available.</Text>
                ) : (
                  repayments.map((rep, i) => (
                    <View key={rep.id || i} style={styles.repaymentRow}>
                      <Text style={styles.metaText}>
                        #{rep.installmentNumber ?? i + 1} • {formatDate(rep.dueDate)}
                      </Text>
                      <Text style={styles.metaText}>
                        {formatINR(rep.amount)} ({rep.status || 'PENDING'})
                      </Text>
                    </View>
                  ))
                )}

                <View style={styles.actionsRow}>
                  {selectedItem.status?.toUpperCase() === 'PENDING' ? (
                    <StitchButton
                      title="Cancel Request"
                      variant="danger"
                      onPress={() => handleCancel(selectedItem.id)}
                      loading={actingId === selectedItem.id}
                      style={styles.flexBtn}
                    />
                  ) : null}
                  <StitchButton
                    title="Close"
                    variant="secondary"
                    onPress={() => setSelectedItem(null)}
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
  amountText: { fontSize: 16, fontWeight: '700', color: stitchColors.primary },
  metaText: { fontSize: 13, color: stitchColors.onSurfaceVariant, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: stitchSpacing.sm, marginTop: stitchSpacing.md },
  flexBtn: { flex: 1 },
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
  repaymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: stitchColors.outlineVariant,
  },
});
