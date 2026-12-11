import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getHolidays, type HolidayItem } from '../services/holidayService';
import {
  EmptyState,
  ErrorState,
  FilterChips,
  LoadingState,
  ScreenHeader,
  StitchBadge,
  StitchCard,
} from '../components/StitchUI';
import { stitchColors, stitchSpacing } from '../theme/stitchTheme';
import { formatDate, getReadableErrorMessage } from '../utils/formatters';

export default function HolidaysScreen() {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<string>(String(currentYear));
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const yearOptions = useMemo(
    () => [
      { label: String(currentYear - 1), value: String(currentYear - 1) },
      { label: String(currentYear), value: String(currentYear) },
      { label: String(currentYear + 1), value: String(currentYear + 1) },
    ],
    [currentYear],
  );

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const list = await getHolidays(Number(selectedYear));
        setHolidays(Array.isArray(list) ? list : []);
      } catch (e: unknown) {
        setError(getReadableErrorMessage(e, 'Failed to load holidays'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedYear],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const filteredHolidays = useMemo(() => {
    return holidays.filter((h) => !h.holidayDate || h.holidayDate.startsWith(selectedYear));
  }, [holidays, selectedYear]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
    >
      <ScreenHeader title="Holidays" subtitle="Company holiday calendar" />

      <FilterChips
        options={yearOptions}
        selected={selectedYear}
        onSelect={setSelectedYear}
      />

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      {loading ? (
        <LoadingState message="Loading holidays..." />
      ) : !error && filteredHolidays.length === 0 ? (
        <EmptyState
          title="No Holidays Found"
          message={`No holidays configured for ${selectedYear}.`}
        />
      ) : (
        filteredHolidays.map((h) => (
          <StitchCard key={h.id}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{h.name}</Text>
              <StitchBadge
                label={h.isOptional ? 'Optional' : 'Public'}
                variant={h.isOptional ? 'indigo' : 'success'}
              />
            </View>
            <Text style={styles.dateText}>{formatDate(h.holidayDate)}</Text>
            {h.description ? <Text style={styles.descText}>{h.description}</Text> : null}
          </StitchCard>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: stitchColors.bg },
  content: { padding: stitchSpacing.lg, paddingBottom: 32 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: stitchColors.onSurface, flex: 1 },
  dateText: { fontSize: 13, fontWeight: '600', color: stitchColors.primary, marginTop: 2 },
  descText: { fontSize: 13, color: stitchColors.onSurfaceVariant, marginTop: 4 },
});
