import React, { useEffect, useState } from 'react';

interface EmployeeOption {
  id: string;
  firstName: string;
  lastName: string;
  employeeCode?: string;
  email?: string;
}

interface EmployeeDocument {
  id: string;
  employeeId: string;
  documentType: string;
  fileName: string;
  filePath: string;
  mimeType: string;
  fileSizeBytes: number;
  createdAt: string;
  verified?: boolean;
  verificationStatus?: string;
}

const DOCUMENT_TYPES = [
  'ID_PROOF',
  'ADDRESS_PROOF',
  'OFFER_LETTER',
  'EXPERIENCE_LETTER',
  'EDUCATION_CERTIFICATE',
  'TAX_DOCUMENT',
  'OTHER',
];

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('accessToken') || localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export default function EmployeeDocumentsPage() {
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('me');
  const [documents, setDocuments] = useState<EmployeeDocument[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<EmployeeDocument | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState<string>('ID_PROOF');

  const [loading, setLoading] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const userRole = (localStorage.getItem('userRole') || 'EMPLOYEE').toUpperCase();
  const canManageAll = ['COMPANY_ADMIN', 'HR_MANAGER', 'SUPER_ADMIN'].includes(userRole);

  useEffect(() => {
    if (!canManageAll) return;
    const loadEmployees = async () => {
      try {
        const res = await fetch('/api/v1/employees', { headers: getAuthHeaders() });
        if (!res.ok) return;
        const json = await res.json();
        const list = json?.data?.content ?? json?.data ?? [];
        if (Array.isArray(list)) {
          setEmployees(list);
        }
      } catch {
        // Non-fatal: user can still view own documents
      }
    };
    loadEmployees();
  }, [canManageAll]);

  const loadDocuments = async (empId: string) => {
    setLoading(true);
    setError(null);
    try {
      const endpoint =
        empId === 'me'
          ? '/api/v1/employees/me/documents'
          : `/api/v1/employees/${empId}/documents`;
      const res = await fetch(endpoint, { headers: getAuthHeaders() });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || `Failed to load documents (${res.status})`);
      }
      setDocuments(Array.isArray(json?.data) ? json.data : []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load employee documents');
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments(selectedEmployeeId);
  }, [selectedEmployeeId]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a file to upload.');
      return;
    }
    setUploading(true);
    setError(null);
    setSuccess(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', documentType);

      const endpoint =
        selectedEmployeeId === 'me'
          ? '/api/v1/employees/me/documents/upload'
          : `/api/v1/employees/${selectedEmployeeId}/documents/upload`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: formData,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || `Upload failed (${res.status})`);
      }
      setSuccess('Document uploaded successfully.');
      setFile(null);
      await loadDocuments(selectedEmployeeId);
    } catch (err: any) {
      setError(err?.message || 'Failed to upload document');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: EmployeeDocument) => {
    setError(null);
    try {
      const endpoint =
        selectedEmployeeId === 'me'
          ? `/api/v1/employees/me/documents/${doc.id}/download`
          : `/api/v1/employees/${selectedEmployeeId}/documents/${doc.id}/download`;

      const res = await fetch(endpoint, { headers: getAuthHeaders() });
      if (!res.ok) {
        throw new Error(`Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName || 'document';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.message || 'Failed to download document');
    }
  };

  const handleVerify = async (doc: EmployeeDocument) => {
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(
        `/api/v1/employees/${doc.employeeId}/documents/${doc.id}/verify`,
        { method: 'PATCH', headers: getAuthHeaders() }
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.message || `Verify action not supported (${res.status})`);
      }
      setSuccess(`Document "${doc.fileName}" verified.`);
      await loadDocuments(selectedEmployeeId);
    } catch (err: any) {
      setError(err?.message || 'Failed to verify document');
    }
  };

  const handleDelete = async (doc: EmployeeDocument) => {
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(
        `/api/v1/employees/${doc.employeeId}/documents/${doc.id}`,
        { method: 'DELETE', headers: getAuthHeaders() }
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.message || `Delete action not supported (${res.status})`);
      }
      setSuccess(`Document "${doc.fileName}" deleted.`);
      if (selectedDoc?.id === doc.id) setSelectedDoc(null);
      await loadDocuments(selectedEmployeeId);
    } catch (err: any) {
      setError(err?.message || 'Failed to delete document');
    }
  };

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      <h2>Employee Documents</h2>

      {canManageAll && (
        <div style={{ marginBottom: 16 }}>
          <label htmlFor="employee-select" style={{ marginRight: 8, fontWeight: 600 }}>
            Employee:
          </label>
          <select
            id="employee-select"
            value={selectedEmployeeId}
            onChange={(e) => setSelectedEmployeeId(e.target.value)}
            style={{ padding: '6px 10px', minWidth: 260 }}
          >
            <option value="me">My Documents</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.firstName} {emp.lastName}
                {emp.employeeCode ? ` (${emp.employeeCode})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && (
        <div style={{ padding: 12, marginBottom: 16, background: '#fee2e2', color: '#991b1b', borderRadius: 6 }}>
          {error}
        </div>
      )}
      {success && (
        <div style={{ padding: 12, marginBottom: 16, background: '#dcfce7', color: '#166534', borderRadius: 6 }}>
          {success}
        </div>
      )}

      <form
        onSubmit={handleUpload}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'center',
          padding: 16,
          marginBottom: 20,
          border: '1px solid #e5e7eb',
          borderRadius: 8,
        }}
      >
        <select
          value={documentType}
          onChange={(e) => setDocumentType(e.target.value)}
          style={{ padding: '6px 10px' }}
        >
          {DOCUMENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t.replace(/_/g, ' ')}
            </option>
          ))}
        </select>

        <input
          type="file"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />

        <button type="submit" disabled={uploading || !file}>
          {uploading ? 'Uploading...' : 'Upload Document'}
        </button>
      </form>

      {loading ? (
        <p>Loading documents...</p>
      ) : documents.length === 0 ? (
        <p>No documents found for this employee.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
              <th align="left" style={{ padding: 8 }}>File Name</th>
              <th align="left" style={{ padding: 8 }}>Type</th>
              <th align="left" style={{ padding: 8 }}>Size</th>
              <th align="left" style={{ padding: 8 }}>Status</th>
              <th align="left" style={{ padding: 8 }}>Uploaded</th>
              <th align="left" style={{ padding: 8 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((doc) => {
              const status =
                doc.verificationStatus ||
                (doc.verified ? 'VERIFIED' : 'PENDING_VERIFICATION');
              return (
                <tr key={doc.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: 8 }}>
                    <button
                      type="button"
                      onClick={() => setSelectedDoc(doc)}
                      style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', padding: 0 }}
                    >
                      {doc.fileName}
                    </button>
                  </td>
                  <td style={{ padding: 8 }}>{doc.documentType}</td>
                  <td style={{ padding: 8 }}>{formatBytes(doc.fileSizeBytes)}</td>
                  <td style={{ padding: 8 }}>{status}</td>
                  <td style={{ padding: 8 }}>
                    {doc.createdAt ? new Date(doc.createdAt).toLocaleDateString() : '-'}
                  </td>
                  <td style={{ padding: 8, display: 'flex', gap: 8 }}>
                    <button type="button" onClick={() => handleDownload(doc)}>
                      Download
                    </button>
                    {canManageAll && (
                      <>
                        <button type="button" onClick={() => handleVerify(doc)}>
                          Verify
                        </button>
                        <button type="button" onClick={() => handleDelete(doc)}>
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {selectedDoc && (
        <div
          style={{
            marginTop: 20,
            padding: 16,
            border: '1px solid #e5e7eb',
            borderRadius: 8,
            background: '#f9fafb',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>Document Details</h3>
            <button type="button" onClick={() => setSelectedDoc(null)}>
              Close
            </button>
          </div>
          <p><strong>ID:</strong> {selectedDoc.id}</p>
          <p><strong>File Name:</strong> {selectedDoc.fileName}</p>
          <p><strong>Document Type:</strong> {selectedDoc.documentType}</p>
          <p><strong>MIME Type:</strong> {selectedDoc.mimeType}</p>
          <p><strong>File Size:</strong> {formatBytes(selectedDoc.fileSizeBytes)}</p>
          <p><strong>Uploaded At:</strong> {selectedDoc.createdAt ? new Date(selectedDoc.createdAt).toLocaleString() : '-'}</p>
        </div>
      )}
    </div>
  );
}
