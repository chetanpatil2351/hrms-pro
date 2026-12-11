import api from './api';

export interface HolidayItem {
  id: string;
  name: string;
  holidayDate: string;
  isOptional: boolean;
  description?: string;
}

export const getHolidays = async (year?: number): Promise<HolidayItem[]> => {
  const res = await api.get('/holidays', {
    params: year ? { year } : undefined,
  });
  const data = res.data?.data;
  if (Array.isArray(data?.content)) return data.content;
  if (Array.isArray(data)) return data;
  return [];
};
