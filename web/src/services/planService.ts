import { apiRequest } from './api';
import type { ApiResponse } from './employeeService';

export interface PlanDto {
  id: string;
  code: string;
  name: string;
  description?: string;
  priceMonthlyCents: number;
  priceAnnualCents: number;
  currency: string;
  maxEmployees: number;
  maxUsers: number;
  featureLimitsJson?: string;
  featureConfigurationJson?: string;
  active: boolean;
}

export interface CreatePlanRequest {
  code: string;
  name: string;
  description?: string;
  priceMonthlyCents: number;
  priceAnnualCents: number;
  currency: string;
  maxEmployees: number;
  maxUsers: number;
  featureLimitsJson?: string;
  featureConfigurationJson?: string;
  active?: boolean;
}

export interface UpdatePlanRequest {
  name?: string;
  description?: string;
  priceMonthlyCents?: number;
  priceAnnualCents?: number;
  currency?: string;
  maxEmployees?: number;
  maxUsers?: number;
  featureLimitsJson?: string;
  featureConfigurationJson?: string;
  active?: boolean;
}

export async function listPlans(): Promise<ApiResponse<PlanDto[]>> {
  return apiRequest<ApiResponse<PlanDto[]>>('/admin/plans');
}

export async function getPlan(id: string): Promise<ApiResponse<PlanDto>> {
  return apiRequest<ApiResponse<PlanDto>>(`/admin/plans/${id}`);
}

export async function createPlan(request: CreatePlanRequest): Promise<ApiResponse<PlanDto>> {
  return apiRequest<ApiResponse<PlanDto>>('/admin/plans', {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

export async function updatePlan(id: string, request: UpdatePlanRequest): Promise<ApiResponse<PlanDto>> {
  return apiRequest<ApiResponse<PlanDto>>(`/admin/plans/${id}`, {
    method: 'PUT',
    body: JSON.stringify(request),
  });
}

export async function setPlanStatus(id: string, active: boolean): Promise<ApiResponse<PlanDto>> {
  return apiRequest<ApiResponse<PlanDto>>(`/admin/plans/${id}/status?active=${active}`, {
    method: 'PATCH',
  });
}
