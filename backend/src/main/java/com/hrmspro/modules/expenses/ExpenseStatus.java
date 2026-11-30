package com.hrmspro.modules.expenses;

/**
 * Status lifecycle for an employee expense claim:
 * SUBMITTED / PENDING -> UNDER_REVIEW -> APPROVED -> REIMBURSED
 * or REJECTED / CANCELLED.
 */
public enum ExpenseStatus {
    SUBMITTED,
    PENDING,
    UNDER_REVIEW,
    APPROVED,
    REJECTED,
    REIMBURSED,
    CANCELLED
}
