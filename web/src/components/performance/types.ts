export interface GoalResponse {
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

export interface GoalCreateRequest {
  employeeId: string;
  title: string;
  description?: string;
  targetValue?: number;
}

export interface GoalUpdateRequest {
  id?: string;
  title: string;
  description?: string;
  targetValue?: number;
  currentValue?: number;
}

export interface KpiResponse {
  id: string;
  employeeId: string;
  name: string;
  targetValue?: number;
  actualValue?: number;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

export interface KpiCreateRequest {
  employeeId: string;
  name: string;
  targetValue?: number;
}

export interface KpiUpdateRequest {
  id?: string;
  name?: string;
  targetValue?: number;
  actualValue?: number;
  status?: string;
}

export interface ReviewCycleResponse {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ReviewCycleCreateRequest {
  tenantId?: string;
  name: string;
  startDate: string;
  endDate: string;
}

export interface ReviewCycleUpdateRequest {
  id?: string;
  name: string;
  startDate: string;
  endDate: string;
  status?: string;
}

export interface PerformanceReviewResponse {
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

export interface PerformanceReviewCreateRequest {
  reviewCycleId: string;
  employeeId: string;
  managerId: string;
  selfAssessment: string;
  managerEvaluation?: string;
}

export interface PerformanceReviewUpdateRequest {
  id?: string;
  managerEvaluation?: string;
  rating?: string;
  status?: string;
}
