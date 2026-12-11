import React, { useEffect, useState } from 'react';

interface PayrollAdjustment {
  id: string;
  employeeId: string;
  adjustmentType: string;
  amount: number;
  reason: string;
  status: string;
}

export default function PayrollAdjustmentsPage() {
  const [items, setItems] = useState<PayrollAdjustment[]>([]);

  const load = async () => {
    const res = await fetch('/api/v1/payroll/adjustments');
    const json = await res.json();
    setItems(json?.data ?? []);
  };

  useEffect(() => { load(); }, []);

  const handleApprove = async (id: string) => {
    await fetch(`/api/v1/payroll/adjustments/${id}/approve`, { method: 'PATCH' });
    load();
  };

  const handleReject = async (id: string) => {
    await fetch(`/api/v1/payroll/adjustments/${id}/reject`, { method: 'PATCH' });
    load();
  };

  return (
    <div style={{ padding: 24 }}>
      <h2>Payroll Adjustments</h2>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr><th align="left">Employee</th><th align="left">Type</th><th align="left">Amount</th><th align="left">Reason</th><th align="left">Status</th><th align="left">Actions</th></tr>
        </thead>
        <tbody>
          {items.map((a) => (
            <tr key={a.id}>
              <td>{a.employeeId}</td>
              <td>{a.adjustmentType}</td>
              <td>{a.amount}</td>
              <td>{a.reason}</td>
              <td>{a.status}</td>
              <td>
                {a.status === 'PENDING' && (
                  <>
                    <button onClick={() => handleApprove(a.id)}>Approve</button>{' '}
                    <button onClick={() => handleReject(a.id)}>Reject</button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
