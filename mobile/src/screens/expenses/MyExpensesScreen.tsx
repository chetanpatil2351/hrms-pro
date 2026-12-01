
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
  cancelExpense,
  getMyExpenses,
  getExpenseSummary,
  type ExpenseDto,
  type ExpenseStatus,
  type ExpenseSummaryDto,
} from '../../services/expenseService';

interface Props {
  onSubmitExpense?: () => void;
  onOpenExpense?: (expense: ExpenseDto) => void;
}

const FILTERS: Array<'ALL' | ExpenseStatus> = [
  'ALL',
  'SUBMITTED',
  'PENDING',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'REIMBURSED',
];

const formatMoney = (amount?: number) =>
  `₹${Number(amount || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;

const statusColor = (status: ExpenseStatus) => {
  switch (status) {
    case 'APPROVED':
    case 'REIMBURSED':
      return { bg: '#dcfce7', text: '#15803d' };
    case 'REJECTED':
      return { bg: '#fee2e2', text: '#b91c1c' };
    case 'CANCELLED':
      return { bg: '#e2e8f0', text: '#475569' };
    default:
      return { bg: '#fef3c7', text: '#92400e' };
  }
};

export default function MyExpensesScreen({
  onSubmitExpense,
  onOpenExpense,
}: Props) {
  const [expenses, setExpenses] = useState<ExpenseDto[]>([]);
  const [summary, setSummary] = useState<ExpenseSummaryDto | null>(null);
  const [filter, setFilter] = useState<'ALL' | ExpenseStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadExpenses = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [expenseResponse, summaryResponse] = await Promise.all([
        getMyExpenses({ page: 0, size: 50 }),
        getExpenseSummary().catch(() => null),
      ]);

      setExpenses(expenseResponse.content || []);
      setSummary(summaryResponse);
    } catch (error) {
      Alert.alert(
        'Expenses',
        error instanceof Error ? error.message : 'Unable to load expenses'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  const filteredExpenses =
    filter === 'ALL'
      ? expenses
      : expenses.filter(item => item.status === filter);

  const pendingCount = expenses.filter(item =>
    ['SUBMITTED', 'PENDING', 'UNDER_REVIEW'].includes(item.status)
  ).length;

  const totalAmount = expenses.reduce(
    (total, item) => total + Number(item.amount || 0),
    0
  );

  const handleCancel = (expense: ExpenseDto) => {
    Alert.alert(
      'Cancel Expense',
      'Are you sure you want to cancel this expense claim?',
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: 'Cancel Expense',
          style: 'destructive',
          onPress: async () => {
            try {
              await cancelExpense(expense.id);
              await loadExpenses(true);
              Alert.alert('Success', 'Expense cancelled successfully.');
            } catch (error) {
              Alert.alert(
                'Error',
                error instanceof Error ? error.message : 'Cancellation failed'
              );
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadExpenses(true)}
          />
        }
      >
        <View style={styles.headingRow}>
          <View>
            <Text style={styles.heading}>My Expenses</Text>
            <Text style={styles.subtitle}>Track your expense claims</Text>
          </View>
          <TouchableOpacity
            style={styles.addButton}
            onPress={onSubmitExpense}
          >
            <Text style={styles.addButtonText}>+ Submit</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Total Claimed</Text>
            <Text style={styles.summaryValue}>
              {formatMoney(totalAmount)}
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Pending Claims</Text>
            <Text style={styles.summaryValue}>{pendingCount}</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Approved</Text>
            <Text style={styles.summaryValue}>
              {summary?.totalApproved ?? 0}
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Reimbursed</Text>
            <Text style={styles.summaryValue}>
              {summary?.totalReimbursed ?? 0}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Expense History</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
        >
          {FILTERS.map(item => (
            <TouchableOpacity
              key={item}
              style={[
                styles.filterButton,
                filter === item && styles.activeFilter,
              ]}
              onPress={() => setFilter(item)}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === item && styles.activeFilterText,
                ]}
              >
                {item === 'ALL' ? 'All' : item.replace('_', ' ')}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#6257e8"
            style={{ marginTop: 30 }}
          />
        ) : filteredExpenses.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No expenses found</Text>
            <Text style={styles.emptySubtitle}>
              Your expense claims will appear here.
            </Text>
          </View>
        ) : (
          filteredExpenses.map(expense => {
            const colors = statusColor(expense.status);

            return (
              <TouchableOpacity
                key={expense.id}
                style={styles.expenseCard}
                onPress={() => onOpenExpense?.(expense)}
                activeOpacity={0.8}
              >
                <View style={styles.cardTop}>
                  <View style={styles.categoryIcon}>
                    <Text style={styles.categoryIconText}>₹</Text>
                  </View>

                  <View style={styles.expenseInfo}>
                    <Text style={styles.category}>
                      {expense.category.replace('_', ' ')}
                    </Text>
                    <Text style={styles.date}>
                      {expense.expenseDate}
                    </Text>
                  </View>

                  <Text style={styles.amount}>
                    {formatMoney(expense.amount)}
                  </Text>
                </View>

                {expense.description ? (
                  <Text style={styles.description} numberOfLines={2}>
                    {expense.description}
                  </Text>
                ) : null}

                <View style={styles.cardBottom}>
                  <View style={[styles.statusBadge, { backgroundColor: colors.bg }]}>
                    <Text style={[styles.statusText, { color: colors.text }]}>
                      {expense.status.replace('_', ' ')}
                    </Text>
                  </View>

                  {expense.hasReceipt && (
                    <Text style={styles.receiptText}>📎 Receipt attached</Text>
                  )}

                  {['SUBMITTED', 'PENDING', 'UNDER_REVIEW'].includes(
                    expense.status
                  ) && (
                    <TouchableOpacity
                      onPress={() => handleCancel(expense)}
                      style={styles.cancelButton}
                    >
                      <Text style={styles.cancelText}>Cancel</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f7fb' },
  content: { padding: 14, paddingBottom: 30 },
  headingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  heading: { fontSize: 22, fontWeight: '800', color: '#171d2d' },
  subtitle: { fontSize: 12, color: '#64748b', marginTop: 3 },
  addButton: {
    backgroundColor: '#6257e8',
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 9,
  },
  addButtonText: { color: '#fff', fontWeight: '700' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  summaryCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  summaryLabel: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  summaryValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#171d2d',
    marginTop: 7,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#171d2d',
    marginTop: 24,
    marginBottom: 12,
  },
  filterScroll: { marginBottom: 14, flexGrow: 0 },
  filterButton: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#e2e8f0',
    marginRight: 8,
  },
  activeFilter: { backgroundColor: '#6257e8' },
  filterText: { color: '#475569', fontSize: 11, fontWeight: '700' },
  activeFilterText: { color: '#fff' },
  expenseCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  categoryIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#eef2ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryIconText: { color: '#6257e8', fontSize: 20, fontWeight: '800' },
  expenseInfo: { flex: 1 },
  category: { fontSize: 14, fontWeight: '800', color: '#171d2d' },
  date: { fontSize: 11, color: '#64748b', marginTop: 4 },
  amount: { fontSize: 16, fontWeight: '800', color: '#171d2d' },
  description: { color: '#64748b', fontSize: 12, marginTop: 12 },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 9,
    marginTop: 13,
  },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12 },
  statusText: { fontSize: 10, fontWeight: '800' },
  receiptText: { fontSize: 10, color: '#64748b' },
  cancelButton: { marginLeft: 'auto', padding: 5 },
  cancelText: { color: '#dc2626', fontWeight: '700', fontSize: 11 },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 28,
    alignItems: 'center',
    marginTop: 10,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#171d2d' },
  emptySubtitle: { fontSize: 12, color: '#64748b', marginTop: 6 },
});
