import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { getAnnouncements, AnnouncementItem } from '../services/announcementService';

export default function AnnouncementsScreen() {
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAnnouncements()
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);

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
      data={items}
      keyExtractor={(item) => item.id}
      ListEmptyComponent={<Text style={styles.empty}>No active announcements.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.priority}>{item.priority}</Text>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.content}>{item.content}</Text>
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
  priority: { fontSize: 11, fontWeight: '700', color: '#2563eb', marginBottom: 4 },
  title: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  content: { fontSize: 13, color: '#475569', marginTop: 6 },
});
