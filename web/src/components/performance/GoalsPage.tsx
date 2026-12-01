import React, { useEffect, useState } from 'react';
import { fetchGoals, createGoal, updateGoal } from '../../services/performanceService';
import type { GoalResponse, GoalCreateRequest, GoalUpdateRequest } from './types';

interface GoalFormState {
  employeeId: string;
  title: string;
  description: string;
  targetValue: string;
  currentValue: string;
  status: string;
}

const EMPTY_FORM: GoalFormState = {
  employeeId: '',
  title: '',
  description: '',
  targetValue: '',
  currentValue: '',
  status: 'ACTIVE',
};

const GoalsPage: React.FC = () => {
  const [goals, setGoals] = useState<GoalResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalResponse | null>(null);
  const [form, setForm] = useState<GoalFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const loadGoals = async () => {
    try {
      setError(null);
      const data = await fetchGoals();
      setGoals(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load goals');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGoals();
  }, []);

  const openModal = (goal?: GoalResponse) => {
    setError(null);
    setSuccessMsg(null);
    if (goal) {
      setEditingGoal(goal);
      setForm({
        employeeId: goal.employeeId || '',
        title: goal.title || '',
        description: goal.description || '',
        targetValue: goal.targetValue != null ? String(goal.targetValue) : '',
        currentValue: goal.currentValue != null ? String(goal.currentValue) : '',
        status: goal.status || 'ACTIVE',
      });
    } else {
      setEditingGoal(null);
      setForm(EMPTY_FORM);
    }
    setModalVisible(true);
  };

  const handleCancel = () => {
    setModalVisible(false);
    setEditingGoal(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Goal title is required');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const targetNum = form.targetValue !== '' ? Number(form.targetValue) : undefined;
      const currentNum = form.currentValue !== '' ? Number(form.currentValue) : undefined;

      if (editingGoal) {
        const payload: GoalUpdateRequest = {
          id: editingGoal.id,
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          targetValue: targetNum,
          currentValue: currentNum,
        };
        await updateGoal(editingGoal.id, payload);
        setSuccessMsg('Goal updated');
      } else {
        const payload: GoalCreateRequest = {
          employeeId: form.employeeId.trim(),
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          targetValue: targetNum,
        };
        await createGoal(payload);
        setSuccessMsg('Goal created');
      }
      await loadGoals();
      handleCancel();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="loading-state">Loading goals...</div>;
  }

  return (
    <div className="section-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ margin: 0 }}>Performance Goals</h2>
        <button type="button" className="primary-btn" onClick={() => openModal()}>
          New Goal
        </button>
      </div>

      {error && <div className="error-banner" role="alert">{error}</div>}
      {successMsg && <div className="success-banner" role="status">{successMsg}</div>}

      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Target</th>
              <th>Current</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {goals.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', color: '#64748b' }}>
                  No performance goals found.
                </td>
              </tr>
            ) : (
              goals.map((goal) => (
                <tr key={goal.id}>
                  <td>{goal.title}</td>
                  <td>{goal.targetValue ?? '-'}</td>
                  <td>{goal.currentValue ?? '-'}</td>
                  <td>
                    <span className="status-badge">{goal.status}</span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="secondary-btn btn-sm"
                      onClick={() => openModal(goal)}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalVisible && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={editingGoal ? 'Edit Goal' : 'Create Goal'}>
          <div className="modal-content">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0 }}>{editingGoal ? 'Edit Goal' : 'Create Goal'}</h3>
              <button type="button" className="secondary-btn btn-sm" onClick={handleCancel}>
                Close
              </button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px' }}>
              {!editingGoal && (
                <div className="form-group">
                  <label htmlFor="goal-employee-id">Employee ID (optional for self)</label>
                  <input
                    id="goal-employee-id"
                    type="text"
                    value={form.employeeId}
                    onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                  />
                </div>
              )}
              <div className="form-group">
                <label htmlFor="goal-title">Title *</label>
                <input
                  id="goal-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label htmlFor="goal-description">Description</label>
                <textarea
                  id="goal-description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label htmlFor="goal-target">Target Value</label>
                <input
                  id="goal-target"
                  type="number"
                  step="any"
                  value={form.targetValue}
                  onChange={(e) => setForm({ ...form, targetValue: e.target.value })}
                />
              </div>
              {editingGoal && (
                <div className="form-group">
                  <label htmlFor="goal-current">Current Value</label>
                  <input
                    id="goal-current"
                    type="number"
                    step="any"
                    value={form.currentValue}
                    onChange={(e) => setForm({ ...form, currentValue: e.target.value })}
                  />
                </div>
              )}
              <div className="form-group">
                <label htmlFor="goal-status">Status</label>
                <select
                  id="goal-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="DRAFT">Draft</option>
                  <option value="ACTIVE">Active</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="secondary-btn" onClick={handleCancel}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Submit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GoalsPage;
