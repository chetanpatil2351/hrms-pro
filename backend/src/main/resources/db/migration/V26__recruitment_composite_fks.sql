-- V26 __recruitment_composite_fks.sql
-- Add tenant‑aware composite foreign keys for the new recruitment tables
-- and correct the notifications.recipient foreign key to be tenant‑aware.

-- 1. Drop the single‑column FK on notifications.recipient_id
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_recipient_id_fkey;

-- 2. Add composite FK (tenant_id, recipient_id) -> employees(tenant_id, id)
ALTER TABLE notifications
    ADD CONSTRAINT fk_notifications_recipient_tenant
    FOREIGN KEY (tenant_id, recipient_id)
    REFERENCES employees (tenant_id, id)
    ON DELETE RESTRICT;

-- 3. Composite FK from job_requisitions.created_by -> employees
ALTER TABLE job_requisitions
    ADD CONSTRAINT fk_job_requisitions_created_by_tenant
    FOREIGN KEY (tenant_id, created_by)
    REFERENCES employees (tenant_id, id)
    ON DELETE RESTRICT;

-- 4. Composite FK from job_postings.requisition_id -> job_requisitions
ALTER TABLE job_postings
    ADD CONSTRAINT fk_job_postings_requisition_tenant
    FOREIGN KEY (tenant_id, requisition_id)
    REFERENCES job_requisitions (tenant_id, id)
    ON DELETE RESTRICT;

-- 5. Composite FK from applications.candidate_id -> candidates
ALTER TABLE applications
    ADD CONSTRAINT fk_applications_candidate_tenant
    FOREIGN KEY (tenant_id, candidate_id)
    REFERENCES candidates (tenant_id, id)
    ON DELETE RESTRICT;

-- 6. Composite FK from applications.posting_id -> job_postings
ALTER TABLE applications
    ADD CONSTRAINT fk_applications_posting_tenant
    FOREIGN KEY (tenant_id, posting_id)
    REFERENCES job_postings (tenant_id, id)
    ON DELETE RESTRICT;

-- 7. Composite FK from interviews.application_id -> applications
ALTER TABLE interviews
    ADD CONSTRAINT fk_interviews_application_tenant
    FOREIGN KEY (tenant_id, application_id)
    REFERENCES applications (tenant_id, id)
    ON DELETE RESTRICT;

-- 8. Composite FK from interviews.interviewer_id -> employees (nullable)
ALTER TABLE interviews
    ADD CONSTRAINT fk_interviews_interviewer_tenant
    FOREIGN KEY (tenant_id, interviewer_id)
    REFERENCES employees (tenant_id, id)
    ON DELETE SET NULL (interviewer_id);

-- 9. Composite FK from interview_feedback.interview_id -> interviews
ALTER TABLE interview_feedback
    ADD CONSTRAINT fk_feedback_interview_tenant
    FOREIGN KEY (tenant_id, interview_id)
    REFERENCES interviews (tenant_id, id)
    ON DELETE RESTRICT;

-- 10. Composite FK from offers.application_id -> applications
ALTER TABLE offers
    ADD CONSTRAINT fk_offers_application_tenant
    FOREIGN KEY (tenant_id, application_id)
    REFERENCES applications (tenant_id, id)
    ON DELETE RESTRICT;

-- Ensure no ON DELETE SET NULL can null tenant_id – all SET NULL actions are only on the employee side (interviewer) which does not affect tenant_id.
