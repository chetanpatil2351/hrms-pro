import { apiRequest, type ApiResponse } from './api';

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

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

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
  title: string;
  description?: string;
  status: JobRequisitionStatus;
  createdByName?: string;
  postingCount: number;
  createdAt: string;
}

export interface JobPostingDto {
  id: string;
  requisitionId: string;
  requisitionTitle?: string;
  postingDate: string;
  closingDate?: string;
  location?: string;
  status: JobPostingStatus;
  applicationCount: number;
}

export interface CandidateDto {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone?: string;
  resumeUrl?: string;
  applicationCount: number;
}

export interface ApplicationDto {
  id: string;
  candidateId: string;
  candidateName?: string;
  candidateEmail?: string;
  postingId: string;
  requisitionTitle?: string;
  postingLocation?: string;
  status: ApplicationStatus;
  appliedAt: string;
}

export interface InterviewDto {
  id: string;
  applicationId: string;
  candidateName?: string;
  requisitionTitle?: string;
  interviewerName?: string;
  scheduledAt: string;
  status: InterviewStatus;
  feedbackCount: number;
  averageRating?: number;
}

export interface InterviewFeedbackDto {
  id: string;
  interviewId: string;
  feedback: string;
  rating: number;
  createdAt: string;
}

export interface OfferDto {
  id: string;
  applicationId: string;
  candidateName?: string;
  requisitionTitle?: string;
  salary: number;
  startDate: string;
  status: OfferStatus;
}

export function getRecruitmentSummary() {
  return apiRequest<ApiResponse<RecruitmentSummaryDto>>('/recruitment/summary');
}

export function getRequisitions(search?: string) {
  return apiRequest<ApiResponse<PageResponse<JobRequisitionDto>>>('/recruitment/requisitions', {
    params: { search: search || undefined, size: 50, sort: 'createdAt,desc' },
  });
}

export function createRequisition(payload: { title: string; description?: string; status?: JobRequisitionStatus }) {
  return apiRequest<ApiResponse<JobRequisitionDto>>('/recruitment/requisitions', {
    method: 'POST',
    data: payload,
  });
}

export function updateRequisitionStatus(id: string, status: JobRequisitionStatus) {
  return apiRequest<ApiResponse<JobRequisitionDto>>(`/recruitment/requisitions/${id}/status`, {
    method: 'PATCH',
    data: { status },
  });
}

export function getPostings(search?: string) {
  return apiRequest<ApiResponse<PageResponse<JobPostingDto>>>('/recruitment/postings', {
    params: { search: search || undefined, size: 50, sort: 'postingDate,desc' },
  });
}

export function createPosting(payload: {
  requisitionId: string;
  postingDate: string;
  closingDate?: string;
  location?: string;
  status?: JobPostingStatus;
}) {
  return apiRequest<ApiResponse<JobPostingDto>>('/recruitment/postings', {
    method: 'POST',
    data: payload,
  });
}

export function updatePostingStatus(id: string, status: JobPostingStatus) {
  return apiRequest<ApiResponse<JobPostingDto>>(`/recruitment/postings/${id}/status`, {
    method: 'PATCH',
    data: { status },
  });
}

export function getCandidates(search?: string) {
  return apiRequest<ApiResponse<PageResponse<CandidateDto>>>('/recruitment/candidates', {
    params: { search: search || undefined, size: 50, sort: 'createdAt,desc' },
  });
}

export function createCandidate(payload: {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  resumeUrl?: string;
}) {
  return apiRequest<ApiResponse<CandidateDto>>('/recruitment/candidates', {
    method: 'POST',
    data: payload,
  });
}

export function getApplications(search?: string) {
  return apiRequest<ApiResponse<PageResponse<ApplicationDto>>>('/recruitment/applications', {
    params: { search: search || undefined, size: 50, sort: 'createdAt,desc' },
  });
}

export function submitApplication(payload: { candidateId: string; postingId: string }) {
  return apiRequest<ApiResponse<ApplicationDto>>('/recruitment/applications', {
    method: 'POST',
    data: payload,
  });
}

export function updateApplicationStatus(id: string, status: ApplicationStatus) {
  return apiRequest<ApiResponse<ApplicationDto>>(`/recruitment/applications/${id}/status`, {
    method: 'PATCH',
    data: { status },
  });
}

export function getInterviews(search?: string) {
  return apiRequest<ApiResponse<PageResponse<InterviewDto>>>('/recruitment/interviews', {
    params: { search: search || undefined, size: 50, sort: 'scheduledAt,asc' },
  });
}

export function scheduleInterview(payload: {
  applicationId: string;
  scheduledAt: string;
  interviewerId?: string;
}) {
  return apiRequest<ApiResponse<InterviewDto>>('/recruitment/interviews', {
    method: 'POST',
    data: payload,
  });
}

export function completeInterview(id: string) {
  return apiRequest<ApiResponse<InterviewDto>>(`/recruitment/interviews/${id}/complete`, {
    method: 'POST',
  });
}

export function cancelInterview(id: string) {
  return apiRequest<ApiResponse<InterviewDto>>(`/recruitment/interviews/${id}/cancel`, {
    method: 'POST',
  });
}

export function getInterviewFeedback(interviewId: string) {
  return apiRequest<ApiResponse<InterviewFeedbackDto[]>>(
    `/recruitment/interviews/${interviewId}/feedback`
  );
}

export function submitInterviewFeedback(
  interviewId: string,
  payload: { feedback: string; rating: number }
) {
  return apiRequest<ApiResponse<InterviewFeedbackDto>>(
    `/recruitment/interviews/${interviewId}/feedback`,
    {
      method: 'POST',
      data: payload,
    }
  );
}

export function getOffers(search?: string) {
  return apiRequest<ApiResponse<PageResponse<OfferDto>>>('/recruitment/offers', {
    params: { search: search || undefined, size: 50, sort: 'createdAt,desc' },
  });
}

export function createOffer(payload: { applicationId: string; salary: number; startDate: string }) {
  return apiRequest<ApiResponse<OfferDto>>('/recruitment/offers', {
    method: 'POST',
    data: payload,
  });
}

export function acceptOffer(id: string) {
  return apiRequest<ApiResponse<OfferDto>>(`/recruitment/offers/${id}/accept`, { method: 'POST' });
}

export function rejectOffer(id: string) {
  return apiRequest<ApiResponse<OfferDto>>(`/recruitment/offers/${id}/reject`, { method: 'POST' });
}

export function withdrawOffer(id: string) {
  return apiRequest<ApiResponse<OfferDto>>(`/recruitment/offers/${id}/withdraw`, { method: 'POST' });
}
