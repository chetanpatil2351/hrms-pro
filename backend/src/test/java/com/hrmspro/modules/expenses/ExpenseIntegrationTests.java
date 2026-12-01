package com.hrmspro.modules.expenses;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.auth.dto.RegisterRequest;
import com.hrmspro.modules.auth.dto.UserProfileDto;
import com.hrmspro.modules.auth.service.AuthService;
import com.hrmspro.modules.employee.dto.EmployeeResponseDto;
import com.hrmspro.modules.employee.EmployeeService;
import com.hrmspro.modules.employee.dto.CreateEmployeeRequest;
import com.hrmspro.modules.expenses.dto.ExpenseCreateRequest;
import com.hrmspro.modules.expenses.dto.ExpenseResponseDto;
import com.hrmspro.modules.expenses.dto.ExpenseSummaryDto;
import com.hrmspro.modules.payroll.PayrollAdjustment;
import com.hrmspro.modules.payroll.PayrollAdjustmentRepository;
import com.hrmspro.modules.tenant.TenantService;
import com.hrmspro.modules.tenant.dto.BranchDto;
import com.hrmspro.modules.tenant.dto.CreateTenantRequest;
import com.hrmspro.modules.tenant.dto.TenantResponseDto;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
class ExpenseIntegrationTests {

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Autowired
    private ExpenseService expenseService;

    @Autowired
    private ExpenseRepository expenseRepository;

    @Autowired
    private PayrollAdjustmentRepository adjustmentRepository;

    @Autowired
    private TenantService tenantService;

    @Autowired
    private EmployeeService employeeService;

    @Autowired
    private AuthService authService;

    private UUID tenantAId;
    private UUID tenantBId;

    private UserPrincipal adminPrincipal;
    private UserPrincipal emp1Principal;
    private UserPrincipal emp2Principal;
    private UserPrincipal otherTenantPrincipal;

    private EmployeeResponseDto emp1;
    private EmployeeResponseDto emp2;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        // 1. Admin user & Tenant A
        UserProfileDto adminUser = authService.register(RegisterRequest.builder()
                .email("admin." + suffix + "@corp.com")
                .password("SecurePass123!")
                .firstName("Alice")
                .lastName("Admin")
                .build());

        TenantResponseDto tenantA = tenantService.createTenant(adminUser.getId(), CreateTenantRequest.builder()
                .name("Corp A " + suffix)
                .subdomain("corpa-" + suffix)
                .companyCode("CA" + suffix.substring(0, 3).toUpperCase())
                .email("admin@corpa-" + suffix + ".com")
                .build());
        tenantAId = tenantA.getId();

        BranchDto branchA = tenantService.createBranch(tenantAId, BranchDto.builder()
                .name("HQ")
                .code("HQ-" + suffix.substring(0, 4))
                .build());

        // 2. Employee 1 in Tenant A
        UserProfileDto emp1User = authService.register(RegisterRequest.builder()
                .email("emp1." + suffix + "@corp.com")
                .password("SecurePass123!")
                .firstName("Bob")
                .lastName("Engineer")
                .build());

        TenantContext.setTenantId(tenantAId);
        emp1 = employeeService.createEmployee(tenantAId, adminUser.getId(), CreateEmployeeRequest.builder()
                .firstName("Bob")
                .lastName("Engineer")
                .workEmail(emp1User.getEmail())
                .joiningDate(LocalDate.now())
                .employmentType("FULL_TIME")
                .designation("Software Engineer")
                .branchId(branchA.getId())
                .build());

        // 3. Employee 2 in Tenant A (Colleague / Manager)
        UserProfileDto emp2User = authService.register(RegisterRequest.builder()
                .email("emp2." + suffix + "@corp.com")
                .password("SecurePass123!")
                .firstName("Charlie")
                .lastName("Manager")
                .build());

        emp2 = employeeService.createEmployee(tenantAId, adminUser.getId(), CreateEmployeeRequest.builder()
                .firstName("Charlie")
                .lastName("Manager")
                .workEmail(emp2User.getEmail())
                .joiningDate(LocalDate.now())
                .employmentType("FULL_TIME")
                .designation("Engineering Manager")
                .branchId(branchA.getId())
                .build());

        // 4. Admin in Tenant B for cross-tenant tests
        UserProfileDto otherUser = authService.register(RegisterRequest.builder()
                .email("other." + suffix + "@corp.com")
                .password("SecurePass123!")
                .firstName("Eve")
                .lastName("Attacker")
                .build());

        TenantResponseDto tenantB = tenantService.createTenant(otherUser.getId(), CreateTenantRequest.builder()
                .name("Corp B " + suffix)
                .subdomain("corpb-" + suffix)
                .companyCode("CB" + suffix.substring(0, 3).toUpperCase())
                .email("admin@corpb-" + suffix + ".com")
                .build());
        tenantBId = tenantB.getId();

