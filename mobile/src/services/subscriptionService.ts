import { apiClient } from './api';

export interface SubscriptionInfo {
  id: string;
  planName: string;
  status: string;
  billingCycle?: string;
  currentPeriodEnd?: string;
}

export interface SubscriptionInvoiceItem {
  id: string;
  invoiceNumber?: string;
  amount: number;
  currency?: string;
  status: string;
  issuedAt?: string;
}

export async function getCurrentSubscription(): Promise<SubscriptionInfo> {
  const res = await apiClient.get('/billing/subscriptions/current');
  return res.data?.data ?? res.data;
}

export async function listSubscriptionInvoices(): Promise<SubscriptionInvoiceItem[]> {
  const res = await apiClient.get('/subscriptions/invoices');
  const data = res.data?.data;
  return Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
}
