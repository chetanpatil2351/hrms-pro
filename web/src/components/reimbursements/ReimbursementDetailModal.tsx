import React, { useEffect, useState } from 'react';
import {
  fetchReimbursementReceiptBlob,
  getReimbursementById,
  uploadReimbursementReceipt,
  type ReimbursementResponseDto,
} from '../../services/reimbursementService';
import { formatCurrency, formatDate } from '../../payroll/payrollUtils';
import '../expenses/expenses.css';

interface ReimbursementDetailModalProps {
  reimbursementId: string | null;
  onClose: () => void;
  onUpdated?: () => void;
  canUploadReceipt?: boolean;
}

export const ReimbursementDetailModal: React.FC<ReimbursementDetailModalProps> = ({
  reimbursementId,
  onClose,
  onUpdated,
  canUploadReceipt = false,
}) => {
  const [item, setItem] = useState<ReimbursementResponseDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewType, setPreviewType] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!reimbursementId) return;
    let active = true;
    setLoading(true);
    setError(null);
    setPreviewUrl(null);

    getReimbursementById(reimbursementId)
      .then((res) => {
        if (active && res.success && res.data) {
          setItem(res.data);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load reimbursement details');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reimbursementId]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!reimbursementId) return null;

  const handleLoadReceipt = async () => {
    if (!item) return;
    try {
      setError(null);
      const { blobUrl, contentType } = await fetchReimbursementReceiptBlob(item.id);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(blobUrl);
      setPreviewType(contentType);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load receipt');
    }
  };

  const handleUploadNewReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !item) return;
    try {
      setUploading(true);
      setError(null);
      const res = await uploadReimbursementReceipt(item.id, file);
      if (res.success && res.data) {
        setItem(res.data);
        onUpdated?.();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Receipt upload failed');
    } finally {
      setUploading(false);
    }
  };

  const canModifyReceipt =
    canUploadReceipt &&
    item &&
    (item.status === 'SUBMITTED' || item.status === 'PENDING_APPROVAL');

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Reimbursement Details">
      <div className="modal-content" style={{ maxWidth: '640px', width: '95%', maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ margin: 0 }}>Reimbursement Details</h3>
          <button type="button" className="secondary-btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        {loading && <div className="loading-state">Loading details...</div>}
        {error && <div className="error-banner" role="alert">{error}</div>}

        {item && !loading && (
          <div style={{ display: 'grid', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className="detail-info-card">
                <div style={{ fontSize: '12px', color: '#64748b' }}>Employee</div>
                <strong>{item.employeeName || item.employeeCode || item.employeeId}</strong>
              </div>
              <div className="detail-info-card">
                <div style={{ fontSize: '12px', color: '#64748b' }}>Amount &amp; Status</div>
                <strong>{formatCurrency(item.amount)}</strong>{' '}
                <span className="status-badge" style={{ marginLeft: '6px' }}>{item.status}</span>
              </div>
              <div className="detail-info-card">
                <div style={{ fontSize: '12px', color: '#64748b' }}>Category</div>
                <strong>{item.category}</strong>
              </div>
              <div className="detail-info-card">
                <div style={{ fontSize: '12px', color: '#64748b' }}>Expense Date</div>
                <strong>{formatDate(item.expenseDate)}</strong>
              </div>
            </div>

            <div className="detail-info-card">
              <div style={{ fontSize: '12px', color: '#64748b' }}>Description</div>
              <div>{item.description}</div>
              {item.notes && (
                <>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '8px' }}>Notes</div>
                  <div>{item.notes}</div>
                </>
              )}
              {item.rejectionReason && (
                <>
                  <div style={{ fontSize: '12px', color: '#dc2626', marginTop: '8px' }}>Rejection Reason</div>
                  <div style={{ color: '#b91c1c' }}>{item.rejectionReason}</div>
                </>
              )}
              {item.paidAt && (
                <div style={{ fontSize: '12px', color: '#059669', marginTop: '8px' }}>
                  Paid in Payroll on {formatDate(item.paidAt)}
                </div>
              )}
            </div>

            <div className="detail-info-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>Receipt Attachment</div>
                  <strong>{item.hasReceipt ? item.receiptFileName || 'Attached Receipt' : 'No receipt attached'}</strong>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  {item.hasReceipt && (
                    <button type="button" className="secondary-btn btn-sm" onClick={handleLoadReceipt}>
                      Preview Receipt
                    </button>
                  )}
                  {canModifyReceipt && (
                    <label className="secondary-btn btn-sm" style={{ cursor: 'pointer' }}>
                      {uploading ? 'Uploading...' : item.hasReceipt ? 'Replace Receipt' : 'Upload Receipt'}
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        style={{ display: 'none' }}
                        onChange={handleUploadNewReceipt}
                        disabled={uploading}
                      />
                    </label>
                  )}
                </div>
              </div>

              {previewUrl && (
                <div style={{ marginTop: '12px' }}>
                  {previewType.includes('pdf') ? (
                    <iframe
                      src={previewUrl}
                      title="Receipt PDF Preview"
                      style={{ width: '100%', height: '320px', border: '1px solid #e2e8f0', borderRadius: '6px' }}
                    />
                  ) : (
                    <img
                      src={previewUrl}
                      alt="Receipt Preview"
                      style={{ maxWidth: '100%', maxHeight: '320px', borderRadius: '6px', border: '1px solid #e2e8f0' }}
                    />
                  )}
                  <div style={{ marginTop: '6px' }}>
                    <a
                      href={previewUrl}
                      download={item.receiptFileName || 'receipt'}
                      className="action-link-btn"
                    >
                      Download Receipt
                    </a>
                  </div>
                </div>
              )}
            </div>

            <div className="detail-info-card">
              <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '8px' }}>Approval &amp; Audit History</div>
              {!item.approvalHistory || item.approvalHistory.length === 0 ? (
                <div style={{ fontSize: '13px', color: '#64748b' }}>No history entries recorded.</div>
              ) : (
                <ul style={{ margin: 0, paddingLeft: '18px', display: 'grid', gap: '6px' }}>
                  {item.approvalHistory.map((h) => (
                    <li key={h.id} style={{ fontSize: '13px' }}>
                      <strong>{h.toStatus}</strong>
                      {h.fromStatus ? ` (from ${h.fromStatus})` : ''} — {h.actorName || 'System'} on{' '}
                      {formatDate(h.createdAt)}
                      {h.comments ? `: "${h.comments}"` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
