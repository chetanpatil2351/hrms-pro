import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  listNotifications,
  markNotificationRead,
  type NotificationItem,
} from '../services/notificationService';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  ScreenHeader,
  StitchBadge,
  StitchButton,
  StitchCard,
} from '../components/StitchUI';
import { stitchColors, stitchSpacing } from '../theme/stitchTheme';
import { formatDateTime, getReadableErrorMessage } from '../utils/formatters';

export default function NotificationsScreen() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      setItems(await listNotifications());
    } catch (e: unknown) {
      setError(getReadableErrorMessage(e, 'Failed to load notifications'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const unreadCount = useMemo(() => items.filter((n) => !n.read).length, [items]);

  const handleMarkRead = async (id: string) => {
    if (actingId) return;
    setActingId(id);
    setError(null);
    try {
      await markNotificationRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (e: unknown) {
      setError(getReadableErrorMessage(e, 'Failed to mark notification as read'));
    } finally {
      setActingId(null);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
    >
      <ScreenHeader
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
        rightAction={
          unreadCount > 0 ? (
            <StitchBadge label={`${unreadCount} Unread`} variant="indigo" />
          ) : undefined
        }
      />

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      {loading ? (
        <LoadingState message="Loading notifications..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No Notifications"
          message="You have no notifications at the moment."
        />
      ) : (
        items.map((n) => (
          <StitchCard
            key={n.id}
            style={!n.read ? styles.unreadCard : undefined}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{n.title}</Text>
              <StitchBadge
                label={n.read ? 'Read' : 'Unread'}
                variant={n.read ? 'neutral' : 'indigo'}
              />
            </View>
            <Text style={styles.messageText}>{n.message}</Text>
            {n.createdAt ? (
              <Text style={styles.timeText}>{formatDateTime(n.createdAt)}</Text>
            ) : null}
            {!n.read ? (
              <View style={styles.actionWrap}>
                <StitchButton
                  title="Mark as Read"
                  variant="secondary"
                  loading={actingId === n.id}
                  disabled={Boolean(actingId)}
                  onPress={() => void handleMarkRead(n.id)}
                />
              </View>
            ) : null}
          </StitchCard>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: stitchColors.bg },
  content: { padding: stitchSpacing.lg, paddingBottom: 32 },
  unreadCard: {
    borderColor: stitchColors.primary,
    backgroundColor: stitchColors.primaryContainer,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
    gap: stitchSpacing.sm,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: stitchColors.onSurface, flex: 1 },
  messageText: { fontSize: 13, color: stitchColors.onSurfaceVariant, marginTop: 2 },
  timeText: { fontSize: 11, color: stitchColors.outline, marginTop: 6 },
  actionWrap: { marginTop: stitchSpacing.sm },
});
