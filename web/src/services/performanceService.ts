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

// Re-export types for convenience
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

const BASE = '/api/v1/performance';

function getToken(): string {
  return localStorage.getItem('accessToken') ?? '';
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
      ...(options.headers ?? {}),
    },
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error((json as { message?: string }).message ?? `Request failed: ${res.status}`);
  }
  // Backend wraps in ApiResponse<T> — unwrap data, or return array directly
  if (json && typeof json === 'object' && 'data' in json) {
    const data = (json as { data: unknown }).data;
    // Paginated: return content array for list calls, full page for pagination-aware callers
    if (data && typeof data === 'object' && 'content' in (data as object)) {
      return (data as { content: T }).content as T;
    }
    return data as T;
  }
  return json as T;
}

// ─── Goals ───────────────────────────────────────────────────────────────────

export async function fetchGoals(): Promise<GoalResponse[]> {
  return request<GoalResponse[]>(`${BASE}/goals?page=0&size=100`);
}

export async function createGoal(data: GoalCreateRequest): Promise<GoalResponse> {
  return request<GoalResponse>(`${BASE}/goals`, { method: 'POST', body: JSON.stringify(data) });
}

export async function updateGoal(id: string, data: GoalUpdateRequest): Promise<GoalResponse> {
  return request<GoalResponse>(`${BASE}/goals/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}

// ─── KPIs ────────────────────────────────────────────────────────────────────

export async function fetchKpis(): Promise<KpiResponse[]> {
  return request<KpiResponse[]>(`${BASE}/kpis?page=0&size=100`);
}

export async function createKpi(data: KpiCreateRequest): Promise<KpiResponse> {
  return request<KpiResponse>(`${BASE}/kpis`, { method: 'POST', body: JSON.stringify(data) });
}

export async function updateKpi(id: string, data: KpiUpdateRequest): Promise<KpiResponse> {
  return request<KpiResponse>(`${BASE}/kpis/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}

// ─── Review Cycles ───────────────────────────────────────────────────────────

export async function fetchReviewCycles(): Promise<ReviewCycleResponse[]> {
  return request<ReviewCycleResponse[]>(`${BASE}/review-cycles?page=0&size=100`);
}

export async function createReviewCycle(data: ReviewCycleCreateRequest): Promise<ReviewCycleResponse> {
  return request<ReviewCycleResponse>(`${BASE}/review-cycles`, { method: 'POST', body: JSON.stringify(data) });
}

export async function updateReviewCycle(id: string, data: ReviewCycleUpdateRequest): Promise<ReviewCycleResponse> {
  return request<ReviewCycleResponse>(`${BASE}/review-cycles/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}

// ─── Performance Reviews ─────────────────────────────────────────────────────

export async function fetchPerformanceReviews(): Promise<PerformanceReviewResponse[]> {
  return request<PerformanceReviewResponse[]>(`${BASE}/reviews?page=0&size=100`);
}

export async function createPerformanceReview(data: PerformanceReviewCreateRequest): Promise<PerformanceReviewResponse> {
  return request<PerformanceReviewResponse>(`${BASE}/reviews`, { method: 'POST', body: JSON.stringify(data) });
}

export async function updatePerformanceReview(id: string, data: PerformanceReviewUpdateRequest): Promise<PerformanceReviewResponse> {
  return request<PerformanceReviewResponse>(`${BASE}/reviews/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}
