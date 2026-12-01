import React, { useEffect, useState } from 'react';
import {
  downloadMyDocument,
  getMyDocuments,
  uploadMyDocument,
  type EmployeeDocument,
} from '../../services/employeeService';
import { formatDate } from '../../payroll/payrollUtils';

const DOCUMENT_CATEGORIES = [
  'ID_PROOF',
  'ADDRESS_PROOF',
  'EDUCATION',
  'RESUME',
  'OFFER_LETTER',
  'CONTRACT',
  'OTHER',
];

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXT = ['pdf', 'jpg', 'jpeg', 'png'];

export const MyDocuments: React.FC = () => {
  const [documents, setDocuments] = useState<EmployeeDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [documentType, setDocumentType] = useState('ID_PROOF');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadDocuments() {
    setLoading(true);
    setError('');
    try {
      const res = await getMyDocuments();
      if (res.success && Array.isArray(res.data)) {
        setDocuments(res.data);
      } else {
        setDocuments([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your documents');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDocuments();
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXT.includes(ext)) {
      setError('Unsupported file type. Allowed: PDF, JPG, JPEG, PNG.');
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('File size exceeds the 5 MB limit.');
      setSelectedFile(null);
      return;
    }
    setError('');
    setSelectedFile(file);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please select a file to upload.');
      return;
    }
    setUploading(true);
    setError('');
    setSuccess('');
    try {
      const res = await uploadMyDocument(selectedFile, documentType);
      if (!res.success) {
        throw new Error(res.message || 'Document upload failed');
      }
      setSuccess(`Uploaded ${selectedFile.name} (${documentType}).`);
      setSelectedFile(null);
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload document');
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(doc: EmployeeDocument) {
    setDownloadingId(doc.id);
    setError('');
    try {
      await downloadMyDocument(doc.id, doc.fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download document');
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <section className="table-card">
      <div className="table-header">
        <div>
          <h3>My Documents</h3>
          <p>Upload personal, identity, and employment documents securely (PDF, JPG, PNG up to 5 MB).</p>
        </div>
        <button type="button" className="secondary-btn" onClick={() => void loadDocuments()} disabled={loading}>
          ↻ Refresh
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-banner" role="status">{success}</div>}

      <form
        onSubmit={(e) => void handleUpload(e)}
        style={{
          display: 'flex',
          gap: '12px',
          flexWrap: 'wrap',
          alignItems: 'end',
          marginBottom: '18px',
          padding: '14px',
          background: '#f8fafc',
          borderRadius: '8px',
          border: '1px solid #e2e8f0',
        }}
      >
        <div className="form-group">
          <label htmlFor="ess-doc-type">Document Category</label>
          <select
            id="ess-doc-type"
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value)}
          >
            {DOCUMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat.replace('_', ' ')}</option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="ess-doc-file">File (PDF, JPG, PNG)</label>
          <input
            id="ess-doc-file"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={handleFileChange}
          />
        </div>
        <button type="submit" className="primary-btn" disabled={uploading || !selectedFile}>
          {uploading ? 'Uploading...' : 'Upload Document'}
        </button>
      </form>

      {loading ? (
        <div className="loading-state">Loading your documents...</div>
      ) : documents.length === 0 ? (
        <div className="empty-state">
          <h3>No Documents Uploaded Yet</h3>
          <p>Use the form above to upload your ID proof, address proof, or certificates.</p>
        </div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>CATEGORY</th>
                <th>FILE NAME</th>
                <th>TYPE</th>
                <th>SIZE</th>
                <th>STATUS</th>
                <th>UPLOADED ON</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => (
                <tr key={doc.id}>
                  <td><strong>{doc.documentType}</strong></td>
                  <td>{doc.fileName}</td>
                  <td>{doc.mimeType}</td>
                  <td>{Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB</td>
                  <td><span className="badge badge-active">STORED</span></td>
                  <td>{formatDate(doc.createdAt)}</td>
                  <td>
                    <button
                      type="button"
                      className="action-link-btn"
                      onClick={() => void handleDownload(doc)}
                      disabled={downloadingId === doc.id}
                    >
                      {downloadingId === doc.id ? 'Downloading...' : '⬇️ Download'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
