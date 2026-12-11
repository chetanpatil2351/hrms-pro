import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getCurrentTenant, listTenants, type TenantInfo } from '../services/tenantService';

export default function TenantManagementScreen() {
  const [current, setCurrent] = useState<TenantInfo | null>(null);
  const [tenants, setTenants] = useState<TenantInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cur, list] = await Promise.allSettled([getCurrentTenant(), listTenants()]);
      if (cur.status === 'fulfilled') setCurrent(cur.value);
      if (list.status === 'fulfilled') setTenants(list.value);
      if (cur.status === 'rejected' && list.status === 'rejected') {
        throw new Error('Failed to load tenant details');
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to load tenants');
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
        <Text style={styles.title}>Tenant Management</Text>
        <TouchableOpacity onPress={load} style={styles.refreshBtn}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {loading && <ActivityIndicator size="large" color="#2563eb" />}
      {error && <Text style={styles.error}>{error}</Text>}

      {current && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Current Tenant</Text>
          <Text style={styles.itemText}>Name: {current.name}</Text>
          <Text style={styles.itemText}>Domain: {current.domain || '-'}</Text>
          <Text style={styles.itemText}>Status: {current.status || 'ACTIVE'}</Text>
          <Text style={styles.itemText}>Plan: {current.planName || '-'}</Text>
        </View>
      )}

      {tenants.map((t) => (
        <View key={t.id} style={styles.card}>
          <Text style={styles.cardTitle}>{t.name}</Text>
          <Text style={styles.itemText}>Domain: {t.domain || '-'}</Text>
          <Text style={styles.itemText}>Status: {t.status || '-'}</Text>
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
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 8, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  cardTitle: { fontSize: 16, fontWeight: '600', marginBottom: 6, color: '#0f172a' },
  itemText: { fontSize: 14, color: '#475569', marginBottom: 2 },
  error: { color: '#dc2626', marginBottom: 12 },
});