        // Build UserPrincipals
        adminPrincipal = UserPrincipal.builder()
                .userId(adminUser.getId())
                .email(adminUser.getEmail())
                .tenantId(tenantAId)
                .authorities(List.of(
                        new SimpleGrantedAuthority("ROLE_COMPANY_ADMIN"),
                        new SimpleGrantedAuthority("PERM_expense:approve"),
                        new SimpleGrantedAuthority("PERM_expense:read"),
                        new SimpleGrantedAuthority("PERM_expense:reimburse")
                ))
                .active(true)
                .build();

        emp1Principal = UserPrincipal.builder()
                .userId(emp1User.getId())
                .email(emp1User.getEmail())
                .tenantId(tenantAId)
                .authorities(List.of(
                        new SimpleGrantedAuthority("ROLE_EMPLOYEE"),
                        new SimpleGrantedAuthority("PERM_expense:create"),
                        new SimpleGrantedAuthority("PERM_expense:read")
                ))
                .active(true)
                .build();

        emp2Principal = UserPrincipal.builder()
                .userId(emp2User.getId())
                .email(emp2User.getEmail())
                .tenantId(tenantAId)
                .authorities(List.of(
                        new SimpleGrantedAuthority("ROLE_EMPLOYEE"),
                        new SimpleGrantedAuthority("ROLE_HR_MANAGER"),
                        new SimpleGrantedAuthority("PERM_expense:approve"),
                        new SimpleGrantedAuthority("PERM_expense:read")
                ))
                .active(true)
                .build();

