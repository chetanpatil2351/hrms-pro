import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createCandidate,
  deleteCandidate,
  downloadCandidateResume,
  getApplications,
  getCandidates,
  updateCandidate,
  uploadCandidateResume,
  type ApplicationDto,
  type CandidateDto,
} from '../../services/recruitmentService';
import { formatDateTime } from '../../payroll/payrollUtils';
import { canRecruitment, getStatusBadgeClass } from './recruitmentHelpers';

interface CandidatesTabProps {
  onChanged: () => void;
}

export default function CandidatesTab({ onChanged }: CandidatesTabProps) {
  const canCreate = canRecruitment('candidate', 'create');
  const canUpdate = canRecruitment('candidate', 'update');
  const canDelete = canRecruitment('candidate', 'delete');

  const [items, setItems] = useState<CandidateDto[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<CandidateDto | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [resumeUrl, setResumeUrl] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  const [selectedCandidate, setSelectedCandidate] = useState<CandidateDto | null>(null);
  const [candidateApps, setCandidateApps] = useState<ApplicationDto[]>([]);

  const loadCandidates = useCallback(async (targetPage = 0) => {
    setLoading(true);
    setError('');
    try {
      const res = await getCandidates({
        search: search.trim() || undefined,
        page: targetPage,
        size: 10,
        sort: 'createdAt,desc',
      });
      if (!res.success) throw new Error(res.message);
      setItems(res.data?.content || []);
      setPage(res.data?.number ?? targetPage);
      setTotalPages(res.data?.totalPages ?? 0);
      setTotalElements(res.data?.totalElements ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load candidates');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadCandidates(0);
  }, [loadCandidates]);

  function openCreate() {
    setEditing(null);
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setResumeUrl('');
    setResumeFile(null);
    setShowModal(true);
    setError('');
  }

  function openEdit(c: CandidateDto) {
    setEditing(c);
    setFirstName(c.firstName);
    setLastName(c.lastName);
    setEmail(c.email);
    setPhone(c.phone || '');
    setResumeUrl(c.resumeUrl || '');
    setResumeFile(null);
    setShowModal(true);
    setError('');
  }

  async function openProfile(c: CandidateDto) {
    setSelectedCandidate(c);
    try {
      const res = await getApplications({ candidateId: c.id, size: 50 });
      setCandidateApps(res.success && res.data?.content ? res.data.content : []);
    } catch {
      setCandidateApps([]);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('First name, last name, and email are required.');
      return;
    }
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      let savedCandidate: CandidateDto | undefined;
      if (editing) {
        const res = await updateCandidate(editing.id, {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          resumeUrl: resumeUrl.trim() || undefined,
        });
        if (!res.success) throw new Error(res.message);
        savedCandidate = res.data;
      } else {
        const res = await createCandidate({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          resumeUrl: resumeUrl.trim() || undefined,
        });
        if (!res.success) throw new Error(res.message);
        savedCandidate = res.data;
      }

      if (resumeFile && savedCandidate?.id) {
        const uploadRes = await uploadCandidateResume(savedCandidate.id, resumeFile);
        if (!uploadRes.success) throw new Error(uploadRes.message);
      }

      setSuccess(editing ? 'Candidate profile updated.' : 'Candidate added to directory.');
      setShowModal(false);
      await loadCandidates(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save candidate');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleResumeDownload(c: CandidateDto) {
    if (!c.resumeUrl) return;
    if (c.resumeUrl.startsWith('/api/v1/')) {
      try {
        await downloadCandidateResume(c.id, c.fullName);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to download resume');
      }
    } else {
      window.open(c.resumeUrl, '_blank', 'noopener,noreferrer');
    }
  }

  async function handleDelete(c: CandidateDto) {
    if (!window.confirm(`Delete candidate "${c.fullName}"?`)) return;
    setActionLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await deleteCandidate(c.id);
      if (!res.success) throw new Error(res.message);
      setSuccess('Candidate deleted.');
      await loadCandidates(page);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete candidate');
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: '16px' }}>
      <div className="table-header">
        <div>
          <h3>Candidate Directory ({totalElements})</h3>
          <p>Talent pool with duplicate-email protection, resume uploads, and application history.</p>
        </div>
        {canCreate && (
          <button type="button" className="primary-btn" onClick={openCreate}>
            + Add Candidate
          </button>
        )}
      </div>

      <div className="filters" style={{ marginBottom: 0 }}>
        <input
          type="search"
          placeholder="Search candidate name, email, or phone..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {loading ? (
        <div className="loading-state">Loading candidates...</div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <h3>No Candidates Yet</h3>
          <p>Register candidates to submit them to open job postings.</p>
        </div>
      ) : (
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Resume</th>
                <th>Applications</th>
                <th>Added</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map(c => (
                <tr key={c.id}>
                  <td>
                    <button type="button" className="action-link-btn" onClick={() => void openProfile(c)}>
                      <strong>{c.fullName}</strong>
                    </button>
                  </td>
                  <td>{c.email}</td>
                  <td>{c.phone || '—'}</td>
                  <td>
                    {c.resumeUrl ? (
                      <button type="button" className="action-link-btn" onClick={() => void handleResumeDownload(c)}>
                        📄 View / Download
                      </button>
                    ) : '—'}
                  </td>
                  <td>{c.applicationCount}</td>
                  <td>{formatDateTime(c.createdAt)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button type="button" className="secondary-btn btn-sm" onClick={() => void openProfile(c)}>
                        Profile
                      </button>
                      {canUpdate && (
                        <button type="button" className="secondary-btn btn-sm" onClick={() => openEdit(c)} disabled={actionLoading}>
                          Edit
                        </button>
                      )}
                      {canDelete && c.applicationCount === 0 && (
                        <button type="button" className="danger-btn btn-sm" onClick={() => void handleDelete(c)} disabled={actionLoading}>
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="pagination">
          <span>Page {page + 1} of {totalPages} ({totalElements} total)</span>
          <div>
            <button type="button" className="secondary-btn" disabled={page <= 0 || loading} onClick={() => void loadCandidates(page - 1)}>Previous</button>
            <button type="button" className="secondary-btn" disabled={page >= totalPages - 1 || loading} onClick={() => void loadCandidates(page + 1)}>Next</button>
          </div>
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop">
          <div className="employee-modal" style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <h3>{editing ? 'Edit Candidate' : 'Add Candidate'}</h3>
              <button type="button" className="secondary-btn btn-sm" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px', marginTop: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label>First Name *</label>
                  <input type="text" required maxLength={100} value={firstName} onChange={e => setFirstName(e.target.value)} style={{ width: '100%' }} />
                </div>
                <div>
                  <label>Last Name *</label>
                  <input type="text" required maxLength={100} value={lastName} onChange={e => setLastName(e.target.value)} style={{ width: '100%' }} />
                </div>
              </div>
              <div>
                <label>Email *</label>
                <input type="email" required maxLength={255} value={email} onChange={e => setEmail(e.target.value)} style={{ width: '100%' }} />
              </div>
              <div>
                <label>Phone</label>
                <input type="text" maxLength={50} value={phone} onChange={e => setPhone(e.target.value)} style={{ width: '100%' }} />
              </div>
              <div>
                <label>External Resume / Portfolio URL (optional)</label>
                <input type="text" value={resumeUrl} onChange={e => setResumeUrl(e.target.value)} placeholder="https://..." style={{ width: '100%' }} />
              </div>
              <div>
                <label>Or Upload Resume File (PDF / DOC / DOCX / Image, max 5 MB)</label>
                <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={e => setResumeFile(e.target.files?.[0] || null)} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <button type="button" className="secondary-btn" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="primary-btn" disabled={actionLoading}>
                  {actionLoading ? 'Saving...' : editing ? 'Save Candidate' : 'Add Candidate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedCandidate && (
        <div className="modal-backdrop">
          <div className="employee-modal" style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h3>{selectedCandidate.fullName}</h3>
              <button type="button" className="secondary-btn btn-sm" onClick={() => setSelectedCandidate(null)}>✕</button>
            </div>
            <div style={{ display: 'grid', gap: '10px', marginTop: '12px', fontSize: '14px' }}>
              <div><strong>Email:</strong> {selectedCandidate.email}</div>
              <div><strong>Phone:</strong> {selectedCandidate.phone || '—'}</div>
              <div>
                <strong>Resume:</strong>{' '}
                {selectedCandidate.resumeUrl ? (
                  <button type="button" className="action-link-btn" onClick={() => void handleResumeDownload(selectedCandidate)}>
                    Download / Open Resume
                  </button>
                ) : 'Not uploaded'}
              </div>
              <div>
                <strong>Job Applications ({candidateApps.length}):</strong>
                {candidateApps.length === 0 ? (
                  <p style={{ color: '#64748b', marginTop: '6px' }}>No applications recorded yet.</p>
                ) : (
                  <div style={{ display: 'grid', gap: '8px', marginTop: '8px' }}>
                    {candidateApps.map(app => (
                      <div key={app.id} style={{ padding: '10px', background: '#f8fafc', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong>{app.requisitionTitle}</strong>
                          <div style={{ fontSize: '12px', color: '#64748b' }}>Applied {formatDateTime(app.appliedAt)}</div>
                        </div>
                        <span className={`badge ${getStatusBadgeClass(app.status)}`}>{app.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
