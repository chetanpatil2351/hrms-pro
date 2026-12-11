import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { listPayrollAdjustments, type PayrollAdjustmentItem } from '../services/payrollAdjustmentService';

export default function PayrollAdjustmentsScreen() {
  const [items, setItems] = useState<PayrollAdjustmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listPayrollAdjustments());
    } catch (e: any) {
      setError(e?.message || 'Failed to load payroll adjustments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Payroll Adjustments</Text>
        <TouchableOpacity onPress={load} style={styles.refreshBtn}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>
      {loading && <ActivityIndicator size="large" color="#2563eb" />}
      {error && <Text style={styles.error}>{error}</Text>}
      {items.map((item) => (
        <View key={item.id} style={styles.card}>
          <Text style={styles.cardTitle}>{item.adjustmentType}</Text>
          <Text style={styles.itemText}>Amount: {item.amount}</Text>
          <Text style={styles.itemText}>Reason: {item.reason || '-'}</Text>
          <Text style={styles.itemText}>Status: {item.status || '-'}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  refreshBtn: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#2563eb', borderRadius: 6 },
  refreshText: { color: '#fff', fontWeight: '600' },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 8, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  itemText: { fontSize: 13, color: '#475569', marginTop: 2 },
  error: { color: '#dc2626', marginBottom: 12 },
});
