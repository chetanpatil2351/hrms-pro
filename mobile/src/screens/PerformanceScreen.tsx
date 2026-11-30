import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { canMobilePerformance } from '../services/authService';
import {
  createFeedback,
  createGoal,
  createKpi,
  createPerformanceReview,
  createReviewCycle,
  getFeedback,
  getGoals,
  getKpis,
  getPerformanceReviews,
  getReviewCycles,
  updateGoal,
  updateKpi,
  updatePerformanceReview,
  type FeedbackDto,
  type GoalDto,
  type KpiDto,
  type PerformanceReviewDto,
  type ReviewCycleDto,
} from '../services/performanceService';

type TabKey = 'dashboard' | 'goals' | 'kpis' | 'cycles' | 'reviews' | 'feedback';

interface PerformanceScreenProps {
  token: string;
  roles: string[];
}

export default function PerformanceScreen({ token, roles }: PerformanceScreenProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Data
  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [kpis, setKpis] = useState<KpiDto[]>([]);
  const [cycles, setCycles] = useState<ReviewCycleDto[]>([]);
  const [reviews, setReviews] = useState<PerformanceReviewDto[]>([]);
  const [feedback, setFeedback] = useState<FeedbackDto[]>([]);

  // Modal state
  const [modalType, setModalType] = useState<
    'createGoal' | 'editGoal' | 'createKpi' | 'updateKpi' | 'createCycle' | 'submitReview' | 'updateReview' | 'giveFeedback' | null
  >(null);

  // Form fields
  const [formTitle, setFormTitle] = useState('');
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formTarget, setFormTarget] = useState('');
  const [formActual, setFormActual] = useState('');
  const [formStart, setFormStart] = useState('');
  const [formEnd, setFormEnd] = useState('');
  const [formAssessment, setFormAssessment] = useState('');
  const [formManagerEval, setFormManagerEval] = useState('');
  const [formRating, setFormRating] = useState('GOOD');
  const [formStatus, setFormStatus] = useState('SUBMITTED');
  const [formComment, setFormComment] = useState('');
  const [formCycleId, setFormCycleId] = useState('');
  const [formEmployeeId, setFormEmployeeId] = useState('');
  const [selectedGoal, setSelectedGoal] = useState<GoalDto | null>(null);
  const [selectedKpi, setSelectedKpi] = useState<KpiDto | null>(null);
  const [selectedReview, setSelectedReview] = useState<PerformanceReviewDto | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Permissions
  const canGoalCreate = canMobilePerformance(token, roles, 'goal', 'create');
  const canGoalUpdate = canMobilePerformance(token, roles, 'goal', 'update');
  const canKpiCreate = canMobilePerformance(token, roles, 'kpi', 'create');
  const canKpiUpdate = canMobilePerformance(token, roles, 'kpi', 'update');
  const canCycleCreate = canMobilePerformance(token, roles, 'reviewcycle', 'create');
  const canReviewCreate = canMobilePerformance(token, roles, 'review', 'create');
  const canReviewUpdate = canMobilePerformance(token, roles, 'review', 'update');
  const canFeedbackCreate = canMobilePerformance(token, roles, 'feedback', 'create');

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [gPage, kPage, cPage, rPage, fPage] = await Promise.all([
        getGoals(0, 50),
        getKpis(0, 50),
        getReviewCycles(0, 50),
        getPerformanceReviews(0, 50),
        getFeedback(0, 50),
      ]);
      setGoals(gPage.content ?? []);
      setKpis(kPage.content ?? []);
      setCycles(cPage.content ?? []);
      setReviews(rPage.content ?? []);
      setFeedback(fPage.content ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load performance data');
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void loadAll().finally(() => setLoading(false));
  }, [loadAll]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  }, [loadAll]);

  function resetForm() {
    setFormTitle(''); setFormName(''); setFormDesc(''); setFormTarget('');
    setFormActual(''); setFormStart(''); setFormEnd(''); setFormAssessment('');
    setFormManagerEval(''); setFormRating('GOOD'); setFormStatus('SUBMITTED');
    setFormComment(''); setFormCycleId(''); setFormEmployeeId('');
    setSelectedGoal(null); setSelectedKpi(null); setSelectedReview(null);
  }

  function openModal(type: typeof modalType, data?: GoalDto | KpiDto | PerformanceReviewDto) {
    resetForm();
    if (type === 'editGoal' && data) {
      const g = data as GoalDto;
      setSelectedGoal(g);
      setFormTitle(g.title);
      setFormDesc(g.description ?? '');
      setFormTarget(g.targetValue?.toString() ?? '');
      setFormActual(g.currentValue?.toString() ?? '');
    } else if (type === 'updateKpi' && data) {
      const k = data as KpiDto;
      setSelectedKpi(k);
      setFormName(k.name);
      setFormTarget(k.targetValue?.toString() ?? '');
      setFormActual(k.actualValue?.toString() ?? '');
    } else if (type === 'updateReview' && data) {
      const r = data as PerformanceReviewDto;
      setSelectedReview(r);
      setFormManagerEval(r.managerEvaluation ?? '');
      setFormRating(r.rating ?? 'GOOD');
    }
    setModalType(type);
  }

  async function handleSubmit() {
    setActionLoading(true);
    try {
      switch (modalType) {
        case 'createGoal':
          if (!formTitle.trim()) throw new Error('Title is required');
          await createGoal({ employeeId: '', title: formTitle.trim(), description: formDesc.trim(), targetValue: formTarget ? parseFloat(formTarget) : undefined });
          Alert.alert('Success', 'Goal created');
          break;
        case 'editGoal':
          if (!selectedGoal) break;
          await updateGoal(selectedGoal.id, { title: formTitle.trim(), description: formDesc, targetValue: formTarget ? parseFloat(formTarget) : undefined, currentValue: formActual ? parseFloat(formActual) : undefined });
          Alert.alert('Success', 'Goal updated');
          break;
        case 'createKpi':
          if (!formName.trim()) throw new Error('Name is required');
          await createKpi({ employeeId: '', name: formName.trim(), targetValue: formTarget ? parseFloat(formTarget) : undefined });
          Alert.alert('Success', 'KPI created');
          break;
        case 'updateKpi':
          if (!selectedKpi) break;
          await updateKpi(selectedKpi.id, { actualValue: formActual ? parseFloat(formActual) : undefined, status: formStatus });
          Alert.alert('Success', 'KPI updated');
          break;
        case 'createCycle':
          if (!formName.trim() || !formStart || !formEnd) throw new Error('All fields required');
          await createReviewCycle({ name: formName.trim(), startDate: new Date(formStart).toISOString(), endDate: new Date(formEnd).toISOString() });
          Alert.alert('Success', 'Review cycle created');
          break;
        case 'submitReview':
          if (!formCycleId || !formAssessment.trim()) throw new Error('Cycle and assessment required');
          await createPerformanceReview({ reviewCycleId: formCycleId, employeeId: '', managerId: '', selfAssessment: formAssessment.trim() });
          Alert.alert('Success', 'Self assessment submitted');
          break;
        case 'updateReview':
          if (!selectedReview) break;
          await updatePerformanceReview(selectedReview.id, { managerEvaluation: formManagerEval.trim(), rating: formRating, status: formStatus });
          Alert.alert('Success', 'Review updated');
          break;
        case 'giveFeedback':
          if (!formEmployeeId.trim() || !formComment.trim()) throw new Error('Employee ID and comment required');
          await createFeedback({ employeeId: formEmployeeId.trim(), reviewerId: '', comment: formComment.trim(), rating: formRating });
          Alert.alert('Success', 'Feedback submitted');
          break;
      }
      setModalType(null);
      await loadAll();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Operation failed');
    } finally {
      setActionLoading(false);
    }
  }

  // ─── Dashboard summary ─────────────────────────────────────────────────────
  function renderDashboard() {
    const activeGoals = goals.filter(g => g.status === 'ACTIVE').length;
    const activeKpis = kpis.filter(k => k.status === 'ACTIVE').length;
    const pendingReviews = reviews.filter(r => r.status === 'SUBMITTED').length;
    const activeCycles = cycles.filter(c => c.status === 'ACTIVE').length;

    return (
      <View>
        <Text style={styles.sectionTitle}>Performance Overview</Text>
        <View style={styles.statsGrid}>
          <StatTile label="Active Goals" value={activeGoals} color="#2563EB" />
          <StatTile label="Active KPIs" value={activeKpis} color="#10B981" />
          <StatTile label="Pending Reviews" value={pendingReviews} color="#F59E0B" />
          <StatTile label="Open Cycles" value={activeCycles} color="#6366F1" />
        </View>

        <Text style={[styles.sectionTitle, { marginTop: 20 }]}>Recent Goals</Text>
        {goals.slice(0, 3).map(g => (
          <View key={g.id} style={styles.card}>
            <Text style={styles.cardTitle}>{g.title}</Text>
            <Text style={styles.cardSub}>{g.status} · {g.targetValue ? `Target: ${g.targetValue}` : 'No target set'}</Text>
          </View>
        ))}
        {goals.length === 0 && <Text style={styles.empty}>No goals yet.</Text>}

        <Text style={[styles.sectionTitle, { marginTop: 16 }]}>Recent Feedback</Text>
        {feedback.slice(0, 2).map(f => (
          <View key={f.id} style={styles.card}>
            <Text style={styles.cardTitle}>{f.rating} · {f.comment?.slice(0, 60)}…</Text>
          </View>
        ))}
        {feedback.length === 0 && <Text style={styles.empty}>No feedback yet.</Text>}
      </View>
    );
  }

  // ─── Goals tab ─────────────────────────────────────────────────────────────
  function renderGoals() {
    return (
      <View>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>My Goals</Text>
          {canGoalCreate && (
            <TouchableOpacity onPress={() => openModal('createGoal')} style={styles.btnSmall}>
              <Text style={styles.btnSmallText}>+ Add Goal</Text>
            </TouchableOpacity>
          )}
        </View>
        {goals.length === 0 ? <Text style={styles.empty}>No goals found.</Text> : goals.map(g => {
          const pct = g.targetValue ? Math.min(100, Math.round(((g.currentValue ?? 0) / g.targetValue) * 100)) : 0;
          return (
            <View key={g.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{g.title}</Text>
                <Text style={[styles.badge, { backgroundColor: statusColor(g.status).bg, color: statusColor(g.status).text }]}>{g.status}</Text>
              </View>
              {g.description ? <Text style={styles.cardSub}>{g.description}</Text> : null}
              {g.targetValue ? (
                <View style={{ marginTop: 8 }}>
                  <View style={styles.progressBg}>
                    <View style={[styles.progressFill, { width: `${pct}%` as any, backgroundColor: pct >= 100 ? '#10B981' : '#2563EB' }]} />
                  </View>
                  <Text style={styles.cardSub}>{g.currentValue ?? 0} / {g.targetValue} ({pct}%)</Text>
                </View>
              ) : null}
              {canGoalUpdate && (
                <TouchableOpacity onPress={() => openModal('editGoal', g)} style={[styles.btnSmall, { marginTop: 8 }]}>
                  <Text style={styles.btnSmallText}>Edit</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </View>
    );
  }

  // ─── KPIs tab ──────────────────────────────────────────────────────────────
  function renderKpis() {
    return (
      <View>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>KPIs</Text>
          {canKpiCreate && (
            <TouchableOpacity onPress={() => openModal('createKpi')} style={styles.btnSmall}>
              <Text style={styles.btnSmallText}>+ Add KPI</Text>
            </TouchableOpacity>
          )}
        </View>
        {kpis.length === 0 ? <Text style={styles.empty}>No KPIs found.</Text> : kpis.map(k => {
          const pct = k.targetValue ? Math.min(100, Math.round(((k.actualValue ?? 0) / k.targetValue) * 100)) : 0;
          return (
            <View key={k.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{k.name}</Text>
                <Text style={[styles.badge, { backgroundColor: statusColor(k.status).bg, color: statusColor(k.status).text }]}>{k.status}</Text>
              </View>
              <View style={{ marginTop: 8 }}>
                <View style={styles.progressBg}>
                  <View style={[styles.progressFill, { width: `${pct}%` as any, backgroundColor: pct >= 100 ? '#10B981' : '#2563EB' }]} />
                </View>
                <Text style={styles.cardSub}>{k.actualValue ?? 0} / {k.targetValue ?? '—'} ({pct}%)</Text>
              </View>
              {canKpiUpdate && (
                <TouchableOpacity onPress={() => openModal('updateKpi', k)} style={[styles.btnSmall, { marginTop: 8 }]}>
                  <Text style={styles.btnSmallText}>Update Actual</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </View>
    );
  }

  // ─── Review cycles tab ─────────────────────────────────────────────────────
  function renderCycles() {
    return (
      <View>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Review Cycles</Text>
          {canCycleCreate && (
            <TouchableOpacity onPress={() => openModal('createCycle')} style={styles.btnSmall}>
              <Text style={styles.btnSmallText}>+ New Cycle</Text>
            </TouchableOpacity>
          )}
        </View>
        {cycles.length === 0 ? <Text style={styles.empty}>No review cycles.</Text> : cycles.map(c => (
          <View key={c.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{c.name}</Text>
              <Text style={[styles.badge, { backgroundColor: statusColor(c.status).bg, color: statusColor(c.status).text }]}>{c.status}</Text>
            </View>
            <Text style={styles.cardSub}>{formatDate(c.startDate)} → {formatDate(c.endDate)}</Text>
          </View>
        ))}
      </View>
    );
  }

  // ─── Reviews tab ───────────────────────────────────────────────────────────
  function renderReviews() {
    return (
      <View>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Performance Reviews</Text>
          {canReviewCreate && (
            <TouchableOpacity onPress={() => openModal('submitReview')} style={styles.btnSmall}>
              <Text style={styles.btnSmallText}>+ Self Assessment</Text>
            </TouchableOpacity>
          )}
        </View>
        {reviews.length === 0 ? <Text style={styles.empty}>No reviews.</Text> : reviews.map(r => (
          <View key={r.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={[styles.badge, { backgroundColor: statusColor(r.status).bg, color: statusColor(r.status).text }]}>{r.status}</Text>
              {r.rating && <Text style={[styles.badge, { backgroundColor: statusColor(r.rating).bg, color: statusColor(r.rating).text }]}>{r.rating}</Text>}
            </View>
            <Text style={[styles.cardSub, { marginTop: 6 }]}>{r.selfAssessment?.slice(0, 100)}…</Text>
            {canReviewUpdate && r.status === 'SUBMITTED' && (
              <TouchableOpacity onPress={() => openModal('updateReview', r)} style={[styles.btnSmall, { marginTop: 8 }]}>
                <Text style={styles.btnSmallText}>Evaluate</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </View>
    );
  }

  // ─── Feedback tab ──────────────────────────────────────────────────────────
  function renderFeedback() {
    return (
      <View>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Feedback</Text>
          {canFeedbackCreate && (
            <TouchableOpacity onPress={() => openModal('giveFeedback')} style={styles.btnSmall}>
              <Text style={styles.btnSmallText}>+ Give Feedback</Text>
            </TouchableOpacity>
          )}
        </View>
        {feedback.length === 0 ? <Text style={styles.empty}>No feedback.</Text> : feedback.map(f => (
          <View key={f.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{f.rating}</Text>
              <Text style={styles.cardSub}>{formatDate(f.createdAt)}</Text>
            </View>
            <Text style={[styles.cardSub, { marginTop: 4 }]}>{f.comment}</Text>
          </View>
        ))}
      </View>
    );
  }

  // ─── Modal content ─────────────────────────────────────────────────────────
  function renderModalContent() {
    switch (modalType) {
      case 'createGoal':
      case 'editGoal':
        return (
          <>
            <Text style={styles.modalTitle}>{modalType === 'createGoal' ? 'New Goal' : 'Edit Goal'}</Text>
            <Text style={styles.fieldLabel}>Title *</Text>
            <TextInput value={formTitle} onChangeText={setFormTitle} style={styles.input} placeholder="Goal title..." />
            <Text style={styles.fieldLabel}>Description</Text>
            <TextInput value={formDesc} onChangeText={setFormDesc} style={[styles.input, { height: 80 }]} multiline placeholder="Optional description..." />
            <Text style={styles.fieldLabel}>Target Value</Text>
            <TextInput value={formTarget} onChangeText={setFormTarget} style={styles.input} keyboardType="numeric" placeholder="0" />
            {modalType === 'editGoal' && (
              <>
                <Text style={styles.fieldLabel}>Current Value</Text>
                <TextInput value={formActual} onChangeText={setFormActual} style={styles.input} keyboardType="numeric" placeholder="0" />
              </>
            )}
          </>
        );
      case 'createKpi':
        return (
          <>
            <Text style={styles.modalTitle}>New KPI</Text>
            <Text style={styles.fieldLabel}>Name *</Text>
            <TextInput value={formName} onChangeText={setFormName} style={styles.input} placeholder="KPI name..." />
            <Text style={styles.fieldLabel}>Target Value</Text>
            <TextInput value={formTarget} onChangeText={setFormTarget} style={styles.input} keyboardType="numeric" placeholder="0" />
          </>
        );
      case 'updateKpi':
        return (
          <>
            <Text style={styles.modalTitle}>Update KPI</Text>
            <Text style={styles.fieldLabel}>Actual Value</Text>
            <TextInput value={formActual} onChangeText={setFormActual} style={styles.input} keyboardType="numeric" placeholder="0" />
          </>
        );
      case 'createCycle':
        return (
          <>
            <Text style={styles.modalTitle}>New Review Cycle</Text>
            <Text style={styles.fieldLabel}>Name *</Text>
            <TextInput value={formName} onChangeText={setFormName} style={styles.input} placeholder="e.g. H1 2026" />
            <Text style={styles.fieldLabel}>Start Date (YYYY-MM-DD) *</Text>
            <TextInput value={formStart} onChangeText={setFormStart} style={styles.input} placeholder="2026-01-01" />
            <Text style={styles.fieldLabel}>End Date (YYYY-MM-DD) *</Text>
            <TextInput value={formEnd} onChangeText={setFormEnd} style={styles.input} placeholder="2026-06-30" />
          </>
        );
      case 'submitReview':
        return (
          <>
            <Text style={styles.modalTitle}>Self Assessment</Text>
            <Text style={styles.fieldLabel}>Review Cycle ID *</Text>
            <TextInput value={formCycleId} onChangeText={setFormCycleId} style={styles.input} placeholder="Paste cycle UUID..." />
            <Text style={styles.fieldLabel}>Self Assessment *</Text>
            <TextInput value={formAssessment} onChangeText={setFormAssessment} style={[styles.input, { height: 120 }]} multiline placeholder="Describe your achievements and areas of improvement..." />
          </>
        );
      case 'updateReview':
        return (
          <>
            <Text style={styles.modalTitle}>Manager Evaluation</Text>
            <Text style={styles.fieldLabel}>Evaluation Notes</Text>
            <TextInput value={formManagerEval} onChangeText={setFormManagerEval} style={[styles.input, { height: 100 }]} multiline placeholder="Provide evaluation..." />
            <Text style={styles.fieldLabel}>Rating</Text>
            {(['POOR', 'FAIR', 'GOOD', 'EXCELLENT'] as const).map(r => (
              <TouchableOpacity key={r} onPress={() => setFormRating(r)} style={[styles.optionBtn, formRating === r && styles.optionBtnActive]}>
                <Text style={[styles.optionBtnText, formRating === r && styles.optionBtnTextActive]}>{r}</Text>
              </TouchableOpacity>
            ))}
            <Text style={[styles.fieldLabel, { marginTop: 10 }]}>Decision</Text>
            {(['APPROVED', 'REJECTED'] as const).map(s => (
              <TouchableOpacity key={s} onPress={() => setFormStatus(s)} style={[styles.optionBtn, formStatus === s && styles.optionBtnActive]}>
                <Text style={[styles.optionBtnText, formStatus === s && styles.optionBtnTextActive]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </>
        );
      case 'giveFeedback':
        return (
          <>
            <Text style={styles.modalTitle}>Give Feedback</Text>
            <Text style={styles.fieldLabel}>Employee ID *</Text>
            <TextInput value={formEmployeeId} onChangeText={setFormEmployeeId} style={styles.input} placeholder="Paste employee UUID..." />
            <Text style={styles.fieldLabel}>Rating</Text>
            {(['POOR', 'FAIR', 'GOOD', 'EXCELLENT'] as const).map(r => (
              <TouchableOpacity key={r} onPress={() => setFormRating(r)} style={[styles.optionBtn, formRating === r && styles.optionBtnActive]}>
                <Text style={[styles.optionBtnText, formRating === r && styles.optionBtnTextActive]}>{r}</Text>
              </TouchableOpacity>
            ))}
            <Text style={[styles.fieldLabel, { marginTop: 10 }]}>Comment *</Text>
            <TextInput value={formComment} onChangeText={setFormComment} style={[styles.input, { height: 100 }]} multiline placeholder="Share feedback..." />
          </>
        );
      default:
        return null;
    }
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading performance data...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Tab bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabBar} contentContainerStyle={{ paddingHorizontal: 8 }}>
        {(['dashboard', 'goals', 'kpis', 'cycles', 'reviews', 'feedback'] as TabKey[]).map(tab => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab)}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Content */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={{ padding: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2563EB']} />}
      >
        {activeTab === 'dashboard'  && renderDashboard()}
        {activeTab === 'goals'      && renderGoals()}
        {activeTab === 'kpis'       && renderKpis()}
        {activeTab === 'cycles'     && renderCycles()}
        {activeTab === 'reviews'    && renderReviews()}
        {activeTab === 'feedback'   && renderFeedback()}
      </ScrollView>

      {/* Modal */}
      <Modal visible={modalType !== null} transparent animationType="slide" onRequestClose={() => setModalType(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <ScrollView keyboardShouldPersistTaps="handled">
              {renderModalContent()}
              <View style={styles.modalActions}>
                <TouchableOpacity onPress={handleSubmit} disabled={actionLoading} style={styles.btnPrimary}>
                  {actionLoading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnPrimaryText}>Submit</Text>}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setModalType(null)} style={styles.btnSecondary}>
                  <Text style={styles.btnSecondaryText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function StatTile({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={[styles.statTile, { borderLeftColor: color }]}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function statusColor(status: string): { bg: string; text: string } {
  const map: Record<string, { bg: string; text: string }> = {
    DRAFT:     { bg: '#F3F4F6', text: '#6B7280' },
    ACTIVE:    { bg: '#ECFDF5', text: '#065F46' },
    COMPLETED: { bg: '#EFF6FF', text: '#1D4ED8' },
    ARCHIVED:  { bg: '#F5F3FF', text: '#5B21B6' },
    CLOSED:    { bg: '#F3F4F6', text: '#374151' },
    SUBMITTED: { bg: '#FFFBEB', text: '#B45309' },
    APPROVED:  { bg: '#ECFDF5', text: '#065F46' },
    REJECTED:  { bg: '#FEF2F2', text: '#DC2626' },
    POOR:      { bg: '#FEF2F2', text: '#DC2626' },
    FAIR:      { bg: '#FFFBEB', text: '#B45309' },
    GOOD:      { bg: '#ECFDF5', text: '#065F46' },
    EXCELLENT: { bg: '#EFF6FF', text: '#1D4ED8' },
  };
  return map[status] ?? { bg: '#F3F4F6', text: '#6B7280' };
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#F8FAFC' },
  centered:           { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' },
  loadingText:        { marginTop: 12, fontSize: 14, color: '#6B7280' },
  tabBar:             { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E5E7EB', maxHeight: 48 },
  tab:                { paddingHorizontal: 14, paddingVertical: 12 },
  tabActive:          { borderBottomWidth: 2, borderBottomColor: '#2563EB' },
  tabText:            { fontSize: 13, color: '#6B7280', fontWeight: '500' },
  tabTextActive:      { color: '#2563EB', fontWeight: '700' },
  content:            { flex: 1 },
  errorBanner:        { backgroundColor: '#FEF2F2', padding: 10, margin: 12, borderRadius: 6, borderLeftWidth: 3, borderLeftColor: '#EF4444' },
  errorText:          { color: '#DC2626', fontSize: 13 },
  sectionTitle:       { fontSize: 16, fontWeight: '700', color: '#1E3A5F', marginBottom: 10 },
  statsGrid:          { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statTile:           { flex: 1, minWidth: '45%', backgroundColor: '#fff', padding: 14, borderRadius: 8, borderLeftWidth: 3, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  statValue:          { fontSize: 24, fontWeight: '800' },
  statLabel:          { fontSize: 11, color: '#6B7280', marginTop: 2 },
  card:               { backgroundColor: '#fff', borderRadius: 8, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#E5E7EB' },
  cardTitle:          { fontSize: 14, fontWeight: '600', color: '#1E3A5F' },
  cardSub:            { fontSize: 12, color: '#6B7280', marginTop: 2 },
  badge:              { fontSize: 10, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20 },
  progressBg:         { height: 6, backgroundColor: '#E5E7EB', borderRadius: 3, overflow: 'hidden' },
  progressFill:       { height: 6, borderRadius: 3 },
  rowBetween:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  btnSmall:           { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 },
  btnSmallText:       { color: '#2563EB', fontSize: 12, fontWeight: '600' },
  empty:              { textAlign: 'center', color: '#9CA3AF', fontSize: 13, padding: 20 },
  modalOverlay:       { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContainer:     { backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 20, maxHeight: '90%' },
  modalTitle:         { fontSize: 17, fontWeight: '700', color: '#1E3A5F', marginBottom: 16 },
  fieldLabel:         { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 4 },
  input:              { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 10, fontSize: 13, marginBottom: 12, backgroundColor: '#F9FAFB' },
  modalActions:       { flexDirection: 'row', gap: 10, marginTop: 10, paddingBottom: 20 },
  btnPrimary:         { flex: 1, backgroundColor: '#2563EB', borderRadius: 8, padding: 14, alignItems: 'center' },
  btnPrimaryText:     { color: '#fff', fontWeight: '700', fontSize: 14 },
  btnSecondary:       { flex: 1, backgroundColor: '#E5E7EB', borderRadius: 8, padding: 14, alignItems: 'center' },
  btnSecondaryText:   { color: '#374151', fontWeight: '700', fontSize: 14 },
  optionBtn:          { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 6, padding: 8, marginBottom: 6 },
  optionBtnActive:    { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  optionBtnText:      { fontSize: 13, color: '#6B7280', textAlign: 'center' },
  optionBtnTextActive:{ color: '#2563EB', fontWeight: '700' },
});
