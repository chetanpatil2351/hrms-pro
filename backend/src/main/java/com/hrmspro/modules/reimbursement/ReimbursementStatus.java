package com.hrmspro.modules.reimbursement;

/**
 * Lifecycle statuses for an Employee Reimbursement request:
 * SUBMITTED -> PENDING_APPROVAL -> APPROVED / REJECTED -> PAID (or CANCELLED).
 */
public enum ReimbursementStatus {
    SUBMITTED,
    PENDING_APPROVAL,
    APPROVED,
    REJECTED,
    PAID,
    CANCELLED
}
