import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { getEmployeeDocuments, EmployeeDocumentItem } from '../services/documentService';

interface Props {
  employeeId: string;
}

export default function DocumentsScreen({ employeeId }: Props) {
  const [docs, setDocs] = useState<EmployeeDocumentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!employeeId) {
      setLoading(false);
      return;
    }
    getEmployeeDocuments(employeeId)
      .then(setDocs)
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
      data={docs}
      keyExtractor={(item) => item.id}
      ListEmptyComponent={<Text style={styles.empty}>No documents uploaded.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.meta}>
            {item.documentType} • {item.verified ? 'Verified' : 'Pending Verification'}
          </Text>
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
  title: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: 12, color: '#475569', marginTop: 4 },
});
