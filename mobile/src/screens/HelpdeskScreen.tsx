import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { getEmployeeTickets, HelpdeskTicketItem } from '../services/helpdeskService';

interface Props {
  employeeId: string;
}

export default function HelpdeskScreen({ employeeId }: Props) {
  const [tickets, setTickets] = useState<HelpdeskTicketItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!employeeId) {
      setLoading(false);
      return;
    }
    getEmployeeTickets(employeeId)
      .then(setTickets)
      .finally(() => setLoading(false));
  }, [employeeId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      data={tickets}
      keyExtractor={(item) => item.id}
      ListEmptyComponent={<Text style={styles.empty}>No support tickets found.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.status}>{item.status} • {item.priority}</Text>
          <Text style={styles.title}>{item.subject}</Text>
          <Text style={styles.desc}>{item.description}</Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { textAlign: 'center', marginTop: 32, color: '#64748b' },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 10, elevation: 1 },
  status: { fontSize: 11, fontWeight: '700', color: '#2563eb', marginBottom: 4 },
  title: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  desc: { fontSize: 13, color: '#475569', marginTop: 4 },
});
