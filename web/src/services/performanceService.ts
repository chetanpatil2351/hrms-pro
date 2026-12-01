import { apiRequest } from './api';
import type { ApiResponse } from './employeeService';
import type {
  GoalResponse,
  GoalCreateRequest,
  GoalUpdateRequest,
  KpiResponse,
  KpiCreateRequest,
  KpiUpdateRequest,
  ReviewCycleResponse,
  ReviewCycleCreateRequest,
  ReviewCycleUpdateRequest,
  PerformanceReviewResponse,
  PerformanceReviewCreateRequest,
  PerformanceReviewUpdateRequest,
} from '../components/performance/types';

export type {
  GoalResponse,
  GoalCreateRequest,
  GoalUpdateRequest,
  KpiResponse,
  KpiCreateRequest,
  KpiUpdateRequest,
  ReviewCycleResponse,
  ReviewCycleCreateRequest,
  ReviewCycleUpdateRequest,
  PerformanceReviewResponse,
  PerformanceReviewCreateRequest,
  PerformanceReviewUpdateRequest,
};

interface PagePayload<T> {
  content: T[];
}

function unwrapData<T>(res: ApiResponse<T | PagePayload<T>> | T): T {
  if (res && typeof res === 'object' && 'data' in res) {
    const data = (res as ApiResponse<T | PagePayload<T>>).data;
    if (data && typeof data === 'object' && 'content' in data) {
      return (data as PagePayload<T>).content as unknown as T;
    }
    return data as T;
  }
  return res as T;
}

async function perfRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const res = await apiRequest<ApiResponse<T | PagePayload<T>> | T>(endpoint, options);
  return unwrapData<T>(res);
}

// ─── Goals ───────────────────────────────────────────────────────────────────

export async function fetchGoals(): Promise<GoalResponse[]> {
  return perfRequest<GoalResponse[]>('/performance/goals?page=0&size=100');
}

export async function createGoal(data: GoalCreateRequest): Promise<GoalResponse> {
  return perfRequest<GoalResponse>('/performance/goals', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateGoal(id: string, data: GoalUpdateRequest): Promise<GoalResponse> {
  return perfRequest<GoalResponse>(`/performance/goals/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

// ─── KPIs ────────────────────────────────────────────────────────────────────

export async function fetchKpis(): Promise<KpiResponse[]> {
  return perfRequest<KpiResponse[]>('/performance/kpis?page=0&size=100');
}

export async function createKpi(data: KpiCreateRequest): Promise<KpiResponse> {
  return perfRequest<KpiResponse>('/performance/kpis', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateKpi(id: string, data: KpiUpdateRequest): Promise<KpiResponse> {
  return perfRequest<KpiResponse>(`/performance/kpis/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

// ─── Review Cycles ───────────────────────────────────────────────────────────

export async function fetchReviewCycles(): Promise<ReviewCycleResponse[]> {
  return perfRequest<ReviewCycleResponse[]>('/performance/review-cycles?page=0&size=100');
}

export async function createReviewCycle(data: ReviewCycleCreateRequest): Promise<ReviewCycleResponse> {
  return perfRequest<ReviewCycleResponse>('/performance/review-cycles', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateReviewCycle(id: string, data: ReviewCycleUpdateRequest): Promise<ReviewCycleResponse> {
  return perfRequest<ReviewCycleResponse>(`/performance/review-cycles/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

// ─── Performance Reviews ─────────────────────────────────────────────────────

export async function fetchPerformanceReviews(): Promise<PerformanceReviewResponse[]> {
  return perfRequest<PerformanceReviewResponse[]>('/performance/reviews?page=0&size=100');
}

export async function createPerformanceReview(data: PerformanceReviewCreateRequest): Promise<PerformanceReviewResponse> {
  return perfRequest<PerformanceReviewResponse>('/performance/reviews', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updatePerformanceReview(id: string, data: PerformanceReviewUpdateRequest): Promise<PerformanceReviewResponse> {
  return perfRequest<PerformanceReviewResponse>(`/performance/reviews/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}
