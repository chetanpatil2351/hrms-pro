import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { listSubscriptionInvoices, type SubscriptionInvoiceItem } from '../services/subscriptionService';

export default function SubscriptionInvoicesScreen() {
  const [invoices, setInvoices] = useState<SubscriptionInvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setInvoices(await listSubscriptionInvoices());
    } catch (e: any) {
      setError(e?.message || 'Failed to load invoices');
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
        <Text style={styles.title}>Subscription Invoices</Text>
        <TouchableOpacity onPress={load} style={styles.refreshBtn}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>
      {loading && <ActivityIndicator size="large" color="#2563eb" />}
      {error && <Text style={styles.error}>{error}</Text>}
      {invoices.map((inv) => (
        <View key={inv.id} style={styles.card}>
          <Text style={styles.cardTitle}>{inv.invoiceNumber || inv.id}</Text>
          <Text style={styles.itemText}>
            Amount: {inv.amount} {inv.currency || 'USD'}
          </Text>
          <Text style={styles.itemText}>Status: {inv.status}</Text>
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
