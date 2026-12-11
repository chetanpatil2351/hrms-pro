import React, { useEffect, useState } from 'react';

interface SavedReport {
  id: string;
  name: string;
  reportType: string;
  scheduleCron?: string;
  lastRunAt?: string;
}

export default function SavedReportsPage() {
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [name, setName] = useState('');
  const [reportType, setReportType] = useState('PAYROLL_SUMMARY');
  const [loading, setLoading] = useState(true);

  const loadReports = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/reports/saved');
      const json = await res.json();
      setReports(json?.data ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await fetch('/api/v1/reports/saved', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, reportType, filtersJson: '{}' }),
    });
    setName('');
    loadReports();
  };

  const handleRun = async (id: string) => {
    await fetch(`/api/v1/reports/saved/${id}/run`, { method: 'POST' });
    loadReports();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/v1/reports/saved/${id}`, { method: 'DELETE' });
    loadReports();
  };

  return (
    <div style={{ padding: 24 }}>
      <h2>Saved Reports</h2>
      <form onSubmit={handleCreate} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Report name"
        />
        <select value={reportType} onChange={(e) => setReportType(e.target.value)}>
          <option value="PAYROLL_SUMMARY">Payroll Summary</option>
          <option value="ATTENDANCE_MONTHLY">Attendance Monthly</option>
          <option value="LEAVE_BALANCE">Leave Balance</option>
          <option value="EXPENSE_CLAIMS">Expense Claims</option>
        </select>
        <button type="submit">Save Report</button>
      </form>

      {loading ? (
        <p>Loading...</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th align="left">Name</th>
              <th align="left">Type</th>
              <th align="left">Last Run</th>
              <th align="left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {reports.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>{r.reportType}</td>
                <td>{r.lastRunAt ?? 'Never'}</td>
                <td>
                  <button onClick={() => handleRun(r.id)}>Run</button>{' '}
                  <button onClick={() => handleDelete(r.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
