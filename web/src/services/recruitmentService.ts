import { apiRequest, downloadFile } from './api';
import type { ApiResponse } from './employeeService';
import type { PageResponse } from './expenseService';

export type JobRequisitionStatus = 'DRAFT' | 'OPEN' | 'CLOSED' | 'CANCELLED';
export type JobPostingStatus = 'DRAFT' | 'OPEN' | 'CLOSED' | 'CANCELLED';
export type ApplicationStatus =
  | 'SUBMITTED'
  | 'REVIEWED'
  | 'INTERVIEW_SCHEDULED'
  | 'OFFERED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'ACCEPTED';
export type InterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED';
export type OfferStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

export interface RecruitmentSummaryDto {
  totalRequisitions: number;
  openRequisitions: number;
  draftRequisitions: number;
  totalPostings: number;
  openPostings: number;
  totalCandidates: number;
  totalApplications: number;
  submittedApplications: number;
  reviewedApplications: number;
  interviewScheduledApplications: number;
  offeredApplications: number;
  acceptedApplications: number;
  rejectedApplications: number;
  totalInterviews: number;
  scheduledInterviews: number;
  completedInterviews: number;
  totalOffers: number;
  pendingOffers: number;
  acceptedOffers: number;
}

export interface JobRequisitionDto {
  id: string;
  tenantId: string;
  title: string;
  description?: string;
  status: JobRequisitionStatus;
  createdById?: string;
  createdByName?: string;
  createdByCode?: string;
  postingCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface JobRequisitionCreateRequest {
  title: string;
  description?: string;
  status?: JobRequisitionStatus;
  createdById?: string;
}

export interface JobRequisitionUpdateRequest {
  title: string;
  description?: string;
  status?: JobRequisitionStatus;
}

export interface JobPostingDto {
  id: string;
  tenantId: string;
  requisitionId: string;
  requisitionTitle?: string;
  requisitionDescription?: string;
  requisitionStatus?: JobRequisitionStatus;
  postingDate: string;
  closingDate?: string;
  location?: string;
  status: JobPostingStatus;
  applicationCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface JobPostingCreateRequest {
  requisitionId: string;
  postingDate: string;
  closingDate?: string;
  location?: string;
  status?: JobPostingStatus;
}

export interface JobPostingUpdateRequest {
  postingDate?: string;
  closingDate?: string;
  location?: string;
  status?: JobPostingStatus;
}

export interface CandidateDto {
  id: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone?: string;
  resumeUrl?: string;
  applicationCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CandidateCreateRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  resumeUrl?: string;
}

export interface CandidateUpdateRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  resumeUrl?: string;
}

export interface ApplicationDto {
  id: string;
  tenantId: string;
  candidateId: string;
  candidateName?: string;
  candidateEmail?: string;
  candidatePhone?: string;
  candidateResumeUrl?: string;
  postingId: string;
  postingLocation?: string;
  postingStatus?: JobPostingStatus;
  requisitionId?: string;
  requisitionTitle?: string;
  status: ApplicationStatus;
  appliedAt: string;
  updatedAt: string;
}

export interface ApplicationCreateRequest {
  candidateId: string;
  postingId: string;
}

export interface InterviewDto {
  id: string;
  tenantId: string;
  applicationId: string;
  candidateId?: string;
  candidateName?: string;
  candidateEmail?: string;
  postingId?: string;
  requisitionTitle?: string;
  interviewerId?: string;
  interviewerName?: string;
  scheduledAt: string;
  status: InterviewStatus;
  feedbackCount: number;
  averageRating?: number;
  createdAt: string;
  updatedAt: string;
}

export interface InterviewCreateRequest {
  applicationId: string;
  scheduledAt: string;
  interviewerId?: string;
}

export interface InterviewUpdateRequest {
  scheduledAt?: string;
  interviewerId?: string;
  status?: InterviewStatus;
}

export interface InterviewFeedbackDto {
  id: string;
  tenantId: string;
  interviewId: string;
  feedback: string;
  rating: number;
  createdAt: string;
}

export interface InterviewFeedbackCreateRequest {
  interviewId?: string;
  feedback: string;
  rating: number;
}

export interface OfferDto {
  id: string;
  tenantId: string;
  applicationId: string;
  candidateId?: string;
  candidateName?: string;
  candidateEmail?: string;
  postingId?: string;
  requisitionTitle?: string;
  salary: number;
  startDate: string;
  status: OfferStatus;
  createdAt: string;
  updatedAt: string;
}

export interface OfferCreateRequest {
  applicationId: string;
  salary: number;
  startDate: string;
}

export interface OfferUpdateRequest {
  salary: number;
  startDate: string;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      query.append(key, String(value));
    }
  });
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

