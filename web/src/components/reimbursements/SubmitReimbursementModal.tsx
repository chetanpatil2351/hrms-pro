import React, { useState } from 'react';
import {
  submitReimbursement,
  type ReimbursementCategory,
} from '../../services/reimbursementService';
import '../expenses/expenses.css';

interface SubmitReimbursementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const CATEGORIES: ReimbursementCategory[] = [
  'TRAVEL',
  'MEALS',
  'SUPPLIES',
  'ACCOMMODATION',
  'COMMUNICATION',
  'TRAINING',
  'OTHER',
];

const MAX_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'webp'];

export const SubmitReimbursementModal: React.FC<SubmitReimbursementModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ReimbursementCategory>('TRAVEL');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [submitForApproval, setSubmitForApproval] = useState(true);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setReceiptFile(null);
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setError('Invalid file type. Allowed: PDF, JPG, JPEG, PNG, WEBP.');
      setReceiptFile(null);
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError('File size exceeds the 5 MB limit.');
      setReceiptFile(null);
      return;
    }
    setError(null);
    setReceiptFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }
    if (!expenseDate) {
      setError('Expense date is required.');
      return;
    }
    if (expenseDate > new Date().toISOString().split('T')[0]) {
      setError('Expense date cannot be in the future.');
      return;
    }
    if (!description.trim()) {
      setError('Description is required.');
      return;
    }

    try {
      setSubmitting(true);
      await submitReimbursement(
        {
          amount: parsedAmount,
          category,
          expenseDate,
          description: description.trim(),
          notes: notes.trim() || undefined,
          submitForApproval,
        },
        receiptFile
      );
      setAmount('');
      setDescription('');
      setNotes('');
      setReceiptFile(null);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit reimbursement');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Submit Reimbursement">
      <div className="modal-content" style={{ maxWidth: '520px', width: '95%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ margin: 0 }}>Submit Reimbursement Request</h3>
          <button type="button" className="secondary-btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        {error && <div className="error-banner" role="alert">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="form-group">
              <label htmlFor="reimb-amount">Amount *</label>
              <input
                id="reimb-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="reimb-category">Category *</label>
              <select
                id="reimb-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ReimbursementCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="reimb-date">Expense Date *</label>
            <input
              id="reimb-date"
              type="date"
              max={new Date().toISOString().split('T')[0]}
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reimb-description">Description *</label>
            <input
              id="reimb-description"
              type="text"
              maxLength={500}
              required
              placeholder="e.g., Client travel cab fare"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reimb-notes">Notes (optional)</label>
            <textarea
              id="reimb-notes"
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reimb-receipt">Receipt / Invoice (PDF, JPG, PNG, WEBP, max 5 MB)</label>
            <input
              id="reimb-receipt"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={handleFileChange}
            />
            {receiptFile && (
              <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
                Selected: {receiptFile.name} ({Math.round(receiptFile.size / 1024)} KB)
              </div>
            )}
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
            <input
              type="checkbox"
              checked={submitForApproval}
              onChange={(e) => setSubmitForApproval(e.target.checked)}
            />
            Send immediately for approval (PENDING_APPROVAL)
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary-btn" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Reimbursement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
