import React, { useEffect, useState } from 'react';

interface Announcement {
  id: string;
  title: string;
  content: string;
  priority: string;
  publishedAt: string;
}

export default function AnnouncementsPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState('NORMAL');

  const load = async () => {
    const res = await fetch('/api/v1/announcements');
    const json = await res.json();
    setItems(json?.data ?? []);
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    await fetch('/api/v1/announcements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content, priority }),
    });
    setTitle('');
    setContent('');
    load();
  };

  const handleDeactivate = async (id: string) => {
    await fetch(`/api/v1/announcements/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div style={{ padding: 24 }}>
      <h2>Announcements</h2>
      <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 480, marginBottom: 16 }}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" />
        <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Content" rows={3} />
        <select value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="LOW">Low</option>
          <option value="NORMAL">Normal</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>
        <button type="submit">Publish Announcement</button>
      </form>
      <div>
        {items.map((a) => (
          <div key={a.id} style={{ border: '1px solid #e2e8f0', padding: 12, marginBottom: 8, borderRadius: 6 }}>
            <strong>[{a.priority}] {a.title}</strong>
            <p>{a.content}</p>
            <button onClick={() => handleDeactivate(a.id)}>Deactivate</button>
          </div>
        ))}
      </div>
    </div>
  );
}
