import { useState, type FormEvent } from 'react';
import {
  type Employee,
  type EmployeeAuditLog,
  type EmployeeDocument,
  type OrganizationOption,
  type UpdateEmployeeRequest,
} from '../../services/employeeService';
import { getEmployeePayslips, type PayslipDto } from '../../services/payrollService';
import { formatCurrency, formatDate, getMonthName } from '../../payroll/payrollUtils';

interface EmployeeDetailViewProps {
  employee: Employee;
  isHrOrAdmin: boolean;
  branches: OrganizationOption[];
  departments: OrganizationOption[];
  documents: EmployeeDocument[];
  history: EmployeeAuditLog[];
  loading: boolean;
  docLoading: boolean;
  error: string;
  actionSuccess: string;
  editingEmployee: boolean;
  editForm: UpdateEmployeeRequest | null;
  uploadDocType: string;
  onClose: () => void;
  onStartEdit: (id: string) => void;
  onCancelEdit: () => void;
  onUpdateEditField: (field: keyof UpdateEmployeeRequest, value: string) => void;
  onSaveEdit: (e: FormEvent) => void;
  onToggleStatus: (id: string, currentStatus: string) => void;
  onUploadDocTypeChange: (val: string) => void;
  onUploadFileChange: (file: File | null) => void;
  onUploadDocument: (e: FormEvent) => void;
  onDownloadDocument: (docId: string, fileName: string) => void;
}

