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
import { canMobileRecruitment } from '../services/authService';
import {
  acceptOffer,
  cancelInterview,
  completeInterview,
  createCandidate,
  createOffer,
  createPosting,
  createRequisition,
  getApplications,
  getCandidates,
  getInterviewFeedback,
  getInterviews,
  getOffers,
  getPostings,
  getRecruitmentSummary,
  getRequisitions,
  rejectOffer,
  scheduleInterview,
  submitApplication,
  submitInterviewFeedback,
  updateApplicationStatus,
  updatePostingStatus,
  updateRequisitionStatus,
  withdrawOffer,
  type ApplicationDto,
  type ApplicationStatus,
  type CandidateDto,
  type InterviewDto,
  type InterviewFeedbackDto,
  type JobPostingDto,
  type JobRequisitionDto,
  type OfferDto,
  type RecruitmentSummaryDto,
} from '../services/recruitmentService';

type TabKey =
  | 'dashboard'
  | 'requisitions'
  | 'postings'
  | 'candidates'
  | 'applications'
  | 'interviews'
  | 'offers';

interface RecruitmentScreenProps {
  token: string;
  roles: string[];
}

export default function RecruitmentScreen({ token, roles }: RecruitmentScreenProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [summary, setSummary] = useState<RecruitmentSummaryDto | null>(null);
  const [requisitions, setRequisitions] = useState<JobRequisitionDto[]>([]);
  const [postings, setPostings] = useState<JobPostingDto[]>([]);
  const [candidates, setCandidates] = useState<CandidateDto[]>([]);
  const [applications, setApplications] = useState<ApplicationDto[]>([]);
  const [interviews, setInterviews] = useState<InterviewDto[]>([]);
  const [offers, setOffers] = useState<OfferDto[]>([]);

  // Creation modals
  const [modalType, setModalType] = useState<
    null | 'requisition' | 'posting' | 'candidate' | 'application' | 'interview' | 'offer'
  >(null);
  const [submitting, setSubmitting] = useState(false);

  // Requisition form
  const [reqTitle, setReqTitle] = useState('');
  const [reqDesc, setReqDesc] = useState('');

  // Posting form
  const [postReqId, setPostReqId] = useState('');
  const [postLocation, setPostLocation] = useState('');
  const [postDate, setPostDate] = useState(new Date().toISOString().slice(0, 10));

  // Candidate form
  const [candFirst, setCandFirst] = useState('');
  const [candLast, setCandLast] = useState('');
  const [candEmail, setCandEmail] = useState('');
  const [candPhone, setCandPhone] = useState('');
  const [candResumeUrl, setCandResumeUrl] = useState('');

  // Application form
  const [appCandId, setAppCandId] = useState('');
  const [appPostId, setAppPostId] = useState('');

  // Interview form
  const [intAppId, setIntAppId] = useState('');
  const [intDateTime, setIntDateTime] = useState('');

  // Offer form
  const [offerAppId, setOfferAppId] = useState('');
  const [offerSalary, setOfferSalary] = useState('');
  const [offerStartDate, setOfferStartDate] = useState('');

  // Feedback modal
  const [feedbackInterview, setFeedbackInterview] = useState<InterviewDto | null>(null);
  const [feedbackItems, setFeedbackItems] = useState<InterviewFeedbackDto[]>([]);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackRating, setFeedbackRating] = useState('5');

  const canCreateReq = canMobileRecruitment(token, roles, 'requisition', 'create');
  const canUpdateReq = canMobileRecruitment(token, roles, 'requisition', 'update');
  const canCreatePost = canMobileRecruitment(token, roles, 'posting', 'create');
  const canUpdatePost = canMobileRecruitment(token, roles, 'posting', 'update');
  const canCreateCand = canMobileRecruitment(token, roles, 'candidate', 'create');
  const canCreateApp = canMobileRecruitment(token, roles, 'application', 'create');
  const canUpdateApp = canMobileRecruitment(token, roles, 'application', 'update');
  const canCreateInt = canMobileRecruitment(token, roles, 'interview', 'create');
  const canUpdateInt = canMobileRecruitment(token, roles, 'interview', 'update');
  const canCreateOffer = canMobileRecruitment(token, roles, 'offer', 'create');
  const canUpdateOffer = canMobileRecruitment(token, roles, 'offer', 'update');

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const q = search.trim() || undefined;
      const results = await Promise.allSettled([
        getRecruitmentSummary(),
        getRequisitions(q),
        getPostings(q),
        getCandidates(q),
        getApplications(q),
        getInterviews(q),
        getOffers(q),
      ]);
      const [sumRes, reqRes, postRes, candRes, appRes, intRes, offRes] = results;

      setSummary(sumRes.status === 'fulfilled' ? sumRes.value.data || null : null);
      setRequisitions(reqRes.status === 'fulfilled' ? reqRes.value.data?.content || [] : []);
      setPostings(postRes.status === 'fulfilled' ? postRes.value.data?.content || [] : []);
      setCandidates(candRes.status === 'fulfilled' ? candRes.value.data?.content || [] : []);
      setApplications(appRes.status === 'fulfilled' ? appRes.value.data?.content || [] : []);
      setInterviews(intRes.status === 'fulfilled' ? intRes.value.data?.content || [] : []);
      setOffers(offRes.status === 'fulfilled' ? offRes.value.data?.content || [] : []);

      const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (failed.length === results.length) {
        const firstErr = failed[0]?.reason;
        setError(firstErr instanceof Error ? firstErr.message : 'Unable to load recruitment data');
      } else if (failed.length > 0) {
        const firstErr = failed[0]?.reason;
        const msg = firstErr instanceof Error ? firstErr.message : 'Some sections could not be loaded';
        setError(`Partial data loaded (${failed.length} section(s) unavailable: ${msg})`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load recruitment data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  async function handleSaveModal() {
    setSubmitting(true);
    setError('');
    try {
      if (modalType === 'requisition') {
        if (!reqTitle.trim()) throw new Error('Requisition title is required');
        await createRequisition({
          title: reqTitle.trim(),
          description: reqDesc.trim() || undefined,
          status: 'OPEN',
        });
        setReqTitle('');
        setReqDesc('');
      } else if (modalType === 'posting') {
        if (!postReqId) throw new Error('Select a requisition');
        if (!postDate.trim()) throw new Error('Posting date (YYYY-MM-DD) is required');
        await createPosting({
          requisitionId: postReqId,
          postingDate: postDate.trim(),
          location: postLocation.trim() || undefined,
          status: 'OPEN',
        });
        setPostLocation('');
      } else if (modalType === 'candidate') {
        if (!candFirst.trim() || !candLast.trim() || !candEmail.trim()) {
          throw new Error('First name, last name, and email are required');
        }
        await createCandidate({
          firstName: candFirst.trim(),
          lastName: candLast.trim(),
          email: candEmail.trim(),
          phone: candPhone.trim() || undefined,
          resumeUrl: candResumeUrl.trim() || undefined,
        });
        setCandFirst('');
        setCandLast('');
        setCandEmail('');
        setCandPhone('');
        setCandResumeUrl('');
      } else if (modalType === 'application') {
        if (!appCandId || !appPostId) throw new Error('Select candidate and open posting');
        await submitApplication({ candidateId: appCandId, postingId: appPostId });
      } else if (modalType === 'interview') {
        if (!intAppId || !intDateTime.trim()) {
          throw new Error('Select application and ISO timestamp (e.g. 2026-12-01T10:00:00Z)');
        }
        const parsed = new Date(intDateTime.trim());
        if (Number.isNaN(parsed.getTime())) throw new Error('Invalid date/time format');
        await scheduleInterview({ applicationId: intAppId, scheduledAt: parsed.toISOString() });
        setIntDateTime('');
      } else if (modalType === 'offer') {
        const numericSalary = Number(offerSalary);
        if (!offerAppId || !Number.isFinite(numericSalary) || numericSalary <= 0 || !offerStartDate.trim()) {
          throw new Error('Select application, positive salary, and start date (YYYY-MM-DD)');
        }
        await createOffer({
          applicationId: offerAppId,
          salary: numericSalary,
          startDate: offerStartDate.trim(),
        });
        setOfferSalary('');
        setOfferStartDate('');
      }
      setModalType(null);
      await loadAll(false);
    } catch (err) {
      Alert.alert('Validation / API Error', err instanceof Error ? err.message : 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function openFeedbackModal(interview: InterviewDto) {
    setFeedbackInterview(interview);
    setFeedbackText('');
    setFeedbackRating('5');
    try {
      const res = await getInterviewFeedback(interview.id);
      setFeedbackItems(res.data || []);
    } catch {
      setFeedbackItems([]);
    }
  }

  async function handleSubmitFeedback() {
    if (!feedbackInterview) return;
    const ratingNum = Number(feedbackRating);
    if (!feedbackText.trim() || !Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      Alert.alert('Validation Error', 'Provide feedback text and a rating between 1 and 5.');
      return;
    }
    setSubmitting(true);
    try {
      await submitInterviewFeedback(feedbackInterview.id, {
        feedback: feedbackText.trim(),
        rating: ratingNum,
      });
      setFeedbackText('');
      const refreshed = await getInterviewFeedback(feedbackInterview.id);
      setFeedbackItems(refreshed.data || []);
      await loadAll(false);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to submit feedback');
    } finally {
      setSubmitting(false);
    }
  }

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'requisitions', label: 'Requisitions' },
    { key: 'postings', label: 'Postings' },
    { key: 'candidates', label: 'Candidates' },
    { key: 'applications', label: 'Applications' },
    { key: 'interviews', label: 'Interviews' },
    { key: 'offers', label: 'Offers' },
  ];

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
        {tabs.map(t => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabPill, activeTab === t.key && styles.tabPillActive]}
            onPress={() => setActiveTab(t.key)}
          >
            <Text style={[styles.tabText, activeTab === t.key && styles.tabTextActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {activeTab !== 'dashboard' && (
        <View style={styles.searchBarRow}>
          <TextInput
            style={styles.searchInput}
            placeholder={`Search ${activeTab}...`}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            onSubmitEditing={() => void loadAll(false)}
          />
          <TouchableOpacity style={styles.refreshBtn} onPress={() => void loadAll(false)}>
            <Text style={styles.refreshBtnText}>Go</Text>
          </TouchableOpacity>
        </View>
      )}

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <ScrollView
        style={styles.scrollArea}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadAll(true)} />}
      >
        {loading ? (
          <ActivityIndicator size="large" color="#6257e8" style={{ marginTop: 32 }} />
        ) : null}

        {!loading && activeTab === 'dashboard' && summary && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recruitment Overview</Text>
            <View style={styles.kpiGrid}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Open Requisitions</Text>
                <Text style={styles.kpiValue}>{summary.openRequisitions}</Text>
                <Text style={styles.kpiSub}>{summary.totalRequisitions} total</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Open Postings</Text>
                <Text style={styles.kpiValue}>{summary.openPostings}</Text>
                <Text style={styles.kpiSub}>{summary.totalPostings} total</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Candidates</Text>
                <Text style={styles.kpiValue}>{summary.totalCandidates}</Text>
                <Text style={styles.kpiSub}>Active directory</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Applications</Text>
                <Text style={styles.kpiValue}>{summary.totalApplications}</Text>
                <Text style={styles.kpiSub}>{summary.submittedApplications} submitted</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Interviews</Text>
                <Text style={styles.kpiValue}>{summary.scheduledInterviews}</Text>
                <Text style={styles.kpiSub}>{summary.completedInterviews} completed</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Pending Offers</Text>
                <Text style={styles.kpiValue}>{summary.pendingOffers}</Text>
                <Text style={styles.kpiSub}>{summary.acceptedOffers} accepted</Text>
              </View>
            </View>
          </View>
        )}

        {!loading && activeTab === 'requisitions' && (
          <View style={styles.section}>
            {canCreateReq && (
              <TouchableOpacity style={styles.primaryBtn} onPress={() => setModalType('requisition')}>
                <Text style={styles.primaryBtnText}>+ New Requisition</Text>
              </TouchableOpacity>
            )}
            {requisitions.length === 0 ? (
              <Text style={styles.emptyText}>No job requisitions found.</Text>
            ) : (
              requisitions.map(r => (
                <View key={r.id} style={styles.card}>
                  <View style={styles.cardRow}>
                    <Text style={styles.cardTitle}>{r.title}</Text>
                    <Text style={styles.badge}>{r.status}</Text>
                  </View>
                  <Text style={styles.cardSub}>Owner: {r.createdByName || '—'} • Postings: {r.postingCount}</Text>
                  {canUpdateReq && r.status === 'DRAFT' && (
                    <TouchableOpacity
                      style={styles.secondaryBtn}
                      onPress={() => void updateRequisitionStatus(r.id, 'OPEN').then(() => loadAll(false))}
                    >
                      <Text style={styles.secondaryBtnText}>Open Requisition</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </View>
        )}

        {!loading && activeTab === 'postings' && (
          <View style={styles.section}>
            {canCreatePost && (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => {
                  setPostReqId(requisitions.find(r => r.status !== 'CLOSED' && r.status !== 'CANCELLED')?.id || '');
                  setModalType('posting');
                }}
              >
                <Text style={styles.primaryBtnText}>+ Create Posting</Text>
              </TouchableOpacity>
            )}
            {postings.length === 0 ? (
              <Text style={styles.emptyText}>No job postings found.</Text>
            ) : (
              postings.map(p => (
                <View key={p.id} style={styles.card}>
                  <View style={styles.cardRow}>
                    <Text style={styles.cardTitle}>{p.requisitionTitle || 'Job Posting'}</Text>
                    <Text style={styles.badge}>{p.status}</Text>
                  </View>
                  <Text style={styles.cardSub}>
                    {p.location || 'Remote'} • Posted {p.postingDate} • {p.applicationCount} apps
                  </Text>
                  {canUpdatePost && p.status === 'OPEN' && (
                    <TouchableOpacity
                      style={styles.secondaryBtn}
                      onPress={() => void updatePostingStatus(p.id, 'CLOSED').then(() => loadAll(false))}
                    >
                      <Text style={styles.secondaryBtnText}>Close Posting</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </View>
        )}

        {!loading && activeTab === 'candidates' && (
          <View style={styles.section}>
            {canCreateCand && (
              <TouchableOpacity style={styles.primaryBtn} onPress={() => setModalType('candidate')}>
                <Text style={styles.primaryBtnText}>+ Add Candidate</Text>
              </TouchableOpacity>
            )}
            {candidates.length === 0 ? (
              <Text style={styles.emptyText}>No candidates registered yet.</Text>
            ) : (
              candidates.map(c => (
                <View key={c.id} style={styles.card}>
                  <Text style={styles.cardTitle}>{c.fullName}</Text>
                  <Text style={styles.cardSub}>{c.email} {c.phone ? `• ${c.phone}` : ''}</Text>
                  <Text style={styles.cardSub}>Applications: {c.applicationCount}</Text>
                </View>
              ))
            )}
          </View>
        )}

        {!loading && activeTab === 'applications' && (
          <View style={styles.section}>
            {canCreateApp && (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => {
                  setAppCandId(candidates[0]?.id || '');
                  setAppPostId(postings.find(p => p.status === 'OPEN')?.id || '');
                  setModalType('application');
                }}
              >
                <Text style={styles.primaryBtnText}>+ Submit Application</Text>
              </TouchableOpacity>
            )}
            {applications.length === 0 ? (
              <Text style={styles.emptyText}>No applications found.</Text>
            ) : (
              applications.map(a => (
                <View key={a.id} style={styles.card}>
                  <View style={styles.cardRow}>
                    <Text style={styles.cardTitle}>{a.candidateName || 'Candidate'}</Text>
                    <Text style={styles.badge}>{a.status}</Text>
                  </View>
                  <Text style={styles.cardSub}>{a.requisitionTitle} • {a.postingLocation || 'Remote'}</Text>
                  {canUpdateApp && a.status === 'SUBMITTED' && (
                    <View style={styles.actionRow}>
                      {(['REVIEWED', 'REJECTED'] as ApplicationStatus[]).map(st => (
                        <TouchableOpacity
                          key={st}
                          style={styles.secondaryBtn}
                          onPress={() => void updateApplicationStatus(a.id, st).then(() => loadAll(false))}
                        >
                          <Text style={styles.secondaryBtnText}>Mark {st}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        )}

        {!loading && activeTab === 'interviews' && (
          <View style={styles.section}>
            {canCreateInt && (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => {
                  const active = applications.find(a => !['REJECTED', 'WITHDRAWN', 'ACCEPTED'].includes(a.status));
                  setIntAppId(active?.id || '');
                  setModalType('interview');
                }}
              >
                <Text style={styles.primaryBtnText}>+ Schedule Interview</Text>
              </TouchableOpacity>
            )}
            {interviews.length === 0 ? (
              <Text style={styles.emptyText}>No interviews scheduled.</Text>
            ) : (
              interviews.map(i => (
                <View key={i.id} style={styles.card}>
                  <View style={styles.cardRow}>
                    <Text style={styles.cardTitle}>{i.candidateName || 'Interview'}</Text>
                    <Text style={styles.badge}>{i.status}</Text>
                  </View>
                  <Text style={styles.cardSub}>
                    {i.requisitionTitle} • {new Date(i.scheduledAt).toLocaleString()}
                  </Text>
                  <Text style={styles.cardSub}>
                    Interviewer: {i.interviewerName || 'Unassigned'} • Feedback: {i.feedbackCount}
                  </Text>
                  <View style={styles.actionRow}>
                    <TouchableOpacity style={styles.secondaryBtn} onPress={() => void openFeedbackModal(i)}>
                      <Text style={styles.secondaryBtnText}>Feedback</Text>
                    </TouchableOpacity>
                    {canUpdateInt && (i.status === 'SCHEDULED' || i.status === 'RESCHEDULED') && (
                      <>
                        <TouchableOpacity
                          style={styles.secondaryBtn}
                          onPress={() => void completeInterview(i.id).then(() => loadAll(false))}
                        >
                          <Text style={styles.secondaryBtnText}>Complete</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.dangerBtn}
                          onPress={() => void cancelInterview(i.id).then(() => loadAll(false))}
                        >
                          <Text style={styles.dangerBtnText}>Cancel</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {!loading && activeTab === 'offers' && (
          <View style={styles.section}>
            {canCreateOffer && (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => {
                  const eligible = applications.find(a => !['REJECTED', 'WITHDRAWN', 'ACCEPTED'].includes(a.status));
                  setOfferAppId(eligible?.id || '');
                  setModalType('offer');
                }}
              >
                <Text style={styles.primaryBtnText}>+ Create Offer</Text>
              </TouchableOpacity>
            )}
            {offers.length === 0 ? (
              <Text style={styles.emptyText}>No offers found.</Text>
            ) : (
              offers.map(o => (
                <View key={o.id} style={styles.card}>
                  <View style={styles.cardRow}>
                    <Text style={styles.cardTitle}>{o.candidateName || 'Offer'}</Text>
                    <Text style={styles.badge}>{o.status}</Text>
                  </View>
                  <Text style={styles.cardSub}>{o.requisitionTitle} • Salary: {o.salary} • Start: {o.startDate}</Text>
                  {canUpdateOffer && o.status === 'PENDING' && (
                    <View style={styles.actionRow}>
                      <TouchableOpacity style={styles.secondaryBtn} onPress={() => void acceptOffer(o.id).then(() => loadAll(false))}>
                        <Text style={styles.secondaryBtnText}>Accept</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.dangerBtn} onPress={() => void rejectOffer(o.id).then(() => loadAll(false))}>
                        <Text style={styles.dangerBtnText}>Reject</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.secondaryBtn} onPress={() => void withdrawOffer(o.id).then(() => loadAll(false))}>
                        <Text style={styles.secondaryBtnText}>Withdraw</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* Creation Modal */}
      <Modal visible={modalType !== null} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>New {modalType}</Text>
            {modalType === 'requisition' && (
              <>
                <TextInput style={styles.input} placeholder="Title *" value={reqTitle} onChangeText={setReqTitle} />
                <TextInput style={styles.input} placeholder="Description" value={reqDesc} onChangeText={setReqDesc} multiline />
              </>
            )}
            {modalType === 'posting' && (
              <>
                <Text style={styles.helperText}>Requisition ID: {postReqId || 'None available'}</Text>
                <TextInput style={styles.input} placeholder="Posting Date (YYYY-MM-DD) *" value={postDate} onChangeText={setPostDate} />
                <TextInput style={styles.input} placeholder="Location" value={postLocation} onChangeText={setPostLocation} />
              </>
            )}
            {modalType === 'candidate' && (
              <>
                <TextInput style={styles.input} placeholder="First Name *" value={candFirst} onChangeText={setCandFirst} />
                <TextInput style={styles.input} placeholder="Last Name *" value={candLast} onChangeText={setCandLast} />
                <TextInput style={styles.input} placeholder="Email *" value={candEmail} onChangeText={setCandEmail} autoCapitalize="none" />
                <TextInput style={styles.input} placeholder="Phone" value={candPhone} onChangeText={setCandPhone} />
                <TextInput style={styles.input} placeholder="Resume URL" value={candResumeUrl} onChangeText={setCandResumeUrl} autoCapitalize="none" />
              </>
            )}
            {modalType === 'application' && (
              <>
                <Text style={styles.helperText}>Candidate ID: {appCandId || 'None'}</Text>
                <Text style={styles.helperText}>Open Posting ID: {appPostId || 'None'}</Text>
              </>
            )}
            {modalType === 'interview' && (
              <>
                <Text style={styles.helperText}>Application ID: {intAppId || 'None'}</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Scheduled At (ISO e.g. 2026-12-05T10:30:00Z)"
                  value={intDateTime}
                  onChangeText={setIntDateTime}
                />
              </>
            )}
            {modalType === 'offer' && (
              <>
                <Text style={styles.helperText}>Application ID: {offerAppId || 'None'}</Text>
                <TextInput style={styles.input} placeholder="Salary *" value={offerSalary} onChangeText={setOfferSalary} keyboardType="numeric" />
                <TextInput style={styles.input} placeholder="Start Date (YYYY-MM-DD) *" value={offerStartDate} onChangeText={setOfferStartDate} />
              </>
            )}

            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => setModalType(null)} disabled={submitting}>
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleSaveModal()} disabled={submitting}>
                <Text style={styles.primaryBtnText}>{submitting ? 'Saving...' : 'Submit'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Feedback Modal */}
      <Modal visible={feedbackInterview !== null} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Interview Feedback — {feedbackInterview?.candidateName}</Text>
            <ScrollView style={{ maxHeight: 160 }}>
              {feedbackItems.length === 0 ? (
                <Text style={styles.helperText}>No feedback entries yet.</Text>
              ) : (
                feedbackItems.map(fb => (
                  <View key={fb.id} style={styles.card}>
                    <Text style={styles.cardTitle}>Rating: {fb.rating}/5</Text>
                    <Text style={styles.cardSub}>{fb.feedback}</Text>
                  </View>
                ))
              )}
            </ScrollView>
            {canUpdateInt && feedbackInterview?.status !== 'CANCELLED' && (
              <>
                <TextInput
                  style={styles.input}
                  placeholder="Rating (1-5)"
                  value={feedbackRating}
                  onChangeText={setFeedbackRating}
                  keyboardType="numeric"
                />
                <TextInput
                  style={styles.input}
                  placeholder="Evaluation notes *"
                  value={feedbackText}
                  onChangeText={setFeedbackText}
                  multiline
                />
              </>
            )}
            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => setFeedbackInterview(null)}>
                <Text style={styles.secondaryBtnText}>Close</Text>
              </TouchableOpacity>
              {canUpdateInt && feedbackInterview?.status !== 'CANCELLED' && (
                <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleSubmitFeedback()} disabled={submitting}>
                  <Text style={styles.primaryBtnText}>Submit Feedback</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f7fb' },
  tabStrip: { maxHeight: 50, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e2e8f0' },
  tabPill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, backgroundColor: '#f1f5f9', marginRight: 8 },
  tabPillActive: { backgroundColor: '#6257e8' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  tabTextActive: { color: '#fff' },
  searchBarRow: { flexDirection: 'row', gap: 8, padding: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e2e8f0' },
  searchInput: { flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#fff' },
  refreshBtn: { backgroundColor: '#171d2d', paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center' },
  refreshBtnText: { color: '#fff', fontWeight: '600' },
  scrollArea: { flex: 1, padding: 12 },
  section: { gap: 10, paddingBottom: 30 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48%', backgroundColor: '#fff', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  kpiLabel: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  kpiValue: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginVertical: 2 },
  kpiSub: { fontSize: 11, color: '#94a3b8' },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#e2e8f0', gap: 4 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a', flex: 1 },
  cardSub: { fontSize: 12, color: '#475569' },
  badge: { fontSize: 11, fontWeight: '700', color: '#4338ca', backgroundColor: '#eef2ff', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  primaryBtn: { backgroundColor: '#6257e8', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  secondaryBtn: { backgroundColor: '#e2e8f0', paddingVertical: 7, paddingHorizontal: 12, borderRadius: 8, alignItems: 'center' },
  secondaryBtnText: { color: '#0f172a', fontWeight: '600', fontSize: 12 },
  dangerBtn: { backgroundColor: '#fee2e2', paddingVertical: 7, paddingHorizontal: 12, borderRadius: 8, alignItems: 'center' },
  dangerBtnText: { color: '#b91c1c', fontWeight: '600', fontSize: 12 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' },
  errorBox: { backgroundColor: '#fee2e2', margin: 12, padding: 10, borderRadius: 8 },
  errorText: { color: '#b91c1c', fontSize: 13 },
  emptyText: { textAlign: 'center', color: '#64748b', marginTop: 24 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16, gap: 10 },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, fontSize: 14 },
  helperText: { fontSize: 12, color: '#475569' },
});
