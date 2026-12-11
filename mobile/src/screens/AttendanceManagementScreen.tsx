import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import {
  checkIn,
  checkOut,
  endBreak,
  getMyAttendanceHistory,
  getMyBreaks,
  getMyTodayAttendance,
  requestAttendanceCorrection,
  startBreak,
  type AttendanceBreak,
  type AttendancePunchPayload,
  type AttendanceRecord,
} from '../services/attendanceService';
import { getMyProfile } from '../services/employeeService';
import {
  EmptyState,
  ErrorState,
  FilterChips,
  FormField,
  LoadingState,
  ScreenHeader,
  StatusBadge,
  StitchButton,
  StitchCard,
} from '../components/StitchUI';
import { stitchColors, stitchRadius, stitchSpacing } from '../theme/stitchTheme';
import { formatDate, formatTime, getReadableErrorMessage } from '../utils/formatters';

const STATUS_FILTERS = [
  { label: 'All', value: 'ALL' },
  { label: 'Present', value: 'PRESENT' },
  { label: 'Late', value: 'LATE' },
  { label: 'Half Day', value: 'HALF_DAY' },
  { label: 'Absent', value: 'ABSENT' },
];

export default function AttendanceManagementScreen() {
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [breaks, setBreaks] = useState<AttendanceBreak[]>([]);
  const [hasEmployeeProfile, setHasEmployeeProfile] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Detail & Correction modals
  const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null);
  const [correctionModalVisible, setCorrectionModalVisible] = useState(false);
  const [corrDate, setCorrDate] = useState('');
  const [corrCheckIn, setCorrCheckIn] = useState('');
  const [corrCheckOut, setCorrCheckOut] = useState('');
  const [corrReason, setCorrReason] = useState('');
  const [submittingCorr, setSubmittingCorr] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      let linked = false;
      try {
        const profile = await getMyProfile();
        linked = Boolean(profile?.id);
      } catch {
        linked = false;
      }
      setHasEmployeeProfile(linked);
      if (linked) {
        const [todayRes, historyRes, breaksRes] = await Promise.all([
          getMyTodayAttendance().catch(() => null),
          getMyAttendanceHistory(0, 20),
          getMyBreaks().catch(() => []),
        ]);
        setTodayRecord(todayRes);
        setRecords(historyRes.content);
        setPage(0);
        setHasMore(!historyRes.last);
        setBreaks(breaksRes);
      } else {
        setTodayRecord(null);
        setRecords([]);
        setBreaks([]);
        setHasMore(false);
      }
    } catch (e: unknown) {
      setError(getReadableErrorMessage(e, 'Failed to load attendance'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await getMyAttendanceHistory(nextPage, 20);
      setRecords((prev) => [...prev, ...res.content]);
      setPage(nextPage);
      setHasMore(!res.last);
    } catch (e: unknown) {
      setError(getReadableErrorMessage(e, 'Failed to load more records'));
    } finally {
      setLoadingMore(false);
    }
  };

  const captureGpsPayload = async (): Promise<AttendancePunchPayload> => {
    const servicesEnabled = await Location.hasServicesEnabledAsync();
    if (!servicesEnabled) {
      throw new Error('Location services (GPS) are disabled. Please enable GPS to punch attendance.');
    }

    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      throw new Error(
        'Location permission denied. Please allow location access in device settings to punch attendance.',
      );
    }

    let position: Location.LocationObject;
    try {
      position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
    } catch {
      throw new Error(
        'Unable to retrieve current GPS location. Please ensure good signal coverage and try again.',
      );
    }

    const { latitude, longitude, accuracy } = position.coords;
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new Error('Invalid GPS coordinates detected from device.');
    }
    if (accuracy != null && accuracy > 100) {
      throw new Error(
        `GPS accuracy is insufficient (${Math.round(accuracy)}m). Maximum allowed is 100m. Please move to an open area.`,
      );
    }

    return {
      latitude,
      longitude,
      accuracyMeters: accuracy ?? undefined,
      isMockLocation: position.mocked ?? undefined,
    };
  };

  const handleCheckIn = async () => {
    if (acting) return;
    setActing(true);
    setError(null);
    setMessage(null);
    try {
      const payload = await captureGpsPayload();
      await checkIn(payload);
      setMessage('Checked in successfully');
      await load(true);
    } catch (e: unknown) {
      setError(getReadableErrorMessage(e, 'Check-in failed'));
    } finally {
      setActing(false);
    }
  };

  const handleCheckOut = async () => {
    if (acting) return;
    setActing(true);
    setError(null);
    setMessage(null);
    try {
      const payload = await captureGpsPayload();
      await checkOut(payload);
      setMessage('Checked out successfully');
      await load(true);
    } catch (e: unknown) {
      setError(getReadableErrorMessage(e, 'Check-out failed'));
    } finally {
      setActing(false);
    }
  };

  const activeBreak = useMemo(
    () => breaks.find((b) => !b.endTime),
    [breaks],
  );

  const handleToggleBreak = async () => {
    if (acting) return;
    setActing(true);
    setError(null);
    setMessage(null);
    try {
      if (activeBreak) {
        await endBreak();
        setMessage('Break ended');
      } else {
        await startBreak('GENERAL');
        setMessage('Break started');
      }
      const updatedBreaks = await getMyBreaks().catch(() => []);
      setBreaks(updatedBreaks);
    } catch (e: unknown) {
      setError(getReadableErrorMessage(e, 'Break action failed'));
    } finally {
      setActing(false);
    }
  };

  const openCorrectionForRecord = (rec?: AttendanceRecord | null) => {
    const recDate = rec?.attendanceDate || rec?.date || new Date().toISOString().slice(0, 10);
    setCorrDate(recDate);
    setCorrCheckIn(rec?.checkInTime ? rec.checkInTime.slice(11, 16) : '09:00');
    setCorrCheckOut(rec?.checkOutTime ? rec.checkOutTime.slice(11, 16) : '18:00');
    setCorrReason('');
    setSelectedRecord(null);
    setCorrectionModalVisible(true);
  };

  const submitCorrection = async () => {
    if (submittingCorr) return;
    if (!corrDate.trim() || !corrReason.trim()) {
      Alert.alert('Validation', 'Please enter both date and correction reason.');
      return;
    }
    setSubmittingCorr(true);
    setError(null);
    try {
      await requestAttendanceCorrection({
        attendanceDate: corrDate.trim(),
        requestedCheckInTime: corrCheckIn.trim() ? `${corrDate.trim()}T${corrCheckIn.trim()}:00` : undefined,
        requestedCheckOutTime: corrCheckOut.trim() ? `${corrDate.trim()}T${corrCheckOut.trim()}:00` : undefined,
        reason: corrReason.trim(),
      });
      setCorrectionModalVisible(false);
      setMessage('Attendance correction request submitted.');
    } catch (e: unknown) {
      Alert.alert('Submission Failed', getReadableErrorMessage(e, 'Could not submit correction.'));
    } finally {
      setSubmittingCorr(false);
    }
  };

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      const recStatus = (rec.status || '').toUpperCase();
      if (statusFilter !== 'ALL' && recStatus !== statusFilter) return false;
      const d = (rec.attendanceDate || rec.date || '').slice(0, 10);
      if (fromDate.trim() && d && d < fromDate.trim()) return false;
      if (toDate.trim() && d && d > toDate.trim()) return false;
      return true;
    });
  }, [records, statusFilter, fromDate, toDate]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
    >
      <ScreenHeader
        title="Attendance"
        subtitle="GPS check-in/out, breaks, and attendance history"
        rightAction={
          hasEmployeeProfile ? (
            <StitchButton
              title="Request Correction"
              variant="secondary"
              onPress={() => openCorrectionForRecord(null)}
            />
          ) : undefined
        }
      />

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}
      {message ? (
        <StitchCard style={styles.successBanner}>
          <Text style={styles.successText}>{message}</Text>
        </StitchCard>
      ) : null}

      {loading ? (
        <LoadingState message="Loading attendance..." />
      ) : hasEmployeeProfile === false ? (
        <EmptyState
          title="No Employee Profile Linked"
          message="Your user account is not linked to an employee profile in this company. Contact your HR administrator."
        />
      ) : (
        <>
          <StitchCard>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Today&apos;s Status</Text>
              <StatusBadge status={todayRecord?.status || 'NOT_CHECKED_IN'} />
            </View>
            <View style={styles.metricsRow}>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>Check In</Text>
                <Text style={styles.metricValue}>{formatTime(todayRecord?.checkInTime)}</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>Check Out</Text>
                <Text style={styles.metricValue}>{formatTime(todayRecord?.checkOutTime)}</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>Hours</Text>
                <Text style={styles.metricValue}>
                  {todayRecord?.workHours ?? todayRecord?.workedHours ?? '—'}
                </Text>
              </View>
            </View>

            <View style={styles.actionsRow}>
              <StitchButton
                title="Check In"
                onPress={handleCheckIn}
                loading={acting}
                style={styles.flexBtn}
              />
              <StitchButton
                title="Check Out"
                variant="danger"
                onPress={handleCheckOut}
                loading={acting}
                style={styles.flexBtn}
              />
            </View>

            <View style={styles.breakRow}>
              <StitchButton
                title={activeBreak ? 'End Active Break' : 'Start Break'}
                variant="secondary"
                onPress={handleToggleBreak}
                disabled={acting}
              />
              {breaks.length > 0 ? (
                <Text style={styles.breakSummary}>
                  Breaks today: {breaks.length} {activeBreak ? '(Break active)' : ''}
                </Text>
              ) : null}
            </View>
          </StitchCard>

          <Text style={styles.sectionTitle}>Attendance History</Text>
          <FilterChips
            options={STATUS_FILTERS}
            selected={statusFilter}
            onSelect={setStatusFilter}
          />
          <View style={styles.dateFilterRow}>
            <View style={styles.dateInputWrap}>
              <FormField
                label="From (YYYY-MM-DD)"
                inputProps={{
                  value: fromDate,
                  onChangeText: setFromDate,
                  placeholder: '2026-01-01',
                }}
              />
            </View>
            <View style={styles.dateInputWrap}>
              <FormField
                label="To (YYYY-MM-DD)"
                inputProps={{
                  value: toDate,
                  onChangeText: setToDate,
                  placeholder: '2026-12-31',
                }}
              />
            </View>
          </View>

          {filteredRecords.length === 0 ? (
            <EmptyState
              title="No Attendance Records"
              message="No attendance records match the current filters."
            />
          ) : (
            filteredRecords.map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() => setSelectedRecord(item)}
                activeOpacity={0.8}
                accessibilityRole="button"
              >
                <StitchCard>
                  <View style={styles.rowBetween}>
                    <Text style={styles.recordDate}>
                      {formatDate(item.attendanceDate || item.date)}
                    </Text>
                    <StatusBadge status={item.status} />
                  </View>
                  <Text style={styles.recordMeta}>
                    In: {formatTime(item.checkInTime)} • Out: {formatTime(item.checkOutTime)}
                  </Text>
                  <Text style={styles.recordMeta}>
                    Work Hours: {item.workHours ?? item.workedHours ?? '—'}
                    {item.overtimeHours ? ` • OT: ${item.overtimeHours}h` : ''}
                  </Text>
                </StitchCard>
              </TouchableOpacity>
            ))
          )}

          {hasMore ? (
            <StitchButton
              title={loadingMore ? 'Loading...' : 'Load More'}
              variant="secondary"
              onPress={loadMore}
              loading={loadingMore}
            />
          ) : null}
        </>
      )}

      {/* Daily Attendance Detail Modal */}
      <Modal
        visible={Boolean(selectedRecord)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedRecord(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Attendance Details</Text>
            {selectedRecord ? (
              <>
                <Text style={styles.detailLine}>
                  Date: {formatDate(selectedRecord.attendanceDate || selectedRecord.date)}
                </Text>
                <Text style={styles.detailLine}>Status: {selectedRecord.status || '—'}</Text>
                <Text style={styles.detailLine}>
                  Check In: {formatTime(selectedRecord.checkInTime)}
                </Text>
                <Text style={styles.detailLine}>
                  Check Out: {formatTime(selectedRecord.checkOutTime)}
                </Text>
                <Text style={styles.detailLine}>
                  Work Hours: {selectedRecord.workHours ?? selectedRecord.workedHours ?? '—'}
                </Text>
                {selectedRecord.lateMinutes ? (
                  <Text style={styles.detailLine}>
                    Late Minutes: {selectedRecord.lateMinutes}m
                  </Text>
                ) : null}
                {selectedRecord.notes ? (
                  <Text style={styles.detailLine}>Notes: {selectedRecord.notes}</Text>
                ) : null}
                <View style={styles.modalActions}>
                  <StitchButton
                    title="Request Correction"
                    onPress={() => openCorrectionForRecord(selectedRecord)}
                    style={styles.flexBtn}
                  />
                  <StitchButton
                    title="Close"
                    variant="secondary"
                    onPress={() => setSelectedRecord(null)}
                    style={styles.flexBtn}
                  />
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Correction Request Modal */}
      <Modal
        visible={correctionModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCorrectionModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Request Attendance Correction</Text>
            <FormField
              label="Attendance Date (YYYY-MM-DD)"
              required
              inputProps={{
                value: corrDate,
                onChangeText: setCorrDate,
                placeholder: '2026-12-09',
              }}
            />
            <FormField
              label="Requested Check-In (HH:MM)"
              inputProps={{
                value: corrCheckIn,
                onChangeText: setCorrCheckIn,
                placeholder: '09:00',
              }}
            />
            <FormField
              label="Requested Check-Out (HH:MM)"
              inputProps={{
                value: corrCheckOut,
                onChangeText: setCorrCheckOut,
                placeholder: '18:00',
              }}
            />
            <FormField
              label="Reason"
              required
              inputProps={{
                value: corrReason,
                onChangeText: setCorrReason,
                placeholder: 'Explain why correction is needed',
                multiline: true,
              }}
            />
            <View style={styles.modalActions}>
              <StitchButton
                title="Submit"
                onPress={submitCorrection}
                loading={submittingCorr}
                style={styles.flexBtn}
              />
              <StitchButton
                title="Cancel"
                variant="secondary"
                onPress={() => setCorrectionModalVisible(false)}
                disabled={submittingCorr}
                style={styles.flexBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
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
    marginBottom: stitchSpacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: stitchColors.onSurface,
    marginBottom: stitchSpacing.sm,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: stitchSpacing.sm,
  },
  metricBox: { flex: 1 },
  metricLabel: { fontSize: 11, color: stitchColors.onSurfaceVariant },
  metricValue: { fontSize: 15, fontWeight: '700', color: stitchColors.onSurface, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: stitchSpacing.sm, marginTop: stitchSpacing.sm },
  flexBtn: { flex: 1 },
  breakRow: { marginTop: stitchSpacing.md, gap: stitchSpacing.xs },
  breakSummary: { fontSize: 12, color: stitchColors.onSurfaceVariant, textAlign: 'center' },
  dateFilterRow: { flexDirection: 'row', gap: stitchSpacing.sm },
  dateInputWrap: { flex: 1 },
  recordDate: { fontSize: 15, fontWeight: '700', color: stitchColors.onSurface },
  recordMeta: { fontSize: 13, color: stitchColors.onSurfaceVariant, marginTop: 3 },
  successBanner: {
    backgroundColor: stitchColors.successContainer,
    borderColor: stitchColors.successContainer,
  },
  successText: { color: stitchColors.onSuccessContainer, fontWeight: '600', fontSize: 13 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: stitchSpacing.lg,
  },
  modalCard: {
    backgroundColor: stitchColors.surface,
    borderRadius: stitchRadius.xl,
    padding: stitchSpacing.lg,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: stitchColors.onSurface,
    marginBottom: stitchSpacing.md,
  },
  detailLine: {
    fontSize: 14,
    color: stitchColors.onSurface,
    marginBottom: stitchSpacing.xs,
  },
  modalActions: {
    flexDirection: 'row',
    gap: stitchSpacing.sm,
    marginTop: stitchSpacing.md,
  },
});
