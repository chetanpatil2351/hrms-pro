import { apiRequest, type ApiResponse } from './api';

// ─── DTOs ────────────────────────────────────────────────────────────────────

export interface GoalDto {
  id: string;
  employeeId: string;
  title: string;
  description?: string;
  targetValue?: number;
  currentValue?: number;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

export interface KpiDto {
  id: string;
  employeeId: string;
  name: string;
  targetValue?: number;
  actualValue?: number;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ReviewCycleDto {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PerformanceReviewDto {
  id: string;
  reviewCycleId: string;
  employeeId: string;
  managerId: string;
  selfAssessment: string;
  managerEvaluation?: string;
  rating: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

export interface FeedbackDto {
  id: string;
  employeeId: string;
  reviewerId: string;
  comment: string;
  rating: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

// ─── Goals ───────────────────────────────────────────────────────────────────

export async function getGoals(page = 0, size = 20): Promise<PageResponse<GoalDto>> {
  const res = await apiRequest<ApiResponse<PageResponse<GoalDto>>>(
    `/performance/goals?page=${page}&size=${size}`
  );
  if (!res.success) throw new Error(res.message || 'Failed to load goals');
  return res.data;
}

export async function createGoal(data: {
  employeeId: string;
  title: string;
  description?: string;
  targetValue?: number;
}): Promise<GoalDto> {
  const res = await apiRequest<ApiResponse<GoalDto>>('/performance/goals', {
    method: 'POST',
    data,
  });
  if (!res.success) throw new Error(res.message || 'Failed to create goal');
  return res.data;
}

export async function updateGoal(
  id: string,
  data: { title?: string; description?: string; targetValue?: number; currentValue?: number }
): Promise<GoalDto> {
  const res = await apiRequest<ApiResponse<GoalDto>>(`/performance/goals/${id}`, {
    method: 'PUT',
    data,
  });
  if (!res.success) throw new Error(res.message || 'Failed to update goal');
  return res.data;
}

// ─── KPIs ────────────────────────────────────────────────────────────────────

export async function getKpis(page = 0, size = 20): Promise<PageResponse<KpiDto>> {
  const res = await apiRequest<ApiResponse<PageResponse<KpiDto>>>(
    `/performance/kpis?page=${page}&size=${size}`
  );
  if (!res.success) throw new Error(res.message || 'Failed to load KPIs');
  return res.data;
}

export async function createKpi(data: {
  employeeId: string;
  name: string;
  targetValue?: number;
}): Promise<KpiDto> {
  const res = await apiRequest<ApiResponse<KpiDto>>('/performance/kpis', {
    method: 'POST',
    data,
  });
  if (!res.success) throw new Error(res.message || 'Failed to create KPI');
  return res.data;
}

export async function updateKpi(
  id: string,
  data: { name?: string; targetValue?: number; actualValue?: number; status?: string }
): Promise<KpiDto> {
  const res = await apiRequest<ApiResponse<KpiDto>>(`/performance/kpis/${id}`, {
    method: 'PUT',
    data,
  });
  if (!res.success) throw new Error(res.message || 'Failed to update KPI');
  return res.data;
}

// ─── Review Cycles ───────────────────────────────────────────────────────────

export async function getReviewCycles(page = 0, size = 20): Promise<PageResponse<ReviewCycleDto>> {
  const res = await apiRequest<ApiResponse<PageResponse<ReviewCycleDto>>>(
    `/performance/review-cycles?page=${page}&size=${size}`
  );
  if (!res.success) throw new Error(res.message || 'Failed to load review cycles');
  return res.data;
}

export async function createReviewCycle(data: {
  name: string;
  startDate: string;
  endDate: string;
}): Promise<ReviewCycleDto> {
  const res = await apiRequest<ApiResponse<ReviewCycleDto>>('/performance/review-cycles', {
    method: 'POST',
    data,
  });
  if (!res.success) throw new Error(res.message || 'Failed to create review cycle');
  return res.data;
}

export async function updateReviewCycle(
  id: string,
  data: { name?: string; startDate?: string; endDate?: string; status?: string }
): Promise<ReviewCycleDto> {
  const res = await apiRequest<ApiResponse<ReviewCycleDto>>(`/performance/review-cycles/${id}`, {
    method: 'PUT',
    data,
  });
  if (!res.success) throw new Error(res.message || 'Failed to update review cycle');
  return res.data;
}

// ─── Performance Reviews ─────────────────────────────────────────────────────

export async function getPerformanceReviews(
  page = 0,
  size = 20
): Promise<PageResponse<PerformanceReviewDto>> {
  const res = await apiRequest<ApiResponse<PageResponse<PerformanceReviewDto>>>(
    `/performance/reviews?page=${page}&size=${size}`
  );
  if (!res.success) throw new Error(res.message || 'Failed to load reviews');
  return res.data;
}

export async function createPerformanceReview(data: {
  reviewCycleId: string;
  employeeId: string;
  managerId: string;
  selfAssessment: string;
  managerEvaluation?: string;
}): Promise<PerformanceReviewDto> {
  const res = await apiRequest<ApiResponse<PerformanceReviewDto>>('/performance/reviews', {
    method: 'POST',
    data,
  });
  if (!res.success) throw new Error(res.message || 'Failed to create review');
  return res.data;
}

export async function updatePerformanceReview(
  id: string,
  data: { managerEvaluation?: string; rating?: string; status?: string }
): Promise<PerformanceReviewDto> {
  const res = await apiRequest<ApiResponse<PerformanceReviewDto>>(`/performance/reviews/${id}`, {
    method: 'PUT',
    data,
  });
  if (!res.success) throw new Error(res.message || 'Failed to update review');
  return res.data;
}

// ─── Feedback ────────────────────────────────────────────────────────────────

export async function getFeedback(page = 0, size = 20): Promise<PageResponse<FeedbackDto>> {
  const res = await apiRequest<ApiResponse<PageResponse<FeedbackDto>>>(
    `/performance/feedback?page=${page}&size=${size}`
  );
  if (!res.success) throw new Error(res.message || 'Failed to load feedback');
  return res.data;
}

export async function createFeedback(data: {
  employeeId: string;
  reviewerId: string;
  comment: string;
  rating: string;
}): Promise<FeedbackDto> {
  const res = await apiRequest<ApiResponse<FeedbackDto>>('/performance/feedback', {
    method: 'POST',
    data,
  });
  if (!res.success) throw new Error(res.message || 'Failed to create feedback');
  return res.data;
}
