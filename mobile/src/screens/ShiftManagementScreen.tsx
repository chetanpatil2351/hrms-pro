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
import {
  approveShiftChangeRequest,
  getEmployeeRoster,
  getEmployeeShiftAssignments,
  getMyShiftChangeRequests,
  getPendingShiftChangeRequests,
  listShifts,
  rejectShiftChangeRequest,
  submitShiftChangeRequest,
  type ShiftAssignment,
  type ShiftChangeRequest,
  type ShiftItem,
  type ShiftRosterEntry,
} from '../services/shiftService';
import { getMyProfile } from '../services/employeeService';
import {
  EmptyState,
  ErrorState,
  FilterChips,
  FormField,
  LoadingState,
  ScreenHeader,
  SearchBar,
  StatusBadge,
  StitchButton,
  StitchCard,
} from '../components/StitchUI';
import { stitchColors, stitchRadius, stitchSpacing } from '../theme/stitchTheme';
import { formatDate, getReadableErrorMessage } from '../utils/formatters';

interface ShiftManagementScreenProps {
  isManagerOrAdmin?: boolean;
}

export default function ShiftManagementScreen({
  isManagerOrAdmin = false,
}: ShiftManagementScreenProps) {
  const [tab, setTab] = useState<'schedule' | 'shifts' | 'requests' | 'approvals'>('schedule');
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [assignments, setAssignments] = useState<ShiftAssignment[]>([]);
  const [roster, setRoster] = useState<ShiftRosterEntry[]>([]);
  const [myRequests, setMyRequests] = useState<ShiftChangeRequest[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<ShiftChangeRequest[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Change request modal
  const [requestModalVisible, setRequestModalVisible] = useState(false);
  const [selectedShiftId, setSelectedShiftId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [shiftList, reqList, profile] = await Promise.all([
          listShifts().catch(() => []),
          getMyShiftChangeRequests().catch(() => []),
          getMyProfile().catch(() => null),
        ]);
        setShifts(shiftList);
        setMyRequests(reqList);

        if (profile?.id) {
          const [assignRes, rosterRes] = await Promise.all([
            getEmployeeShiftAssignments(profile.id).catch(() => []),
            getEmployeeRoster(profile.id).catch(() => []),
          ]);
          setAssignments(assignRes);
          setRoster(rosterRes);
        }

        if (isManagerOrAdmin) {
          const pending = await getPendingShiftChangeRequests().catch(() => []);
          setPendingApprovals(pending);
        }
      } catch (e: unknown) {
        setError(getReadableErrorMessage(e, 'Failed to load shift data'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isManagerOrAdmin],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const tabOptions = useMemo(() => {
    const opts = [
      { label: 'My Schedule', value: 'schedule' },
      { label: 'Shifts', value: 'shifts' },
      { label: 'Change Requests', value: 'requests' },
    ];
    if (isManagerOrAdmin) {
      opts.push({ label: `Approvals (${pendingApprovals.length})`, value: 'approvals' });
    }
    return opts;
  }, [isManagerOrAdmin, pendingApprovals.length]);

  const filteredShifts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return shifts;
    return shifts.filter((s) => s.name?.toLowerCase().includes(q));
  }, [shifts, search]);

  const handleSubmitRequest = async () => {
    if (submitting) return;
    if (!selectedShiftId || !effectiveDate.trim() || !reason.trim()) {
      Alert.alert('Validation', 'Please select a shift, effective date, and reason.');
      return;
    }
    setSubmitting(true);
    try {
      await submitShiftChangeRequest({
        requestedShiftId: selectedShiftId,
        effectiveDate: effectiveDate.trim(),
        reason: reason.trim(),
      });
      setRequestModalVisible(false);
      setReason('');
      setEffectiveDate('');
      await load(true);
      Alert.alert('Success', 'Shift change request submitted.');
    } catch (e: unknown) {
      Alert.alert('Error', getReadableErrorMessage(e, 'Failed to submit shift change request'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = (id: string) => {
    if (actingId) return;
    Alert.alert('Approve Shift Change', 'Are you sure you want to approve this request?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve',
        onPress: async () => {
          setActingId(id);
          try {
            await approveShiftChangeRequest(id);
            await load(true);
          } catch (e: unknown) {
            Alert.alert('Error', getReadableErrorMessage(e, 'Approval failed'));
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  const handleReject = (id: string) => {
    if (actingId) return;
    Alert.alert('Reject Shift Change', 'Are you sure you want to reject this request?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject',
        style: 'destructive',
        onPress: async () => {
          setActingId(id);
          try {
            await rejectShiftChangeRequest(id);
            await load(true);
          } catch (e: unknown) {
            Alert.alert('Error', getReadableErrorMessage(e, 'Rejection failed'));
          } finally {
            setActingId(null);
          }
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
    >
      <ScreenHeader
        title="Shift Management"
        subtitle="Schedules, shift roster, and change requests"
        rightAction={
          <StitchButton
            title="Request Change"
            variant="secondary"
            onPress={() => {
              if (!selectedShiftId && shifts[0]?.id) {
                setSelectedShiftId(shifts[0].id);
              }
              setRequestModalVisible(true);
            }}
          />
        }
      />

      <FilterChips
        options={tabOptions}
        selected={tab}
        onSelect={(v) => setTab(v as typeof tab)}
      />

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      {loading ? (
        <LoadingState message="Loading shifts..." />
      ) : tab === 'schedule' ? (
        <>
          <Text style={styles.sectionTitle}>Current Assignments</Text>
          {assignments.length === 0 ? (
            <EmptyState title="No Shift Assignments" message="No active shift assignments found." />
          ) : (
            assignments.map((a) => (
              <StitchCard key={a.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{a.shiftName || 'Assigned Shift'}</Text>
                  <StatusBadge status={a.status || 'ACTIVE'} />
                </View>
                <Text style={styles.metaText}>
                  From {formatDate(a.startDate)} {a.endDate ? `to ${formatDate(a.endDate)}` : ''}
                </Text>
              </StitchCard>
            ))
          )}

          <Text style={styles.sectionTitle}>Upcoming Roster</Text>
          {roster.length === 0 ? (
            <EmptyState title="No Roster Entries" message="No roster schedule published yet." />
          ) : (
            roster.map((r) => (
              <StitchCard key={r.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{formatDate(r.rosterDate || r.date)}</Text>
                  <StatusBadge status={r.status || 'SCHEDULED'} />
                </View>
                <Text style={styles.metaText}>
                  {r.shiftName || 'Shift'} {r.startTime ? `(${r.startTime} - ${r.endTime})` : ''}
                </Text>
              </StitchCard>
            ))
          )}
        </>
      ) : tab === 'shifts' ? (
        <>
          <SearchBar value={search} onChangeText={setSearch} placeholder="Search shifts..." />
          {filteredShifts.length === 0 ? (
            <EmptyState title="No Shifts Found" message="No shifts match your search." />
          ) : (
            filteredShifts.map((s) => (
              <StitchCard key={s.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{s.name}</Text>
                  <StatusBadge status={s.active === false ? 'INACTIVE' : 'ACTIVE'} />
                </View>
                <Text style={styles.metaText}>
                  Timing: {s.startTime} - {s.endTime}
                </Text>
                <Text style={styles.metaText}>Grace Period: {s.graceMinutes ?? 0} mins</Text>
              </StitchCard>
            ))
          )}
        </>
      ) : tab === 'requests' ? (
        myRequests.length === 0 ? (
          <EmptyState
            title="No Shift Change Requests"
            message="You have not submitted any shift change requests."
            actionLabel="Request Change"
            onAction={() => setRequestModalVisible(true)}
          />
        ) : (
          myRequests.map((req) => (
            <StitchCard key={req.id}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{req.requestedShiftName || 'Shift Change'}</Text>
                <StatusBadge status={req.status || 'PENDING'} />
              </View>
              <Text style={styles.metaText}>Effective: {formatDate(req.effectiveDate)}</Text>
              {req.reason ? <Text style={styles.metaText}>Reason: {req.reason}</Text> : null}
            </StitchCard>
          ))
        )
      ) : pendingApprovals.length === 0 ? (
        <EmptyState
          title="No Pending Approvals"
          message="There are no pending shift change requests."
        />
      ) : (
        pendingApprovals.map((req) => (
          <StitchCard key={req.id}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{req.employeeName || 'Employee'}</Text>
              <StatusBadge status={req.status || 'PENDING'} />
            </View>
            <Text style={styles.metaText}>
              Requested: {req.requestedShiftName || req.requestedShiftId}
            </Text>
            <Text style={styles.metaText}>Effective: {formatDate(req.effectiveDate)}</Text>
            {req.reason ? <Text style={styles.metaText}>Reason: {req.reason}</Text> : null}
            <View style={styles.actionsRow}>
              <StitchButton
                title="Approve"
                onPress={() => handleApprove(req.id)}
                loading={actingId === req.id}
                disabled={Boolean(actingId)}
                style={styles.flexBtn}
              />
              <StitchButton
                title="Reject"
                variant="danger"
                onPress={() => handleReject(req.id)}
                loading={actingId === req.id}
                disabled={Boolean(actingId)}
                style={styles.flexBtn}
              />
            </View>
          </StitchCard>
        ))
      )}

      <Modal
        visible={requestModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setRequestModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Request Shift Change</Text>
            <Text style={styles.fieldLabel}>Select Target Shift *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.shiftPicker}>
              {shifts.map((s) => {
                const active = s.id === selectedShiftId;
                return (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => setSelectedShiftId(s.id)}
                    style={[styles.shiftChip, active && styles.shiftChipActive]}
                  >
                    <Text style={[styles.shiftChipText, active && styles.shiftChipTextActive]}>
                      {s.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <FormField
              label="Effective Date (YYYY-MM-DD)"
              required
              inputProps={{
                value: effectiveDate,
                onChangeText: setEffectiveDate,
                placeholder: '2026-12-15',
              }}
            />
            <FormField
              label="Reason"
              required
              inputProps={{
                value: reason,
                onChangeText: setReason,
                placeholder: 'Reason for shift change',
                multiline: true,
              }}
            />
            <View style={styles.actionsRow}>
              <StitchButton
                title="Submit"
                onPress={handleSubmitRequest}
                loading={submitting}
                style={styles.flexBtn}
              />
              <StitchButton
                title="Cancel"
                variant="secondary"
                onPress={() => setRequestModalVisible(false)}
                disabled={submitting}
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
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: stitchColors.onSurface,
    marginBottom: stitchSpacing.sm,
    marginTop: stitchSpacing.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: stitchColors.onSurface },
  metaText: { fontSize: 13, color: stitchColors.onSurfaceVariant, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: stitchSpacing.sm, marginTop: stitchSpacing.md },
  flexBtn: { flex: 1 },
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
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: stitchColors.onSurface,
    marginBottom: 6,
  },
  shiftPicker: { marginBottom: stitchSpacing.md, flexGrow: 0 },
  shiftChip: {
    paddingHorizontal: stitchSpacing.md,
    paddingVertical: 8,
    borderRadius: stitchRadius.md,
    borderWidth: 1,
    borderColor: stitchColors.outlineVariant,
    marginRight: stitchSpacing.sm,
  },
  shiftChipActive: {
    backgroundColor: stitchColors.primary,
    borderColor: stitchColors.primary,
  },
  shiftChipText: { fontSize: 13, fontWeight: '600', color: stitchColors.onSurfaceVariant },
  shiftChipTextActive: { color: stitchColors.onPrimary },
});
