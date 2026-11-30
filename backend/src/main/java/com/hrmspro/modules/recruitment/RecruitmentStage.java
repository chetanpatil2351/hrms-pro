package com.hrmspro.modules.recruitment;

/**
 * Enum representing the stages of a recruitment candidate/application pipeline.
 * This is distinct from {@link ApplicationStatus} which tracks the overall
 * state of the application (e.g. SUBMITTED, REJECTED). RecruitmentStage is used
 * for visual pipeline (Kanban) and for fine‑grained stage transitions.
 */
public enum RecruitmentStage {
    APPLIED,
    SCREENING,
    SHORTLISTED,
    INTERVIEW,
    TECHNICAL,
    HR,
    SELECTED,
    OFFER_RELEASED,
    OFFER_ACCEPTED,
    JOINED,
    REJECTED,
    CLOSED
}
