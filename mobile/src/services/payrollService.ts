import { apiRequest, type ApiResponse } from './api';
import { downloadFile } from '../utils/downloadFile';

export interface PayslipDto {
  id: string;
  employeeId: string;
  employeeCode?: string;
  employeeName?: string;
  payrollPeriodId: string;
  year: number;
  month: number;
  payslipNumber: string;
  issueDate?: string;
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
  paymentStatus: string;
  payslipDataJson?: string;
}

export const getMyPayslips = async (): Promise<PayslipDto[]> => {
  const res = await apiRequest<ApiResponse<PayslipDto[]>>('/payroll/payslips/my-payslips');
  return res.data;
};

// Download payslip PDF for a specific employee and period
export const downloadPayslip = async (
  employeeId: string,
  periodId: string,
  fallbackFileName: string
): Promise<void> => {
  // Reuse generic downloadFile utility
  // The backend returns a PDF
  return downloadFile(`/payroll/payslip/${employeeId}/${periodId}`, fallbackFileName);
};
