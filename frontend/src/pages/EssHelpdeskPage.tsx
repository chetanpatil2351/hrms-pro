import React, { useEffect, useState } from 'react';

interface Ticket {
  id: string;
  employeeId: string;
  category: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
}

export default function EssHelpdeskPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);

  const load = async () => {
    const res = await fetch('/api/v1/ess/tickets');
    const json = await res.json();
    setTickets(json?.data ?? []);
  };

  useEffect(() => { load(); }, []);

  const handleResolve = async (id: string) => {
    await fetch(`/api/v1/ess/tickets/${id}/resolve`, { method: 'PATCH' });
    load();
  };

  return (
    <div style={{ padding: 24 }}>
      <h2>ESS Helpdesk Tickets</h2>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr><th align="left">Subject</th><th align="left">Category</th><th align="left">Priority</th><th align="left">Status</th><th align="left">Action</th></tr>
        </thead>
        <tbody>
          {tickets.map((t) => (
            <tr key={t.id}>
              <td>{t.subject}</td>
              <td>{t.category}</td>
              <td>{t.priority}</td>
              <td>{t.status}</td>
              <td>
                {t.status !== 'RESOLVED' && (
                  <button onClick={() => handleResolve(t.id)}>Resolve</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
