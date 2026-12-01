import { useEffect, useState } from 'react';
import { downloadPayslip, getMyPayslips, getPayslipById, type PayslipDto } from '../../services/payrollService';
import { formatCurrency, formatDate, getMonthName } from '../../payroll/payrollUtils';

interface ParsedPayslipLineItem {
  componentName?: string;
  componentCode?: string;
  type?: string;
  amount?: number;
}

function parsePayslipLineItems(json?: string): ParsedPayslipLineItem[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json) as unknown;
    if (Array.isArray(parsed)) return parsed as ParsedPayslipLineItem[];
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { lineItems?: unknown[] }).lineItems)) {
      return (parsed as { lineItems: ParsedPayslipLineItem[] }).lineItems;
    }
  } catch {
    // ignore malformed JSON
  }
  return [];
}

export default function MyPayslip() {
  const [payslips, setPayslips] = useState<PayslipDto[]>([]);
  const [selectedPayslip, setSelectedPayslip] = useState<PayslipDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function loadPayslips() {
    setLoading(true);
    setError('');
    try {
      const res = await getMyPayslips();
      if (!res.success) throw new Error(res.message || 'Unable to load payslips');
      setPayslips(res.data || []);
    } catch (err) {
      setPayslips([]);
      setError(
        err instanceof Error
          ? err.message
          : 'No payslips available for this account.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPayslips();
  }, []);

  async function openDetail(id: string) {
    setDetailLoading(true);
    setError('');
    try {
      const res = await getPayslipById(id);
      if (!res.success || !res.data) throw new Error(res.message || 'Unable to open payslip');
      setSelectedPayslip(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load payslip details');
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleDownloadPdf(p: PayslipDto) {
    setDownloadingId(p.id);
    setError('');
    try {
      await downloadPayslip(p.employeeId, p.payrollPeriodId, `payslip_${p.payslipNumber}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download payslip PDF');
    } finally {
      setDownloadingId(null);
    }
  }

  const lineItems = parsePayslipLineItems(selectedPayslip?.payslipDataJson);

  return (
    <section className="table-card">
      <div className="table-header">
        <div>
          <h3>My Payslips</h3>
          <p>View and print your finalized monthly payslips generated from payroll runs.</p>
        </div>
        <button type="button" className="secondary-btn" onClick={() => void loadPayslips()} disabled={loading}>
          ↻ Refresh
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {loading ? (
        <div className="loading-state">Loading your payslips...</div>
      ) : payslips.length === 0 ? (
        <div className="empty-state">
          <h3>No Payslips Issued Yet</h3>
          <p>Payslips appear here automatically after HR/Finance finalizes a monthly payroll period.</p>
        </div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>PAYSLIP #</th>
                <th>PERIOD</th>
                <th>GROSS SALARY</th>
                <th>DEDUCTIONS</th>
                <th>NET PAY</th>
                <th>STATUS</th>
                <th>ISSUE DATE</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {payslips.map(p => (
                <tr key={p.id}>
                  <td><strong>{p.payslipNumber}</strong></td>
                  <td>{getMonthName(p.month)} {p.year}</td>
                  <td>{formatCurrency(p.grossSalary)}</td>
                  <td>{formatCurrency(p.totalDeductions)}</td>
                  <td><strong>{formatCurrency(p.netSalary)}</strong></td>
                  <td><span className="badge badge-active">{p.paymentStatus}</span></td>
                  <td>{formatDate(p.issueDate)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="action-link-btn"
                        onClick={() => void openDetail(p.id)}
                        disabled={detailLoading}
                      >
                        View
                      </button>
                      <button
                        type="button"
                        className="action-link-btn"
                        onClick={() => void handleDownloadPdf(p)}
                        disabled={downloadingId === p.id}
                      >
                        {downloadingId === p.id ? 'Downloading...' : '⬇️ PDF'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedPayslip && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Payslip Details">
          <div className="employee-modal">
            <div className="modal-header">
              <div>
                <h2>
                  Payslip — {getMonthName(selectedPayslip.month)} {selectedPayslip.year}
                </h2>
                <p>
                  {selectedPayslip.payslipNumber} • {selectedPayslip.employeeName || 'Employee'} (
                  {selectedPayslip.employeeCode || '—'})
                </p>
              </div>
              <button type="button" className="close-btn" onClick={() => setSelectedPayslip(null)} aria-label="Close">
                ×
              </button>
            </div>

            <div className="stats-grid" style={{ marginBottom: '18px' }}>
              <div className="stat-card">
                <span>Gross Salary</span>
                <h2 style={{ fontSize: '20px' }}>{formatCurrency(selectedPayslip.grossSalary)}</h2>
              </div>
              <div className="stat-card">
                <span>Total Deductions</span>
                <h2 style={{ fontSize: '20px' }}>{formatCurrency(selectedPayslip.totalDeductions)}</h2>
              </div>
              <div className="stat-card">
                <span>Net Take-Home</span>
                <h2 style={{ fontSize: '20px', color: '#16834c' }}>{formatCurrency(selectedPayslip.netSalary)}</h2>
              </div>
            </div>

            {lineItems.length > 0 && (
              <div className="table-scroll" style={{ marginBottom: '18px' }}>
                <table>
                  <thead>
                    <tr>
                      <th>COMPONENT</th>
                      <th>CODE</th>
                      <th>TYPE</th>
                      <th>AMOUNT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineItems.map((item, idx) => (
                      <tr key={`${item.componentCode || idx}-${idx}`}>
                        <td>{item.componentName || 'Component'}</td>
                        <td>{item.componentCode || '—'}</td>
                        <td>{item.type || '—'}</td>
                        <td>{formatCurrency(item.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="modal-actions">
              <button type="button" className="secondary-btn" onClick={() => setSelectedPayslip(null)}>
                Close
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => void handleDownloadPdf(selectedPayslip)}
                disabled={downloadingId === selectedPayslip.id}
              >
                {downloadingId === selectedPayslip.id ? 'Downloading...' : '⬇️ Download PDF'}
              </button>
              <button type="button" className="primary-btn" onClick={() => window.print()}>
                🖨️ Print Payslip
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
