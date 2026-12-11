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
  approveReimbursement,
  cancelReimbursement,
  listAllReimbursements,
  listMyReimbursements,
  rejectReimbursement,
  submitReimbursement,
  type ReimbursementItem,
} from '../services/reimbursementService';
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
import { downloadFile } from '../utils/downloadFile';

const APPROVER_ROLES = ['MANAGER', 'HR_MANAGER', 'COMPANY_ADMIN', 'SUPER_ADMIN', 'ADMIN'];

export default function ReimbursementScreen({ roles = [] }: { roles?: string[] }) {
  const canApprove = roles.some((r) =>
    APPROVER_ROLES.includes(r.replace(/^ROLE_/, '').toUpperCase()),
  );
  const [tab, setTab] = useState<'my' | 'approvals'>('my');
  const [items, setItems] = useState<ReimbursementItem[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('TRAVEL');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [selectedItem, setSelectedItem] = useState<ReimbursementItem | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(
    async (activeTab: 'my' | 'approvals' = tab, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        if (activeTab === 'approvals' && canApprove) {
          setItems(await listAllReimbursements());
        } else {
          setItems(await listMyReimbursements());
        }
      } catch (e: unknown) {
        setError(getReadableErrorMessage(e, 'Failed to load reimbursements'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [canApprove, tab],
  );

  useEffect(() => {
    void load(tab);
  }, [tab, load]);

  const handleSubmit = async () => {
    if (submitting) return;
    const numericAmount = Number(amount);
    if (!title.trim() || !numericAmount || numericAmount <= 0) {
      setError('Title and a valid amount are required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await submitReimbursement({
        title: title.trim(),
        category: category.trim() || 'TRAVEL',
        amount: numericAmount,
        description: description.trim() || undefined,
      });
      setTitle('');
      setAmount('');
      setDescription('');
      setSuccess('Reimbursement request submitted.');
      await load('my', true);
    } catch (e: unknown) {
      setError(getReadableErrorMessage(e, 'Failed to submit reimbursement'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = (id: string) => {
    if (actingId) return;
    Alert.alert('Approve Reimbursement', 'Approve this reimbursement request?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve',
        onPress: async () => {
          setActingId(id);
          setError(null);
          try {
            await approveReimbursement(id);
            setSelectedItem(null);
            setSuccess('Reimbursement approved.');
            await load(tab, true);
          } catch (e: unknown) {
            setError(getReadableErrorMessage(e, 'Approval failed'));
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  const handleReject = (id: string) => {
    if (actingId) return;
    Alert.alert('Reject Reimbursement', 'Reject this reimbursement request?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject',
        style: 'destructive',
        onPress: async () => {
          setActingId(id);
          setError(null);
          try {
            await rejectReimbursement(id, rejectReason.trim() || undefined);
            setRejectReason('');
            setSelectedItem(null);
            setSuccess('Reimbursement rejected.');
            await load(tab, true);
          } catch (e: unknown) {
            setError(getReadableErrorMessage(e, 'Rejection failed'));
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  const handleCancel = (id: string) => {
    if (actingId) return;
    Alert.alert('Cancel Request', 'Cancel this reimbursement request?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          setActingId(id);
          try {
            await cancelReimbursement(id);
            setSelectedItem(null);
            setSuccess('Reimbursement cancelled.');
            await load(tab, true);
          } catch (e: unknown) {
            setError(getReadableErrorMessage(e, 'Cancellation failed'));
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  const handleViewReceipt = async (id: string) => {
    if (downloadingReceipt) return;
    setDownloadingReceipt(true);
    try {
      await downloadFile(`/reimbursements/${id}/receipt`, `reimbursement-${id}-receipt.pdf`);
    } catch (e: unknown) {
      Alert.alert(
        'Receipt Unavailable',
        getReadableErrorMessage(e, 'No receipt attached or unable to download.'),
      );
    } finally {
      setDownloadingReceipt(false);
    }
  };

  const tabOptions = useMemo(() => {
    const opts = [{ label: 'My Requests', value: 'my' }];
    if (canApprove) {
      opts.push({ label: 'Approvals Queue', value: 'approvals' });
    }
    return opts;
  }, [canApprove]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void load(tab, true)} />
      }
    >
      <ScreenHeader
        title="Reimbursements"
        subtitle="Submit claims, view receipts, and manage approvals"
      />

      {canApprove ? (
        <FilterChips
          options={tabOptions}
          selected={tab}
          onSelect={(v) => setTab(v as 'my' | 'approvals')}
        />
      ) : null}

      {error ? <ErrorState message={error} onRetry={() => void load(tab)} /> : null}
      {success ? (
        <StitchCard style={styles.successBanner}>
          <Text style={styles.successText}>{success}</Text>
        </StitchCard>
      ) : null}

      {tab === 'my' ? (
        <StitchCard>
          <Text style={styles.sectionTitle}>Submit Reimbursement</Text>
          <FormField
            label="Title"
            required
            inputProps={{
              value: title,
              onChangeText: setTitle,
              placeholder: 'e.g. Client Visit Travel',
            }}
          />
          <FormField
            label="Category"
            required
            inputProps={{
              value: category,
              onChangeText: setCategory,
              placeholder: 'TRAVEL, MEALS, MEDICAL',
            }}
          />
          <FormField
            label="Amount (₹)"
            required
            inputProps={{
              value: amount,
              onChangeText: setAmount,
              keyboardType: 'numeric',
              placeholder: 'e.g. 1250',
            }}
          />
          <FormField
            label="Description"
            inputProps={{
              value: description,
              onChangeText: setDescription,
              placeholder: 'Optional details',
              multiline: true,
            }}
          />
          <StitchButton
            title="Submit Claim"
            onPress={handleSubmit}
            loading={submitting}
          />
        </StitchCard>
      ) : (
        <FormField
          label="Rejection Reason (optional)"
          inputProps={{
            value: rejectReason,
            onChangeText: setRejectReason,
            placeholder: 'Enter reason if rejecting a claim',
          }}
        />
      )}

      <Text style={styles.sectionTitle}>
        {tab === 'approvals' ? 'Reimbursement Queue' : 'My Reimbursement History'}
      </Text>

      {loading ? (
        <LoadingState message="Loading reimbursements..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No Reimbursements"
          message={
            tab === 'approvals'
              ? 'No reimbursement requests in the queue.'
              : 'You have not submitted any reimbursement claims.'
          }
        />
      ) : (
        items.map((item) => (
          <TouchableOpacity
            key={item.id}
            onPress={() => setSelectedItem(item)}
            activeOpacity={0.8}
          >
            <StitchCard>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{item.title || item.category || 'Claim'}</Text>
                <StatusBadge status={item.status} />
              </View>
              {item.employeeName ? (
                <Text style={styles.metaText}>Employee: {item.employeeName}</Text>
              ) : null}
              <Text style={styles.amountText}>{formatINR(item.amount)}</Text>
              {item.expenseDate ? (
                <Text style={styles.metaText}>Date: {formatDate(item.expenseDate)}</Text>
              ) : null}
              {tab === 'approvals' && item.status?.toUpperCase() === 'PENDING' ? (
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
              ) : null}
            </StitchCard>
          </TouchableOpacity>
        ))
      )}

      {/* Reimbursement Detail Modal */}
      <Modal
        visible={Boolean(selectedItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reimbursement Details</Text>
            {selectedItem ? (
              <>
                <Text style={styles.detailLine}>
                  Title: {selectedItem.title || selectedItem.category || 'Claim'}
                </Text>
                {selectedItem.employeeName ? (
                  <Text style={styles.detailLine}>Employee: {selectedItem.employeeName}</Text>
                ) : null}
                <Text style={styles.detailLine}>Amount: {formatINR(selectedItem.amount)}</Text>
                <Text style={styles.detailLine}>Status: {selectedItem.status}</Text>
                {selectedItem.description ? (
                  <Text style={styles.detailLine}>Description: {selectedItem.description}</Text>
                ) : null}

                <View style={{ marginTop: stitchSpacing.sm }}>
                  <StitchButton
                    title="View / Download Receipt"
                    variant="secondary"
                    onPress={() => void handleViewReceipt(selectedItem.id)}
                    loading={downloadingReceipt}
                  />
                </View>

                <View style={styles.actionsRow}>
                  {tab === 'my' && selectedItem.status?.toUpperCase() === 'PENDING' ? (
                    <StitchButton
                      title="Cancel Claim"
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
  amountText: { fontSize: 16, fontWeight: '700', color: stitchColors.primary, marginTop: 2 },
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
});