export default function EmployeeDetailView({
  employee,
  isHrOrAdmin,
  branches,
  departments,
  documents,
  history,
  loading,
  docLoading,
  error,
  actionSuccess,
  editingEmployee,
  editForm,
  uploadDocType,
  onClose,
  onStartEdit,
  onCancelEdit,
  onUpdateEditField,
  onSaveEdit,
  onToggleStatus,
  onUploadDocTypeChange,
  onUploadFileChange,
  onUploadDocument,
  onDownloadDocument,
}: EmployeeDetailViewProps) {
  const [tab, setTab] = useState<'details' | 'documents' | 'history' | 'payslips'>('details');
  const [payslips, setPayslips] = useState<PayslipDto[]>([]);
  const [payslipsLoading, setPayslipsLoading] = useState(false);
  const [payslipsError, setPayslipsError] = useState('');

  async function loadEmployeePayslipsTab() {
    setTab('payslips');
    if (!isHrOrAdmin) return;
    setPayslipsLoading(true);
    setPayslipsError('');
    try {
      const res = await getEmployeePayslips(employee.id);
      setPayslips(res.success && res.data ? res.data : []);
    } catch (err) {
      setPayslipsError(err instanceof Error ? err.message : 'Unable to load payslips for employee');
    } finally {
      setPayslipsLoading(false);
    }
  }

  const editDepartments = departments.filter(
    d => !editForm?.branchId || !d.branchId || d.branchId === editForm.branchId
  );

  const initials =
    `${employee.firstName?.[0] || ''}${employee.lastName?.[0] || ''}`.toUpperCase() || 'EM';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Employee ${employee.firstName} ${employee.lastName}`}>
      <div className="employee-modal modal-large" style={{ padding: '24px' }}>
        <div className="modal-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div className="employee-avatar" style={{ width: 46, height: 46, fontSize: 16 }}>
              {initials}
            </div>
            <div>
              <h2 style={{ margin: 0 }}>{employee.fullName || `${employee.firstName} ${employee.lastName}`}</h2>
              <p style={{ marginTop: 4 }}>
                {employee.designation} • <strong>{employee.employeeCode}</strong> •{' '}
                <span className={`status ${employee.employmentStatus === 'ACTIVE' ? 'active' : ''}`}>
                  {employee.employmentStatus}
                </span>
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            {isHrOrAdmin && !editingEmployee && (
              <>
                <button type="button" className="secondary-btn" onClick={() => onStartEdit(employee.id)}>
                  ✏️ Edit Profile
                </button>
                <button
                  type="button"
                  className="status-toggle-btn"
                  onClick={() => onToggleStatus(employee.id, employee.employmentStatus)}
                  disabled={loading}
                >
                  {employee.employmentStatus === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </button>
              </>
            )}
            <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>
        </div>

        <div className="profile-tabs" style={{ marginTop: 0, flexWrap: 'wrap' }}>
          <button type="button" className={`tab-btn ${tab === 'details' ? 'active' : ''}`} onClick={() => setTab('details')}>
            Profile Details
          </button>
          <button type="button" className={`tab-btn ${tab === 'documents' ? 'active' : ''}`} onClick={() => setTab('documents')}>
            Documents ({documents.length})
          </button>
          <button type="button" className={`tab-btn ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
            Audit History ({history.length})
          </button>
          {isHrOrAdmin && (
            <button type="button" className={`tab-btn ${tab === 'payslips' ? 'active' : ''}`} onClick={() => void loadEmployeePayslipsTab()}>
              Payslips
            </button>
          )}
        </div>

        {actionSuccess && <div className="success-message">{actionSuccess}</div>}
        {error && <div className="error-message">{error}</div>}

        {tab === 'details' && (
          <>
            {editingEmployee && editForm ? (
              <form onSubmit={onSaveEdit}>
                <div className="form-grid" style={{ marginBottom: '16px' }}>
                  <label>
                    First Name *
                    <input
                      required
                      value={editForm.firstName || ''}
                      onChange={e => onUpdateEditField('firstName', e.target.value)}
                    />
                  </label>
                  <label>
                    Middle Name
                    <input
                      value={editForm.middleName || ''}
                      onChange={e => onUpdateEditField('middleName', e.target.value)}
                    />
                  </label>
                  <label>
                    Last Name *
                    <input
                      required
                      value={editForm.lastName || ''}
                      onChange={e => onUpdateEditField('lastName', e.target.value)}
                    />
                  </label>
                  <label>
                    Designation *
                    <input
                      required
                      value={editForm.designation || ''}
                      onChange={e => onUpdateEditField('designation', e.target.value)}
                    />
                  </label>
                  <label>
                    Work Email
                    <input
                      type="email"
                      value={editForm.workEmail || ''}
                      onChange={e => onUpdateEditField('workEmail', e.target.value)}
                    />
                  </label>
                  <label>
                    Personal Email
                    <input
                      type="email"
                      value={editForm.personalEmail || ''}
                      onChange={e => onUpdateEditField('personalEmail', e.target.value)}
                    />
                  </label>
                  <label>
                    Phone
                    <input
                      value={editForm.phone || ''}
                      onChange={e => onUpdateEditField('phone', e.target.value)}
                    />
                  </label>
                  <label>
                    Employment Type
                    <select
                      value={editForm.employmentType || 'FULL_TIME'}
                      onChange={e => onUpdateEditField('employmentType', e.target.value)}
                    >
                      <option value="FULL_TIME">Full Time</option>
                      <option value="PART_TIME">Part Time</option>
                      <option value="CONTRACT">Contract</option>
                      <option value="INTERN">Intern</option>
                    </select>
                  </label>
                  <label>
                    Branch
                    <select
                      value={editForm.branchId || ''}
                      onChange={e => onUpdateEditField('branchId', e.target.value)}
                    >
                      <option value="">Select Branch</option>
                      {branches.map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Department
                    <select
                      value={editForm.departmentId || ''}
                      onChange={e => onUpdateEditField('departmentId', e.target.value)}
                    >
                      <option value="">Select Department</option>
                      {editDepartments.map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Date of Birth
                    <input
                      type="date"
                      value={editForm.dateOfBirth || ''}
                      onChange={e => onUpdateEditField('dateOfBirth', e.target.value)}
                    />
                  </label>
                  <label>
                    Gender
                    <select
                      value={editForm.gender || ''}
                      onChange={e => onUpdateEditField('gender', e.target.value)}
                    >
                      <option value="">Not specified</option>
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </label>
                  <label>
                    Probation End Date
                    <input
                      type="date"
                      value={editForm.probationEndDate || ''}
                      onChange={e => onUpdateEditField('probationEndDate', e.target.value)}
                    />
                  </label>
                  <label>
                    Address
                    <input
                      value={editForm.address || ''}
                      onChange={e => onUpdateEditField('address', e.target.value)}
                    />
                  </label>
                  <label>
                    Emergency Contact Name
                    <input
                      value={editForm.emergencyContactName || ''}
                      onChange={e => onUpdateEditField('emergencyContactName', e.target.value)}
                    />
                  </label>
                  <label>
                    Emergency Relation
                    <input
                      value={editForm.emergencyContactRelation || ''}
                      onChange={e => onUpdateEditField('emergencyContactRelation', e.target.value)}
                    />
                  </label>
                  <label>
                    Emergency Phone
                    <input
                      value={editForm.emergencyContactPhone || ''}
                      onChange={e => onUpdateEditField('emergencyContactPhone', e.target.value)}
                    />
                  </label>
                </div>
                <div className="modal-actions">
                  <button type="button" className="secondary-btn" onClick={onCancelEdit}>
                    Cancel
                  </button>
                  <button type="submit" className="primary-btn" disabled={loading}>
                    {loading ? 'Saving...' : 'Save Employee Profile'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="detail-info-grid">
                <div className="detail-info-card">
                  <h4>Employment &amp; Organization</h4>
                  <dl className="detail-dl">
                    <div><dt>Employee Code</dt><dd>{employee.employeeCode}</dd></div>
                    <div><dt>Designation</dt><dd>{employee.designation}</dd></div>
                    <div><dt>Branch</dt><dd>{employee.branchName || '—'}</dd></div>
                    <div><dt>Department</dt><dd>{employee.departmentName || '—'}</dd></div>
                    <div><dt>Employment Type</dt><dd>{employee.employmentType}</dd></div>
                    <div><dt>Joining Date</dt><dd>{formatDate(employee.joiningDate)}</dd></div>
                    <div><dt>Probation End</dt><dd>{formatDate(employee.probationEndDate)}</dd></div>
                    <div><dt>Reporting Manager</dt><dd>{employee.reportingManagerName || '—'}</dd></div>
                  </dl>
                </div>
                <div className="detail-info-card">
                  <h4>Contact &amp; Identity</h4>
                  <dl className="detail-dl">
                    <div><dt>Work Email</dt><dd>{employee.workEmail || '—'}</dd></div>
                    <div><dt>Personal Email</dt><dd>{employee.personalEmail || '—'}</dd></div>
                    <div><dt>Phone</dt><dd>{employee.phone || '—'}</dd></div>
                    <div><dt>Address</dt><dd>{employee.address || '—'}</dd></div>
                    <div><dt>DOB / Gender</dt><dd>{formatDate(employee.dateOfBirth)} / {employee.gender || '—'}</dd></div>
                    <div><dt>PAN / Aadhaar</dt><dd>{employee.panNumberMasked || '—'} / {employee.aadhaarNumberMasked || '—'}</dd></div>
                    <div>
                      <dt>Emergency Contact</dt>
                      <dd>
                        {employee.emergencyContactName
                          ? `${employee.emergencyContactName} (${employee.emergencyContactRelation || '—'}) • ${employee.emergencyContactPhone || '—'}`
                          : '—'}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            )}
          </>
        )}

        {tab === 'documents' && (
          <div>
            {isHrOrAdmin && (
              <form className="document-upload-bar" onSubmit={onUploadDocument}>
                <select value={uploadDocType} onChange={e => onUploadDocTypeChange(e.target.value)}>
                  <option value="RESUME">Resume / CV</option>
                  <option value="ID_PROOF">Government ID</option>
                  <option value="OFFER_LETTER">Offer Letter</option>
                  <option value="OTHER">Other</option>
                </select>
                <input type="file" onChange={e => onUploadFileChange(e.target.files?.[0] || null)} />
                <button type="submit" className="primary-btn" disabled={docLoading}>
                  {docLoading ? 'Uploading...' : 'Upload Document'}
                </button>
              </form>
            )}
            {documents.length === 0 ? (
              <div className="empty-tab-state">No documents uploaded for this employee yet.</div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>FILE NAME</th>
                      <th>CATEGORY</th>
                      <th>SIZE</th>
                      <th>UPLOADED</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {documents.map(doc => (
                      <tr key={doc.id}>
                        <td><strong>{doc.fileName}</strong></td>
                        <td><span className="badge badge-system">{doc.documentType}</span></td>
                        <td>{Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB</td>
                        <td>{formatDate(doc.createdAt)}</td>
                        <td>
                          <button
                            type="button"
                            className="action-link-btn"
                            onClick={() => onDownloadDocument(doc.id, doc.fileName)}
                          >
                            Download
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'history' && (
          <div>
            {history.length === 0 ? (
              <div className="empty-tab-state">No audit history entries found.</div>
            ) : (
              <div className="timeline-list">
                {history.map(entry => (
                  <div className="timeline-item" key={entry.id}>
                    <div className="timeline-badge" />
                    <div className="timeline-content">
                      <div className="timeline-header">
                        <strong>{entry.action}</strong>
                        <small>{new Date(entry.createdAt).toLocaleString()}</small>
                      </div>
                      <p style={{ margin: 0, fontSize: '13px', color: '#475569' }}>
                        {entry.fieldName ? `${entry.fieldName}: ${entry.oldValue || '—'} → ${entry.newValue || '—'}` : entry.details || 'Record updated'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'payslips' && (
          <div>
            {payslipsError && <div className="error-message">{payslipsError}</div>}
            {payslipsLoading ? (
              <div className="loading-state">Loading employee payslips...</div>
            ) : payslips.length === 0 ? (
              <div className="empty-tab-state">No payslips found for this employee.</div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>PAYSLIP #</th>
                      <th>PERIOD</th>
                      <th>GROSS</th>
                      <th>DEDUCTIONS</th>
                      <th>NET</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payslips.map(p => (
                      <tr key={p.id}>
                        <td><strong>{p.payslipNumber}</strong></td>
                        <td>{getMonthName(p.month)} {p.year}</td>
                        <td>{formatCurrency(p.grossSalary)}</td>
                        <td>{formatCurrency(p.totalDeductions)}</td>
                        <td><strong>{formatCurrency(p.netSalary)}</strong></td>
                        <td><span className="badge badge-active">{p.paymentStatus}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
