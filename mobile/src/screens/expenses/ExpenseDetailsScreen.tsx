
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  ExpenseDto,
  getExpenseById,
  cancelExpense,
  downloadExpenseReceipt,
} from '../../services/expenseService';

type Props = {
  expenseId: string;
  onBack?: () => void;
  onUpdated?: () => void;
};

const STATUS_COLORS: Record<string, string> = {
  SUBMITTED: '#2563eb',
  PENDING: '#d97706',
  UNDER_REVIEW: '#7c3aed',
  APPROVED: '#059669',
  REJECTED: '#dc2626',
  REIMBURSED: '#0d9488',
  CANCELLED: '#6b7280',
};

const STATUS_LABELS: Record<string, string> = {
  SUBMITTED: 'Submitted',
  PENDING: 'Pending',
  UNDER_REVIEW: 'Under Review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  REIMBURSED: 'Reimbursed',
  CANCELLED: 'Cancelled',
};

const formatDate = (date?: string) => {
  if (!date) return 'Not available';

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatAmount = (amount?: number | string) => {
  const value = Number(amount || 0);

  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export default function ExpenseDetailsScreen({
  expenseId,
  onBack,
  onUpdated,
}: Props) {
  const [expense, setExpense] = useState<ExpenseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const loadExpense = useCallback(async () => {
    try {
      const response: any = await getExpenseById(expenseId);

      const data = response?.data?.data ?? response?.data ?? response;

      setExpense(data);
    } catch (error: any) {
      Alert.alert(
        'Error',
        error?.response?.data?.message ||
          'Unable to load expense details.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [expenseId]);

  useEffect(() => {
    loadExpense();
  }, [loadExpense]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadExpense();
  };

  const handleCancel = () => {
    Alert.alert(
      'Cancel Expense',
      'Are you sure you want to cancel this expense claim?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              setActionLoading(true);
              await cancelExpense(expenseId);
              Alert.alert('Success', 'Expense cancelled successfully.');
              await loadExpense();
              onUpdated?.();
            } catch (error: any) {
              Alert.alert(
                'Cancellation failed',
                error?.response?.data?.message ||
                  'Unable to cancel this expense.',
              );
            } finally {
              setActionLoading(false);
            }
          },
        },
      ],
    );
  };

  const handleDownloadReceipt = async () => {
    if (!expense?.hasReceipt) {
      Alert.alert('No receipt', 'No receipt is attached to this expense.');
      return;
    }

    try {
      setActionLoading(true);

      await downloadExpenseReceipt(
        expense.id,
        expense.fileName || `expense-${expense.id}-receipt`,
      );
    } catch (error: any) {
      Alert.alert(
        'Download failed',
        error?.response?.data?.message ||
          'Unable to download receipt.',
      );
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6257e8" />
        <Text style={styles.loadingText}>Loading expense details...</Text>
      </View>
    );
  }

  if (!expense) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Expense not found</Text>
        <Text style={styles.emptyText}>
          Unable to find the requested expense.
        </Text>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const status = String(expense.status || '').toUpperCase();
  const statusColor = STATUS_COLORS[status] || '#6b7280';

  const canCancel = [
    'SUBMITTED',
    'UNDER_REVIEW',
    'PENDING',
  ].includes(status);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={['#6257e8']}
        />
      }
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.heading}>Expense Details</Text>
          <Text style={styles.subtitle}>
            Expense #{expense.id}
          </Text>
        </View>

        {onBack && (
          <TouchableOpacity onPress={onBack}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.amountCard}>
        <Text style={styles.amountLabel}>Total Expense</Text>
        <Text style={styles.amount}>
          {formatAmount(expense.amount)}
        </Text>

        <View
          style={[
            styles.statusBadge,
            { backgroundColor: `${statusColor}18` },
          ]}
        >
          <View
            style={[styles.statusDot, { backgroundColor: statusColor }]}
          />
          <Text style={[styles.statusText, { color: statusColor }]}>
            {STATUS_LABELS[status] || status}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Expense Information</Text>

        <DetailRow label="Expense ID" value={String(expense.id)} />
        <DetailRow
          label="Employee"
          value={expense.employeeName || 'Not available'}
        />
        <DetailRow
          label="Employee Code"
          value={expense.employeeCode || 'Not available'}
        />
        <DetailRow
          label="Category"
          value={String(expense.category || '').replace(/_/g, ' ')}
        />
        <DetailRow
          label="Expense Date"
          value={formatDate(expense.expenseDate)}
        />
        <DetailRow
          label="Submitted On"
          value={formatDate(expense.createdAt)}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Description</Text>
        <Text style={styles.description}>
          {expense.description || 'No description provided.'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Receipt</Text>

        {expense.hasReceipt ? (
          <>
            <View style={styles.receiptBox}>
              <Text style={styles.receiptIcon}>📎</Text>
              <View style={styles.receiptInfo}>
                <Text style={styles.receiptName} numberOfLines={2}>
                  {expense.fileName || 'Attached receipt'}
                </Text>
                <Text style={styles.receiptHint}>
                  {expense.contentType || 'Receipt attachment'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.downloadButton}
              onPress={handleDownloadReceipt}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.downloadButtonText}>
                  Download Receipt
                </Text>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <Text style={styles.mutedText}>
            No receipt attached.
          </Text>
        )}
      </View>

      {(expense.approverName || expense.rejectionReason) && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Approval Information</Text>

          {expense.approverName && (
            <DetailRow
              label="Approver"
              value={expense.approverName}
            />
          )}

          {expense.rejectionReason && (
            <>
              <Text style={styles.rejectionLabel}>
                Rejection Reason
              </Text>
              <Text style={styles.rejectionText}>
                {expense.rejectionReason}
              </Text>
            </>
          )}
        </View>
      )}

      {canCancel && (
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={handleCancel}
          disabled={actionLoading}
        >
          {actionLoading ? (
            <ActivityIndicator color="#dc2626" />
          ) : (
            <Text style={styles.cancelButtonText}>
              Cancel Expense Claim
            </Text>
          )}
        </TouchableOpacity>
      )}

      {status === 'REIMBURSED' && (
        <View style={styles.successBox}>
          <Text style={styles.successText}>
            ✓ This expense has been reimbursed.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f6f7fb',
  },
  content: {
    padding: 16,
    paddingBottom: 35,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f6f7fb',
    padding: 25,
  },
  loadingText: {
    color: '#85899b',
    marginTop: 12,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#25283b',
  },
  emptyText: {
    color: '#85899b',
    marginTop: 8,
  },
  backButton: {
    backgroundColor: '#6257e8',
    paddingHorizontal: 25,
    paddingVertical: 12,
    borderRadius: 9,
    marginTop: 20,
  },
  backButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  heading: {
    fontSize: 23,
    fontWeight: '800',
    color: '#20243a',
  },
  subtitle: {
    fontSize: 13,
    color: '#85899b',
    marginTop: 5,
  },
  backText: {
    color: '#6257e8',
    fontWeight: '700',
  },
  amountCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 22,
    alignItems: 'center',
    marginBottom: 15,
    elevation: 2,
  },
  amountLabel: {
    color: '#85899b',
    fontSize: 13,
  },
  amount: {
    color: '#20243a',
    fontSize: 31,
    fontWeight: '900',
    marginTop: 7,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    marginTop: 14,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 5,
    marginRight: 7,
  },
  statusText: {
    fontWeight: '700',
    fontSize: 12,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 17,
    marginBottom: 14,
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#25283b',
    marginBottom: 15,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f5',
  },
  detailLabel: {
    color: '#85899b',
    fontSize: 13,
    flex: 1,
  },
  detailValue: {
    color: '#34384d',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  description: {
    color: '#555a6e',
    fontSize: 14,
    lineHeight: 22,
  },
  receiptBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f7f7fc',
    padding: 13,
    borderRadius: 10,
  },
  receiptIcon: {
    fontSize: 25,
    marginRight: 12,
  },
  receiptInfo: {
    flex: 1,
  },
  receiptName: {
    fontSize: 13,
    color: '#34384d',
    fontWeight: '700',
  },
  receiptHint: {
    fontSize: 11,
    color: '#9295a6',
    marginTop: 4,
  },
  downloadButton: {
    backgroundColor: '#6257e8',
    padding: 13,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 13,
  },
  downloadButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  mutedText: {
    color: '#9295a6',
    fontSize: 13,
  },
  rejectionLabel: {
    color: '#dc2626',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 14,
  },
  rejectionText: {
    color: '#555a6e',
    marginTop: 7,
    lineHeight: 20,
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: '#dc2626',
    borderRadius: 11,
    padding: 15,
    alignItems: 'center',
    marginTop: 5,
  },
  cancelButtonText: {
    color: '#dc2626',
    fontWeight: '800',
  },
  successBox: {
    backgroundColor: '#e8f7ef',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  successText: {
    color: '#059669',
    fontWeight: '700',
  },
});
