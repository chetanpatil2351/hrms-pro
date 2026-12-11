import api from './api';

export interface HelpdeskTicketItem {
  id: string;
  employeeId: string;
  category: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  createdAt: string;
}

export const getEmployeeTickets = async (employeeId: string): Promise<HelpdeskTicketItem[]> => {
  const res = await api.get(`/ess/tickets/employee/${employeeId}`);
  return res.data?.data ?? [];
};

export const createTicket = async (payload: {
  employeeId: string;
  category: string;
  subject: string;
  description: string;
  priority?: string;
}): Promise<HelpdeskTicketItem> => {
  const res = await api.post('/ess/tickets', payload);
  return res.data?.data;
};
