import React, { useEffect, useState } from 'react';

interface SubscriptionInvoice {
  id: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  status: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  paidAt?: string;
}

export default function SubscriptionInvoicesPage() {
  const [invoices, setInvoices] = useState<SubscriptionInvoice[]>([]);
  const [loading, setLoading] = useState(true);

  const loadInvoices = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/subscriptions/invoices');
      const json = await res.json();
      setInvoices(json?.data ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices();
  }, []);

  const handleMarkPaid = async (id: string) => {
    await fetch(`/api/v1/subscriptions/invoices/${id}/pay`, { method: 'PATCH' });
    loadInvoices();
  };

  return (
    <div style={{ padding: 24 }}>
      <h2>Subscription Invoices</h2>
      {loading ? (
        <p>Loading...</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th align="left">Invoice #</th>
              <th align="left">Period</th>
              <th align="left">Amount</th>
              <th align="left">Status</th>
              <th align="left">Action</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td>{inv.invoiceNumber}</td>
                <td>{inv.billingPeriodStart} to {inv.billingPeriodEnd}</td>
                <td>{inv.currency} {inv.amount}</td>
                <td>{inv.status}</td>
                <td>
                  {inv.status === 'PENDING' ? (
                    <button onClick={() => handleMarkPaid(inv.id)}>Mark Paid</button>
                  ) : (
                    <span>{inv.paidAt ?? '-'}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
