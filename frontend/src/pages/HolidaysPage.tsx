import React, { useEffect, useState } from 'react';

interface Holiday {
  id: string;
  name: string;
  holidayDate: string;
  isOptional: boolean;
  description?: string;
}

export default function HolidaysPage() {
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [name, setName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [isOptional, setIsOptional] = useState(false);

  const load = async () => {
    const res = await fetch('/api/v1/holidays');
    const json = await res.json();
    setHolidays(json?.data ?? []);
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !holidayDate) return;
    await fetch('/api/v1/holidays', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, holidayDate, isOptional }),
    });
    setName('');
    setHolidayDate('');
    setIsOptional(false);
    load();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/v1/holidays/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div style={{ padding: 24 }}>
      <h2>Company Holidays</h2>
      <form onSubmit={handleCreate} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Holiday name" />
        <input type="date" value={holidayDate} onChange={(e) => setHolidayDate(e.target.value)} />
        <label>
          <input type="checkbox" checked={isOptional} onChange={(e) => setIsOptional(e.target.checked)} /> Optional
        </label>
        <button type="submit">Add Holiday</button>
      </form>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr><th align="left">Date</th><th align="left">Name</th><th align="left">Type</th><th align="left">Action</th></tr>
        </thead>
        <tbody>
          {holidays.map((h) => (
            <tr key={h.id}>
              <td>{h.holidayDate}</td>
              <td>{h.name}</td>
              <td>{h.isOptional ? 'Optional' : 'Mandatory'}</td>
              <td><button onClick={() => handleDelete(h.id)}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