export async function getRecruitmentSummary(): Promise<ApiResponse<RecruitmentSummaryDto>> {
  return apiRequest<ApiResponse<RecruitmentSummaryDto>>('/recruitment/summary');
}

// Requisitions
export async function getRequisitions(params: {
  status?: string;
  createdById?: string;
  search?: string;
  page?: number;
  size?: number;
  sort?: string;
} = {}): Promise<ApiResponse<PageResponse<JobRequisitionDto>>> {
  return apiRequest<ApiResponse<PageResponse<JobRequisitionDto>>>(
    `/recruitment/requisitions${buildQuery(params)}`
  );
}

export async function getRequisitionById(id: string): Promise<ApiResponse<JobRequisitionDto>> {
  return apiRequest<ApiResponse<JobRequisitionDto>>(`/recruitment/requisitions/${id}`);
}

export async function createRequisition(payload: JobRequisitionCreateRequest): Promise<ApiResponse<JobRequisitionDto>> {
  return apiRequest<ApiResponse<JobRequisitionDto>>('/recruitment/requisitions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateRequisition(
  id: string,
  payload: JobRequisitionUpdateRequest
): Promise<ApiResponse<JobRequisitionDto>> {
  return apiRequest<ApiResponse<JobRequisitionDto>>(`/recruitment/requisitions/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function updateRequisitionStatus(
  id: string,
  status: JobRequisitionStatus
): Promise<ApiResponse<JobRequisitionDto>> {
  return apiRequest<ApiResponse<JobRequisitionDto>>(`/recruitment/requisitions/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function deleteRequisition(id: string): Promise<ApiResponse<void>> {
  return apiRequest<ApiResponse<void>>(`/recruitment/requisitions/${id}`, {
    method: 'DELETE',
  });
}

// Job Postings
export async function getPostings(params: {
  status?: string;
  requisitionId?: string;
  search?: string;
  page?: number;
  size?: number;
  sort?: string;
} = {}): Promise<ApiResponse<PageResponse<JobPostingDto>>> {
  return apiRequest<ApiResponse<PageResponse<JobPostingDto>>>(
    `/recruitment/postings${buildQuery(params)}`
  );
}

export async function createPosting(payload: JobPostingCreateRequest): Promise<ApiResponse<JobPostingDto>> {
  return apiRequest<ApiResponse<JobPostingDto>>('/recruitment/postings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updatePosting(
  id: string,
  payload: JobPostingUpdateRequest
): Promise<ApiResponse<JobPostingDto>> {
  return apiRequest<ApiResponse<JobPostingDto>>(`/recruitment/postings/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function updatePostingStatus(
  id: string,
  status: JobPostingStatus
): Promise<ApiResponse<JobPostingDto>> {
  return apiRequest<ApiResponse<JobPostingDto>>(`/recruitment/postings/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function deletePosting(id: string): Promise<ApiResponse<void>> {
  return apiRequest<ApiResponse<void>>(`/recruitment/postings/${id}`, {
    method: 'DELETE',
  });
}

// Candidates
export async function getCandidates(params: {
  search?: string;
  page?: number;
  size?: number;
  sort?: string;
} = {}): Promise<ApiResponse<PageResponse<CandidateDto>>> {
  return apiRequest<ApiResponse<PageResponse<CandidateDto>>>(
    `/recruitment/candidates${buildQuery(params)}`
  );
}

export async function createCandidate(payload: CandidateCreateRequest): Promise<ApiResponse<CandidateDto>> {
  return apiRequest<ApiResponse<CandidateDto>>('/recruitment/candidates', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateCandidate(
  id: string,
  payload: CandidateUpdateRequest
): Promise<ApiResponse<CandidateDto>> {
  return apiRequest<ApiResponse<CandidateDto>>(`/recruitment/candidates/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function uploadCandidateResume(
  id: string,
  file: File
): Promise<ApiResponse<CandidateDto>> {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<ApiResponse<CandidateDto>>(`/recruitment/candidates/${id}/resume`, {
    method: 'POST',
    body: formData,
  });
}

export async function downloadCandidateResume(candidateId: string, candidateName?: string): Promise<void> {
  await downloadFile(
    `/recruitment/candidates/${candidateId}/resume/download`,
    `${(candidateName || 'candidate').replace(/\s+/g, '_')}_resume`
  );
}

export async function deleteCandidate(id: string): Promise<ApiResponse<void>> {
  return apiRequest<ApiResponse<void>>(`/recruitment/candidates/${id}`, {
    method: 'DELETE',
  });
}

// Applications
export async function getApplications(params: {
  status?: string;
  postingId?: string;
  candidateId?: string;
  search?: string;
  page?: number;
  size?: number;
  sort?: string;
} = {}): Promise<ApiResponse<PageResponse<ApplicationDto>>> {
  return apiRequest<ApiResponse<PageResponse<ApplicationDto>>>(
    `/recruitment/applications${buildQuery(params)}`
  );
}

export async function submitApplication(payload: ApplicationCreateRequest): Promise<ApiResponse<ApplicationDto>> {
  return apiRequest<ApiResponse<ApplicationDto>>('/recruitment/applications', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateApplicationStatus(
  id: string,
  status: ApplicationStatus
): Promise<ApiResponse<ApplicationDto>> {
  return apiRequest<ApiResponse<ApplicationDto>>(`/recruitment/applications/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function withdrawApplication(id: string): Promise<ApiResponse<ApplicationDto>> {
  return apiRequest<ApiResponse<ApplicationDto>>(`/recruitment/applications/${id}/withdraw`, {
    method: 'POST',
  });
}

export async function deleteApplication(id: string): Promise<ApiResponse<void>> {
  return apiRequest<ApiResponse<void>>(`/recruitment/applications/${id}`, {
    method: 'DELETE',
  });
}

// Interviews & Feedback
export async function getInterviews(params: {
  applicationId?: string;
  interviewerId?: string;
  status?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
  page?: number;
  size?: number;
  sort?: string;
} = {}): Promise<ApiResponse<PageResponse<InterviewDto>>> {
  return apiRequest<ApiResponse<PageResponse<InterviewDto>>>(
    `/recruitment/interviews${buildQuery(params)}`
  );
}

export async function scheduleInterview(payload: InterviewCreateRequest): Promise<ApiResponse<InterviewDto>> {
  return apiRequest<ApiResponse<InterviewDto>>('/recruitment/interviews', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateInterview(
  id: string,
  payload: InterviewUpdateRequest
): Promise<ApiResponse<InterviewDto>> {
  return apiRequest<ApiResponse<InterviewDto>>(`/recruitment/interviews/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function completeInterview(id: string): Promise<ApiResponse<InterviewDto>> {
  return apiRequest<ApiResponse<InterviewDto>>(`/recruitment/interviews/${id}/complete`, {
    method: 'POST',
  });
}

export async function cancelInterview(id: string): Promise<ApiResponse<InterviewDto>> {
  return apiRequest<ApiResponse<InterviewDto>>(`/recruitment/interviews/${id}/cancel`, {
    method: 'POST',
  });
}

export async function deleteInterview(id: string): Promise<ApiResponse<void>> {
  return apiRequest<ApiResponse<void>>(`/recruitment/interviews/${id}`, {
    method: 'DELETE',
  });
}

export async function getInterviewFeedback(interviewId: string): Promise<ApiResponse<InterviewFeedbackDto[]>> {
  return apiRequest<ApiResponse<InterviewFeedbackDto[]>>(`/recruitment/interviews/${interviewId}/feedback`);
}

export async function submitInterviewFeedback(
  interviewId: string,
  payload: InterviewFeedbackCreateRequest
): Promise<ApiResponse<InterviewFeedbackDto>> {
  return apiRequest<ApiResponse<InterviewFeedbackDto>>(`/recruitment/interviews/${interviewId}/feedback`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Offers
export async function getOffers(params: {
  status?: string;
  applicationId?: string;
  search?: string;
  page?: number;
  size?: number;
  sort?: string;
} = {}): Promise<ApiResponse<PageResponse<OfferDto>>> {
  return apiRequest<ApiResponse<PageResponse<OfferDto>>>(
    `/recruitment/offers${buildQuery(params)}`
  );
}

export async function createOffer(payload: OfferCreateRequest): Promise<ApiResponse<OfferDto>> {
  return apiRequest<ApiResponse<OfferDto>>('/recruitment/offers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateOffer(
  id: string,
  payload: OfferUpdateRequest
): Promise<ApiResponse<OfferDto>> {
  return apiRequest<ApiResponse<OfferDto>>(`/recruitment/offers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function acceptOffer(id: string): Promise<ApiResponse<OfferDto>> {
  return apiRequest<ApiResponse<OfferDto>>(`/recruitment/offers/${id}/accept`, { method: 'POST' });
}

export async function rejectOffer(id: string): Promise<ApiResponse<OfferDto>> {
  return apiRequest<ApiResponse<OfferDto>>(`/recruitment/offers/${id}/reject`, { method: 'POST' });
}

export async function withdrawOffer(id: string): Promise<ApiResponse<OfferDto>> {
  return apiRequest<ApiResponse<OfferDto>>(`/recruitment/offers/${id}/withdraw`, { method: 'POST' });
}

export async function deleteOffer(id: string): Promise<ApiResponse<void>> {
  return apiRequest<ApiResponse<void>>(`/recruitment/offers/${id}`, {
    method: 'DELETE',
  });
}