        otherTenantPrincipal = UserPrincipal.builder()
                .userId(otherUser.getId())
                .email(otherUser.getEmail())
                .tenantId(tenantBId)
                .authorities(List.of(
                        new SimpleGrantedAuthority("ROLE_COMPANY_ADMIN"),
                        new SimpleGrantedAuthority("PERM_expense:approve")
                ))
                .active(true)
                .build();
    }

    @Test
    @DisplayName("Submit expense claim successfully with default status SUBMITTED")
    void testSubmitExpenseSuccessfully() throws IOException {
        TenantContext.setTenantId(tenantAId);

        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .amount(new BigDecimal("150.50"))
                .category(ExpenseCategory.TRAVEL)
                .expenseDate(LocalDate.now().minusDays(1))
                .description("Client visit taxi fare")
                .build();

        ExpenseResponseDto response = expenseService.submitExpense(request, null, emp1Principal);

        assertThat(response).isNotNull();
        assertThat(response.getId()).isNotNull();
        assertThat(response.getAmount()).isEqualByComparingTo("150.50");
        assertThat(response.getCategory()).isEqualTo(ExpenseCategory.TRAVEL);
        assertThat(response.getStatus()).isEqualTo(ExpenseStatus.SUBMITTED);
        assertThat(response.getEmployeeId()).isEqualTo(emp1.getId());
        assertThat(response.getEmployeeName()).isEqualTo("Bob Engineer");
        assertThat(response.isHasReceipt()).isFalse();
    }

    @Test
    @DisplayName("Submit expense claim validation failures on invalid amount or category")
    void testSubmitExpenseValidationFailure() {
        TenantContext.setTenantId(tenantAId);

        ExpenseCreateRequest invalidAmount = ExpenseCreateRequest.builder()
                .amount(new BigDecimal("-10.00"))
                .category(ExpenseCategory.MEALS)
                .build();

        assertThatThrownBy(() -> expenseService.submitExpense(invalidAmount, null, emp1Principal))
                .isInstanceOf(IllegalArgumentException.class);

        ExpenseCreateRequest nullCategory = ExpenseCreateRequest.builder()
                .amount(new BigDecimal("50.00"))
                .category(null)
                .build();

        assertThatThrownBy(() -> expenseService.submitExpense(nullCategory, null, emp1Principal))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("Submit expense with valid receipt file attachment")
    void testSubmitExpenseWithReceipt() throws IOException {
        TenantContext.setTenantId(tenantAId);

        MockMultipartFile receiptFile = new MockMultipartFile(
                "receipt",
                "taxi_bill.pdf",
                "application/pdf",
                "%PDF-1.4 sample receipt content".getBytes()
        );

        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .amount(new BigDecimal("85.00"))
                .category(ExpenseCategory.TRAVEL)
                .description("Airport shuttle")
                .build();

        ExpenseResponseDto response = expenseService.submitExpense(request, receiptFile, emp1Principal);

        assertThat(response.isHasReceipt()).isTrue();
        assertThat(response.getReceiptFileName()).isEqualTo("taxi_bill.pdf");
        assertThat(response.getReceiptContentType()).isEqualTo("application/pdf");

        // Download receipt verification
        ExpenseService.ExpenseReceiptData receiptData = expenseService.getReceipt(response.getId(), emp1Principal);
        assertThat(receiptData.bytes()).isNotEmpty();
        assertThat(receiptData.fileName()).isEqualTo("taxi_bill.pdf");
    }

    @Test
    @DisplayName("Receipt validation rejects invalid extensions and executable files")
    void testReceiptValidationRejectsInvalidExtension() {
        TenantContext.setTenantId(tenantAId);

        MockMultipartFile exeFile = new MockMultipartFile(
                "receipt",
                "malicious.exe",
                "application/x-msdownload",
                "binary content".getBytes()
        );

        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .amount(new BigDecimal("50.00"))
                .category(ExpenseCategory.OTHER)
                .build();

        assertThatThrownBy(() -> expenseService.submitExpense(request, exeFile, emp1Principal))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Invalid file extension");
    }

    @Test
    @DisplayName("Approve expense workflow and payroll reimbursement integration")
    void testApproveExpenseWorkflowAndPayrollIntegration() throws IOException {
        TenantContext.setTenantId(tenantAId);

        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .amount(new BigDecimal("240.00"))
                .category(ExpenseCategory.MEALS)
                .description("Team lunch")
                .build();

        ExpenseResponseDto created = expenseService.submitExpense(request, null, emp1Principal);

        // Approve by Admin
        ExpenseResponseDto approved = expenseService.approveExpense(created.getId(), adminPrincipal);

        assertThat(approved.getStatus()).isEqualTo(ExpenseStatus.APPROVED);
        assertThat(approved.getApprovedAt()).isNotNull();

        // Verify PayrollAdjustment integration
        String idempotencyKey = "EXPENSE_" + created.getId();
        boolean adjustmentExists = adjustmentRepository.existsByTenantIdAndIdempotencyKey(tenantAId, idempotencyKey);
        assertThat(adjustmentExists).isTrue();

        List<PayrollAdjustment> adjustments = adjustmentRepository.findByTenantIdAndEmployeeIdAndIsProcessedFalse(tenantAId, emp1.getId());
        assertThat(adjustments).anyMatch(adj ->
                "REIMBURSEMENT".equals(adj.getAdjustmentType()) &&
                adj.getAmount().compareTo(new BigDecimal("240.00")) == 0 &&
                idempotencyKey.equals(adj.getIdempotencyKey())
        );
    }

    @Test
    @DisplayName("Prevent employee self-approval of their own expense")
    void testPreventEmployeeSelfApproval() throws IOException {
        TenantContext.setTenantId(tenantAId);

        // Employee 2 (who also has HR_MANAGER role) submits an expense
        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .amount(new BigDecimal("75.00"))
                .category(ExpenseCategory.SUPPLIES)
                .description("Office stationery")
                .build();

        ExpenseResponseDto created = expenseService.submitExpense(request, null, emp2Principal);

        // Employee 2 attempts to approve their own expense
        assertThatThrownBy(() -> expenseService.approveExpense(created.getId(), emp2Principal))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Employees cannot approve their own expense claims");
    }

    @Test
    @DisplayName("Reject expense requires a non-empty reason and persists it")
    void testRejectExpenseRequiresReason() throws IOException {
        TenantContext.setTenantId(tenantAId);

        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .amount(new BigDecimal("500.00"))
                .category(ExpenseCategory.OTHER)
                .description("Unbudgeted gadget")
                .build();

        ExpenseResponseDto created = expenseService.submitExpense(request, null, emp1Principal);

        // Rejection without reason fails
        assertThatThrownBy(() -> expenseService.rejectExpense(created.getId(), "   ", adminPrincipal))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("rejection reason is mandatory");

        // Rejection with reason succeeds
        ExpenseResponseDto rejected = expenseService.rejectExpense(created.getId(), "Outside travel policy limits", adminPrincipal);
        assertThat(rejected.getStatus()).isEqualTo(ExpenseStatus.REJECTED);
        assertThat(rejected.getRejectionReason()).isEqualTo("Outside travel policy limits");

        // Cannot approve already rejected expense
        assertThatThrownBy(() -> expenseService.approveExpense(created.getId(), adminPrincipal))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Expense cannot be approved in its current status");
    }

    @Test
    @DisplayName("Reimburse expense lifecycle: Only APPROVED expenses can be reimbursed")
    void testReimburseExpenseLifecycle() throws IOException {
        TenantContext.setTenantId(tenantAId);

        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .amount(new BigDecimal("120.00"))
                .category(ExpenseCategory.ACCOMMODATION)
                .description("Hotel stay")
                .build();

        ExpenseResponseDto created = expenseService.submitExpense(request, null, emp1Principal);

        // Cannot reimburse before approval
        assertThatThrownBy(() -> expenseService.markAsReimbursed(created.getId(), adminPrincipal))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Only APPROVED expenses can be marked as REIMBURSED");

        // Approve then reimburse
        expenseService.approveExpense(created.getId(), adminPrincipal);
        ExpenseResponseDto reimbursed = expenseService.markAsReimbursed(created.getId(), adminPrincipal);

        assertThat(reimbursed.getStatus()).isEqualTo(ExpenseStatus.REIMBURSED);
        assertThat(reimbursed.getReimbursedAt()).isNotNull();

        // Cannot reimburse twice
        assertThatThrownBy(() -> expenseService.markAsReimbursed(created.getId(), adminPrincipal))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    @DisplayName("Employee cannot access another employee's expense claim details or receipt")
    void testEmployeeCannotAccessOtherEmployeeExpense() throws IOException {
        TenantContext.setTenantId(tenantAId);

        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .amount(new BigDecimal("99.00"))
                .category(ExpenseCategory.MEALS)
                .description("Confidential client dinner")
                .build();

        ExpenseResponseDto emp1Expense = expenseService.submitExpense(request, null, emp1Principal);

        // Employee 1 can access own expense
        assertThat(expenseService.getExpenseById(emp1Expense.getId(), emp1Principal)).isNotNull();

        // Employee 2 (without elevated permissions on this call) attempts access
        UserPrincipal pureEmployeePrincipal = UserPrincipal.builder()
                .userId(emp2Principal.getUserId())
                .email(emp2Principal.getEmail())
                .tenantId(tenantAId)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_EMPLOYEE")))
                .active(true)
                .build();

        assertThatThrownBy(() -> expenseService.getExpenseById(emp1Expense.getId(), pureEmployeePrincipal))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("You can only view your own expense claims");
    }

    @Test
    @DisplayName("Cross-tenant access rejection: User from Tenant B cannot access Tenant A expenses")
    void testCrossTenantIsolation() throws IOException {
        TenantContext.setTenantId(tenantAId);

        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .amount(new BigDecimal("300.00"))
                .category(ExpenseCategory.TRAVEL)
                .description("Inter-city train ticket")
                .build();

        ExpenseResponseDto created = expenseService.submitExpense(request, null, emp1Principal);

        // Switch to Tenant B
        TenantContext.setTenantId(tenantBId);

        assertThatThrownBy(() -> expenseService.getExpenseById(created.getId(), otherTenantPrincipal))
                .isInstanceOf(ResourceNotFoundException.class);

        assertThatThrownBy(() -> expenseService.approveExpense(created.getId(), otherTenantPrincipal))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    @DisplayName("Employee can cancel own expense claim while submitted")
    void testCancelExpense() throws IOException {
        TenantContext.setTenantId(tenantAId);

        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .amount(new BigDecimal("45.00"))
                .category(ExpenseCategory.COMMUNICATION)
                .description("Monthly mobile stipend")
                .build();

        ExpenseResponseDto created = expenseService.submitExpense(request, null, emp1Principal);
        ExpenseResponseDto cancelled = expenseService.cancelExpense(created.getId(), emp1Principal);

        assertThat(cancelled.getStatus()).isEqualTo(ExpenseStatus.CANCELLED);
    }

    @Test
    @DisplayName("Summary metrics reflect accurate counts and amounts for tenant")
    void testSummaryMetrics() throws IOException {
        TenantContext.setTenantId(tenantAId);

        expenseService.submitExpense(ExpenseCreateRequest.builder()
                .amount(new BigDecimal("100.00"))
                .category(ExpenseCategory.TRAVEL)
                .build(), null, emp1Principal);

        ExpenseResponseDto exp2 = expenseService.submitExpense(ExpenseCreateRequest.builder()
                .amount(new BigDecimal("200.00"))
                .category(ExpenseCategory.MEALS)
                .build(), null, emp1Principal);

        expenseService.approveExpense(exp2.getId(), adminPrincipal);

        ExpenseResponseDto exp3 = expenseService.submitExpense(ExpenseCreateRequest.builder()
                .amount(new BigDecimal("50.00"))
                .category(ExpenseCategory.OTHER)
                .build(), null, emp1Principal);

        expenseService.rejectExpense(exp3.getId(), "Not eligible", adminPrincipal);

        ExpenseSummaryDto metrics = expenseService.getSummaryMetrics(adminPrincipal);

        assertThat(metrics.getTotalClaims()).isGreaterThanOrEqualTo(3);
        assertThat(metrics.getPendingCount()).isGreaterThanOrEqualTo(1);
        assertThat(metrics.getApprovedCount()).isGreaterThanOrEqualTo(1);
        assertThat(metrics.getRejectedCount()).isGreaterThanOrEqualTo(1);
    }
}
