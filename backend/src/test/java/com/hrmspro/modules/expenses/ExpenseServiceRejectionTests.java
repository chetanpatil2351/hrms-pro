package com.hrmspro.modules.expenses;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.common.context.TenantContext;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.expenses.dto.ExpenseResponseDto;
import com.hrmspro.modules.payroll.PayrollAdjustmentRepository;
import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ExpenseServiceRejectionTests {

    private ExpenseRepository expenseRepository;
    private EmployeeRepository employeeRepository;
    private PayrollAdjustmentRepository payrollAdjustmentRepository;
    private ExpenseService expenseService;
    private UUID tenantId;
    private UserPrincipal principal;

    @BeforeEach
    void setUp() {
        expenseRepository = mock(ExpenseRepository.class);
        employeeRepository = mock(EmployeeRepository.class);
        payrollAdjustmentRepository = mock(PayrollAdjustmentRepository.class);
        expenseService = new ExpenseService(expenseRepository, employeeRepository, payrollAdjustmentRepository);
        tenantId = UUID.randomUUID();
        TenantContext.setTenantId(tenantId);
        principal = mock(UserPrincipal.class);
        when(principal.getUserId()).thenReturn(UUID.randomUUID());
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    private Expense buildExpense(ExpenseStatus status) {
        Employee emp = new Employee();
        emp.setId(UUID.randomUUID());
        emp.setFirstName("Test");
        emp.setLastName("User");
        Expense exp = new Expense();
        exp.setId(UUID.randomUUID());
        exp.setTenantId(tenantId);
        exp.setEmployee(emp);
        exp.setAmount(new BigDecimal("100.00"));
        exp.setStatus(status);
        return exp;
    }

    @Test
    void rejectExpense_blocksApprovedExpense() {
        Expense exp = buildExpense(ExpenseStatus.APPROVED);
        when(expenseRepository.findByIdAndTenantId(exp.getId(), tenantId)).thenReturn(Optional.of(exp));

        assertThrows(IllegalStateException.class,
                () -> expenseService.rejectExpense(exp.getId(), "Duplicate", principal));
    }

    @Test
    void rejectExpense_blocksCancelledExpense() {
        Expense exp = buildExpense(ExpenseStatus.CANCELLED);
        when(expenseRepository.findByIdAndTenantId(exp.getId(), tenantId)).thenReturn(Optional.of(exp));

        assertThrows(IllegalStateException.class,
                () -> expenseService.rejectExpense(exp.getId(), "Cancelled", principal));
    }

    @Test
    void rejectExpense_blocksReimbursedExpense() {
        Expense exp = buildExpense(ExpenseStatus.REIMBURSED);
        when(expenseRepository.findByIdAndTenantId(exp.getId(), tenantId)).thenReturn(Optional.of(exp));

        assertThrows(IllegalStateException.class,
                () -> expenseService.rejectExpense(exp.getId(), "Already paid", principal));
    }

    @Test
    void rejectExpense_allowsSubmittedExpense() {
        Expense exp = buildExpense(ExpenseStatus.SUBMITTED);
        when(expenseRepository.findByIdAndTenantId(exp.getId(), tenantId)).thenReturn(Optional.of(exp));
        when(employeeRepository.findByTenantIdAndUserId(any(), any())).thenReturn(Optional.empty());
        when(expenseRepository.save(any(Expense.class))).thenAnswer(inv -> inv.getArgument(0));

        ExpenseResponseDto res = expenseService.rejectExpense(exp.getId(), "Missing receipt", principal);
        assertEquals(ExpenseStatus.REJECTED, res.getStatus());
    }
}
