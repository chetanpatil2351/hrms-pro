
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  ExpenseDto,
  ExpenseCategory,
  ExpenseStatus,
  getAllExpenses,
  approveExpense,
  rejectExpense,
  reimburseExpense,
} from '../../services/expenseService';

const STATUS_FILTERS = [
  'ALL',
  'SUBMITTED',
  'PENDING',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'REIMBURSED',
] as const;

const CATEGORY_FILTERS = [
  'ALL',
  'TRAVEL',
  'FOOD',
  'ACCOMMODATION',
  'OFFICE_SUPPLIES',
  'FUEL',
  'MEDICAL',
  'OTHER',
] as const;

const STATUS_COLORS: Record<string, string> = {
  SUBMITTED: '#2563eb',
  PENDING: '#d97706',
  UNDER_REVIEW: '#7c3aed',
  APPROVED: '#059669',
  REJECTED: '#dc2626',
  REIMBURSED: '#0d9488',
  CANCELLED: '#6b7280',
};

const formatAmount = (amount?: number | string) => {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDate = (date?: string) => {
  if (!date) return 'N/A';

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getExpenseList = (response: any): ExpenseDto[] => {
  const candidates = [
    response?.data?.data?.content,
    response?.data?.content,
    response?.data?.data?.items,
    response?.data?.items,
    response?.data?.data,
    response?.data,
    response?.content,
    response?.items,
    response,
  ];

  return candidates.find(Array.isArray) || [];
};

type Props = {
  onOpenExpense?: (expenseId: string) => void;
  onUpdated?: () => void;
};

export default function AdminExpensesScreen({
  onOpenExpense,
  onUpdated,
}: Props) {
  const [expenses, setExpenses] = useState<ExpenseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchText, setSearchText] = useState('');

  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<ExpenseDto | null>(
    null,
  );
  const [rejectionReason, setRejectionReason] = useState('');

  const loadExpenses = useCallback(async () => {
    try {
      const filters: {
        status?: ExpenseStatus;
        category?: ExpenseCategory;
        page: number;
        size: number;
      } = {
        page: 0,
        size: 100,
      };

      if (statusFilter !== 'ALL') {
        filters.status = statusFilter as ExpenseStatus;
      }

      if (categoryFilter !== 'ALL') {
        filters.category = categoryFilter as ExpenseCategory;
      }

      const response = await getAllExpenses(filters);
      setExpenses(getExpenseList(response));
    } catch (error: any) {
      Alert.alert(
        'Unable to load expenses',
        error?.response?.data?.message ||
          'Please check your access and try again.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter, categoryFilter]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const refresh = () => {
    setRefreshing(true);
    loadExpenses();
  };

  const runAction = async (
    action: () => Promise<unknown>,
    successMessage: string,
  ) => {
    try {
      setActionLoading(true);
      await action();
      Alert.alert('Success', successMessage);
      await loadExpenses();
      onUpdated?.();
    } catch (error: any) {
      Alert.alert(
        'Action failed',
        error?.response?.data?.message ||
          error?.message ||
          'Please try again.',
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = (expense: ExpenseDto) => {
    Alert.alert(
      'Approve Expense',
      `Approve ${formatAmount(expense.amount)} for ${
        expense.employeeName || 'this employee'
      }?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: () =>
            runAction(
              () => approveExpense(String(expense.id)),
              'Expense approved successfully.',
            ),
        },
      ],
    );
  };

  const openRejectModal = (expense: ExpenseDto) => {
    setSelectedExpense(expense);
    setRejectionReason('');
    setRejectModalVisible(true);
  };

  const handleReject = async () => {
    if (!selectedExpense) return;

    if (!rejectionReason.trim()) {
      Alert.alert('Reason required', 'Enter a rejection reason.');
      return;
    }

    setRejectModalVisible(false);

    await runAction(
      () =>
        rejectExpense(
          String(selectedExpense.id),
          rejectionReason.trim(),
        ),
      'Expense rejected successfully.',
    );

    setSelectedExpense(null);
    setRejectionReason('');
  };

  const handleReimburse = (expense: ExpenseDto) => {
    Alert.alert(
      'Mark as Reimbursed',
      `Mark ${formatAmount(expense.amount)} as reimbursed?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: () =>
            runAction(
              () => reimburseExpense(String(expense.id)),
              'Expense marked as reimbursed.',
            ),
        },
      ],
    );
  };

  const filteredExpenses = expenses.filter((expense) => {
    const search = searchText.trim().toLowerCase();

    if (!search) return true;

    return (
      String(expense.employeeName || '').toLowerCase().includes(search) ||
      String(expense.employeeCode || '').toLowerCase().includes(search) ||
      String(expense.id).toLowerCase().includes(search)
    );
  });

  const pendingCount = expenses.filter((expense) =>
    ['SUBMITTED', 'PENDING', 'UNDER_REVIEW'].includes(
      String(expense.status).toUpperCase(),
    ),
  ).length;

  const approvedCount = expenses.filter(
    (expense) =>
      String(expense.status).toUpperCase() === 'APPROVED',
  ).length;

  const reimbursedCount = expenses.filter(
    (expense) =>
      String(expense.status).toUpperCase() === 'REIMBURSED',
  ).length;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6257e8" />
        <Text style={styles.loadingText}>Loading admin expenses...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={['#6257e8']}
          />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.heading}>Admin Expenses</Text>
            <Text style={styles.subtitle}>
              Review and manage employee expense claims
            </Text>
          </View>

          <TouchableOpacity onPress={refresh} style={styles.refreshButton}>
            <Text style={styles.refreshText}>↻</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.statsRow}>
          <StatCard
            label="Total Claims"
            value={String(expenses.length)}
            color="#6257e8"
          />
          <StatCard
            label="Pending"
            value={String(pendingCount)}
            color="#d97706"
          />
          <StatCard
            label="Approved"
            value={String(approvedCount)}
            color="#059669"
          />
        </View>

        <View style={styles.statsRow}>
          <StatCard
            label="Reimbursed"
            value={String(reimbursedCount)}
            color="#0d9488"
          />
        </View>

        <TextInput
          style={styles.searchInput}
          placeholder="Search employee, code or expense ID..."
          value={searchText}
          onChangeText={setSearchText}
          autoCapitalize="none"
        />

        <Text style={styles.filterTitle}>Filter by Status</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {STATUS_FILTERS.map((status) => {
            const selected = statusFilter === status;

            return (
              <TouchableOpacity
                key={status}
                style={[
                  styles.filterChip,
                  selected && styles.activeFilterChip,
                ]}
                onPress={() => setStatusFilter(status)}
              >
                <Text
                  style={[
                    styles.filterText,
                    selected && styles.activeFilterText,
                  ]}
                >
                  {status === 'ALL' ? 'All' : status.replace(/_/g, ' ')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.filterTitle}>Filter by Category</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {CATEGORY_FILTERS.map((category) => {
            const selected = categoryFilter === category;

            return (
              <TouchableOpacity
                key={category}
                style={[
                  styles.filterChip,
                  selected && styles.activeFilterChip,
                ]}
                onPress={() => setCategoryFilter(category)}
              >
                <Text
                  style={[
                    styles.filterText,
                    selected && styles.activeFilterText,
                  ]}
                >
                  {category === 'ALL' ? 'All' : category.replace(/_/g, ' ')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>Expense Claims</Text>
          <Text style={styles.resultCount}>
            {filteredExpenses.length} records
          </Text>
        </View>

        {filteredExpenses.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No expenses found</Text>
            <Text style={styles.emptyText}>
              Try changing your filters or search.
            </Text>
          </View>
        ) : (
          filteredExpenses.map((expense) => {
            const status = String(expense.status || '').toUpperCase();
            const statusColor = STATUS_COLORS[status] || '#6b7280';

            const canApprove = [
              'SUBMITTED',
              'PENDING',
              'UNDER_REVIEW',
            ].includes(status);

            const canReimburse = status === 'APPROVED';

            return (
              <View key={String(expense.id)} style={styles.expenseCard}>
                <View style={styles.expenseTop}>
                  <View style={styles.employeeInfo}>
                    <Text style={styles.employeeName}>
                      {expense.employeeName || 'Employee'}
                    </Text>
                    <Text style={styles.employeeCode}>
                      {expense.employeeCode || 'No employee code'}
                    </Text>
                  </View>

                  <Text style={styles.amount}>
                    {formatAmount(expense.amount)}
                  </Text>
                </View>

                <View style={styles.expenseMeta}>
                  <Text style={styles.category}>
                    {String(expense.category || '').replace(/_/g, ' ')}
                  </Text>
                  <Text style={styles.date}>
                    {formatDate(expense.expenseDate)}
                  </Text>
                </View>

                <View style={styles.statusRow}>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: `${statusColor}18` },
                    ]}
                  >
                    <Text
                      style={[styles.statusText, { color: statusColor }]}
                    >
                      {status.replace(/_/g, ' ')}
                    </Text>
                  </View>

                  {expense.hasReceipt && (
                    <Text style={styles.receiptLabel}>📎 Receipt</Text>
                  )}
                </View>

                {expense.description ? (
                  <Text style={styles.description} numberOfLines={2}>
                    {expense.description}
                  </Text>
                ) : null}

                <View style={styles.actions}>
                  {onOpenExpense && (
                    <TouchableOpacity
                      style={styles.detailsButton}
                      onPress={() => onOpenExpense(String(expense.id))}
                    >
                      <Text style={styles.detailsButtonText}>Details</Text>
                    </TouchableOpacity>
                  )}

                  {canApprove && (
                    <>
                      <TouchableOpacity
                        style={styles.approveButton}
                        disabled={actionLoading}
                        onPress={() => handleApprove(expense)}
                      >
                        <Text style={styles.approveButtonText}>Approve</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.rejectButton}
                        disabled={actionLoading}
                        onPress={() => openRejectModal(expense)}
                      >
                        <Text style={styles.rejectButtonText}>Reject</Text>
                      </TouchableOpacity>
                    </>
                  )}

                  {canReimburse && (
                    <TouchableOpacity
                      style={styles.reimburseButton}
                      disabled={actionLoading}
                      onPress={() => handleReimburse(expense)}
                    >
                      <Text style={styles.reimburseButtonText}>
                        Mark Reimbursed
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={rejectModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reject Expense</Text>
            <Text style={styles.modalSubtitle}>
              Please provide a reason for rejecting this claim.
            </Text>

            <TextInput
              style={styles.reasonInput}
              placeholder="Enter rejection reason..."
              value={rejectionReason}
              onChangeText={setRejectionReason}
              multiline
              textAlignVertical="top"
              maxLength={500}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setRejectModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalRejectButton}
                onPress={handleReject}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalRejectText}>Confirm Reject</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {actionLoading && (
        <View style={styles.actionOverlay}>
          <ActivityIndicator size="large" color="#6257e8" />
        </View>
      )}
    </View>
  );
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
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
  },
  loadingText: {
    color: '#85899b',
    marginTop: 12,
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
    color: '#85899b',
    fontSize: 12,
    marginTop: 5,
  },
  refreshButton: {
    backgroundColor: '#fff',
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  refreshText: {
    fontSize: 25,
    color: '#6257e8',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 13,
    elevation: 1,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '900',
  },
  statLabel: {
    color: '#85899b',
    fontSize: 11,
    marginTop: 5,
  },
  searchInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e8e8f0',
    borderRadius: 11,
    padding: 13,
    marginTop: 10,
    fontSize: 13,
  },
  filterTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#34384d',
    marginTop: 19,
    marginBottom: 9,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 3,
  },
  filterChip: {
    borderWidth: 1,
    borderColor: '#e3e3ed',
    backgroundColor: '#fff',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 20,
  },
  activeFilterChip: {
    backgroundColor: '#6257e8',
    borderColor: '#6257e8',
  },
  filterText: {
    color: '#666b7e',
    fontSize: 11,
    fontWeight: '600',
  },
  activeFilterText: {
    color: '#fff',
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 23,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#25283b',
  },
  resultCount: {
    fontSize: 12,
    color: '#85899b',
  },
  emptyCard: {
    backgroundColor: '#fff',
    padding: 25,
    borderRadius: 14,
    alignItems: 'center',
  },
  emptyTitle: {
    fontWeight: '800',
    color: '#34384d',
    fontSize: 15,
  },
  emptyText: {
    color: '#9295a6',
    marginTop: 7,
    fontSize: 12,
  },
  expenseCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 15,
    marginBottom: 12,
    elevation: 1,
  },
  expenseTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  employeeInfo: {
    flex: 1,
    marginRight: 8,
  },
  employeeName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#25283b',
  },
  employeeCode: {
    fontSize: 11,
    color: '#9295a6',
    marginTop: 4,
  },
  amount: {
    color: '#25283b',
    fontSize: 16,
    fontWeight: '900',
  },
  expenseMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 13,
  },
  category: {
    fontSize: 11,
    color: '#6257e8',
    fontWeight: '700',
  },
  date: {
    color: '#9295a6',
    fontSize: 11,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 11,
    gap: 10,
  },
  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  receiptLabel: {
    fontSize: 11,
    color: '#6257e8',
    fontWeight: '600',
  },
  description: {
    color: '#666b7e',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 11,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  detailsButton: {
    borderWidth: 1,
    borderColor: '#6257e8',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 8,
  },
  detailsButtonText: {
    color: '#6257e8',
    fontWeight: '700',
    fontSize: 11,
  },
  approveButton: {
    backgroundColor: '#059669',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 8,
  },
  approveButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 11,
  },
  rejectButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dc2626',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 8,
  },
  rejectButtonText: {
    color: '#dc2626',
    fontWeight: '700',
    fontSize: 11,
  },
  reimburseButton: {
    backgroundColor: '#0d9488',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 8,
  },
  reimburseButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 11,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 22,
  },
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: {
    color: '#25283b',
    fontSize: 19,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: '#85899b',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 7,
  },
  reasonInput: {
    borderWidth: 1,
    borderColor: '#e3e3ed',
    borderRadius: 10,
    minHeight: 105,
    padding: 12,
    marginTop: 17,
    fontSize: 13,
    color: '#34384d',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  modalCancelButton: {
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 8,
    backgroundColor: '#f0f0f5',
  },
  modalCancelText: {
    color: '#555a6e',
    fontWeight: '700',
    fontSize: 12,
  },
  modalRejectButton: {
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 8,
    backgroundColor: '#dc2626',
    minWidth: 115,
    alignItems: 'center',
  },
  modalRejectText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
  actionOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255,255,255,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
