import React, { useEffect, useState, type FormEvent } from 'react';
import {
  getMyProfile,
  updateMyProfile,
  getMyDocuments,
  type Employee,
  type EmployeeDocument,
  type UpdateMyProfileRequest,
} from '../../services/employeeService';
import { formatDate } from '../../payroll/payrollUtils';

export const MyProfile: React.FC = () => {
  const [profile, setProfile] = useState<Employee | null>(null);
  const [documents, setDocuments] = useState<EmployeeDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [docsNotice, setDocsNotice] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState<UpdateMyProfileRequest>({
    personalEmail: '',
    phone: '',
    address: '',
    profilePhotoUrl: '',
    emergencyContactName: '',
    emergencyContactRelation: '',
    emergencyContactPhone: '',
  });

  async function fetchProfileData() {
    setLoading(true);
    setError('');
    setDocsNotice('');
    try {
      const profileRes = await getMyProfile();
      if (!profileRes.success || !profileRes.data) {
        throw new Error(profileRes.message || 'Unable to load your employee profile');
      }
      const emp = profileRes.data;
      setProfile(emp);
      setForm({
        personalEmail: emp.personalEmail || '',
        phone: emp.phone || '',
        address: emp.address || '',
        profilePhotoUrl: emp.profilePhotoUrl || '',
        emergencyContactName: emp.emergencyContactName || '',
        emergencyContactRelation: emp.emergencyContactRelation || '',
        emergencyContactPhone: emp.emergencyContactPhone || '',
      });

      try {
        const docsRes = await getMyDocuments();
        if (docsRes.success && Array.isArray(docsRes.data)) {
          setDocuments(docsRes.data);
        }
      } catch (docErr) {
        setDocuments([]);
        setDocsNotice(
          docErr instanceof Error
            ? `Self-service documents unavailable: ${docErr.message}`
            : 'Self-service document access requires EMPLOYEE role.'
        );
      }
    } catch (err) {
      setProfile(null);
      setError(
        err instanceof Error
          ? err.message
          : 'No employee profile is linked to this account in the active company.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchProfileData();
  }, []);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (form.personalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.personalEmail.trim())) {
      setError('Please enter a valid personal email address.');
      return;
    }
    if (form.phone && !/^[0-9+\-\s()]{7,20}$/.test(form.phone.trim())) {
      setError('Please enter a valid phone number (7–20 characters).');
      return;
    }
    if (
      form.emergencyContactPhone &&
      !/^[0-9+\-\s()]{7,20}$/.test(form.emergencyContactPhone.trim())
    ) {
      setError('Please enter a valid emergency contact phone number.');
      return;
    }

    setSaving(true);
    try {
      const res = await updateMyProfile({
        personalEmail: form.personalEmail?.trim() || undefined,
        phone: form.phone?.trim() || undefined,
        address: form.address?.trim() || undefined,
        profilePhotoUrl: form.profilePhotoUrl?.trim() || undefined,
        emergencyContactName: form.emergencyContactName?.trim() || undefined,
        emergencyContactRelation: form.emergencyContactRelation?.trim() || undefined,
        emergencyContactPhone: form.emergencyContactPhone?.trim() || undefined,
      });
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Unable to update profile');
      }
      setProfile(res.data);
      setEditing(false);
      setSuccess('Your profile details have been updated.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to save self-service profile updates (requires EMPLOYEE role).'
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <section className="table-card">
        <div className="loading-state">Loading your employee profile...</div>
      </section>
    );
  }

  if (!profile) {
    return (
      <section className="table-card">
        <div className="table-header">
          <div>
            <h3>My Profile</h3>
            <p>Employee Self-Service profile linked to your active tenant membership.</p>
          </div>
          <button type="button" className="secondary-btn" onClick={() => void fetchProfileData()}>
            ↻ Retry
          </button>
        </div>
        {error && <div className="error-message">{error}</div>}
        <div className="empty-state">
          <h3>No Linked Employee Record</h3>
          <p>Ask HR or your company administrator to link your user account to an employee profile.</p>
        </div>
      </section>
    );
  }

  const initials =
    `${profile.firstName?.[0] || ''}${profile.lastName?.[0] || ''}`.toUpperCase() || 'ME';

  return (
    <section className="table-card">
      <div className="table-header" style={{ flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div className="employee-avatar" style={{ width: 48, height: 48, fontSize: 16 }}>
            {initials}
          </div>
          <div>
            <h3 style={{ margin: 0 }}>{profile.fullName || `${profile.firstName} ${profile.lastName}`}</h3>
            <p style={{ marginTop: 4 }}>
              {profile.designation} • Code: <strong>{profile.employeeCode}</strong> •{' '}
              <span className={`status ${profile.employmentStatus === 'ACTIVE' ? 'active' : ''}`}>
                {profile.employmentStatus}
              </span>
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="secondary-btn" onClick={() => void fetchProfileData()}>
            ↻ Refresh
          </button>
          {!editing && (
            <button type="button" className="primary-btn" onClick={() => setEditing(true)}>
              ✏️ Edit Contact Info
            </button>
          )}
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {editing ? (
        <form onSubmit={handleSave}>
          <div className="form-grid" style={{ marginBottom: '16px' }}>
            <label>
              Personal Email
              <input
                type="email"
                value={form.personalEmail || ''}
                onChange={e => setForm(prev => ({ ...prev, personalEmail: e.target.value }))}
                placeholder="personal@example.com"
              />
            </label>
            <label>
              Phone Number
              <input
                type="tel"
                value={form.phone || ''}
                onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))}
                placeholder="+91 9876543210"
              />
            </label>
            <label>
              Address
              <input
                type="text"
                value={form.address || ''}
                onChange={e => setForm(prev => ({ ...prev, address: e.target.value }))}
                placeholder="Residential address"
              />
            </label>
            <label>
              Profile Photo URL
              <input
                type="url"
                value={form.profilePhotoUrl || ''}
                onChange={e => setForm(prev => ({ ...prev, profilePhotoUrl: e.target.value }))}
                placeholder="https://..."
              />
            </label>
            <label>
              Emergency Contact Name
              <input
                type="text"
                value={form.emergencyContactName || ''}
                onChange={e => setForm(prev => ({ ...prev, emergencyContactName: e.target.value }))}
              />
            </label>
            <label>
              Emergency Contact Relation
              <input
                type="text"
                value={form.emergencyContactRelation || ''}
                onChange={e => setForm(prev => ({ ...prev, emergencyContactRelation: e.target.value }))}
                placeholder="Spouse / Parent / Sibling"
              />
            </label>
            <label>
              Emergency Contact Phone
              <input
                type="tel"
                value={form.emergencyContactPhone || ''}
                onChange={e => setForm(prev => ({ ...prev, emergencyContactPhone: e.target.value }))}
              />
            </label>
          </div>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setEditing(false)}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className="primary-btn" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      ) : (
        <div className="detail-info-grid">
          <div className="detail-info-card">
            <h4>Employment Details</h4>
            <dl className="detail-dl">
              <div><dt>Work Email</dt><dd>{profile.workEmail || '—'}</dd></div>
              <div><dt>Branch</dt><dd>{profile.branchName || '—'}</dd></div>
              <div><dt>Department</dt><dd>{profile.departmentName || '—'}</dd></div>
              <div><dt>Employment Type</dt><dd>{profile.employmentType || '—'}</dd></div>
              <div><dt>Joining Date</dt><dd>{formatDate(profile.joiningDate)}</dd></div>
              <div><dt>Probation End</dt><dd>{formatDate(profile.probationEndDate)}</dd></div>
              <div><dt>Reporting Manager</dt><dd>{profile.reportingManagerName || '—'}</dd></div>
            </dl>
          </div>
          <div className="detail-info-card">
            <h4>Personal &amp; Emergency Info</h4>
            <dl className="detail-dl">
              <div><dt>Personal Email</dt><dd>{profile.personalEmail || '—'}</dd></div>
              <div><dt>Phone</dt><dd>{profile.phone || '—'}</dd></div>
              <div><dt>Address</dt><dd>{profile.address || '—'}</dd></div>
              <div><dt>Date of Birth</dt><dd>{formatDate(profile.dateOfBirth)}</dd></div>
              <div><dt>Gender</dt><dd>{profile.gender || '—'}</dd></div>
              <div><dt>PAN / Aadhaar</dt><dd>{profile.panNumberMasked || '—'} / {profile.aadhaarNumberMasked || '—'}</dd></div>
              <div>
                <dt>Emergency Contact</dt>
                <dd>
                  {profile.emergencyContactName
                    ? `${profile.emergencyContactName} (${profile.emergencyContactRelation || 'Contact'}) — ${profile.emergencyContactPhone || '—'}`
                    : '—'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      <div style={{ marginTop: '24px', borderTop: '1px solid #e9ebf1', paddingTop: '18px' }}>
        <h4 style={{ margin: '0 0 10px' }}>My Uploaded Documents</h4>
        {docsNotice && (
          <div className="info-banner" style={{ marginBottom: '12px' }}>
            {docsNotice}
          </div>
        )}
        {documents.length === 0 ? (
          <p style={{ color: '#64748b', fontSize: '13px', margin: 0 }}>
            No employee documents found on record.
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>FILE NAME</th>
                  <th>TYPE</th>
                  <th>FORMAT</th>
                  <th>SIZE</th>
                  <th>UPLOADED</th>
                </tr>
              </thead>
              <tbody>
                {documents.map(doc => (
                  <tr key={doc.id}>
                    <td><strong>{doc.fileName}</strong></td>
                    <td><span className="badge badge-system">{doc.documentType}</span></td>
                    <td>{doc.mimeType}</td>
                    <td>{Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB</td>
                    <td>{formatDate(doc.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
