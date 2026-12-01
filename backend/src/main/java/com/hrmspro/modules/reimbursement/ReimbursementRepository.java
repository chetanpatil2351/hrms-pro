package com.hrmspro.modules.reimbursement;

import com.hrmspro.modules.expenses.ExpenseCategory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ReimbursementRepository extends JpaRepository<Reimbursement, UUID> {

    Optional<Reimbursement> findByIdAndTenantId(UUID id, UUID tenantId);

    Optional<Reimbursement> findByTenantIdAndPayrollAdjustmentId(UUID tenantId, UUID payrollAdjustmentId);

    @Query("""
        SELECT r FROM Reimbursement r
        WHERE r.tenantId = :tenantId
          AND r.employee.id = :employeeId
          AND (:category IS NULL OR r.category = :category)
          AND (:status IS NULL OR r.status = :status)
          AND (:startDate IS NULL OR r.expenseDate >= :startDate)
          AND (:endDate IS NULL OR r.expenseDate <= :endDate)
        """)
    Page<Reimbursement> findEmployeeReimbursementsWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("employeeId") UUID employeeId,
            @Param("category") ExpenseCategory category,
            @Param("status") ReimbursementStatus status,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate,
            Pageable pageable
    );

    @Query("""
        SELECT r FROM Reimbursement r
        WHERE r.tenantId = :tenantId
          AND (:employeeId IS NULL OR r.employee.id = :employeeId)
          AND (:category IS NULL OR r.category = :category)
          AND (:status IS NULL OR r.status = :status)
          AND (:startDate IS NULL OR r.expenseDate >= :startDate)
          AND (:endDate IS NULL OR r.expenseDate <= :endDate)
          AND (:search IS NULL OR :search = ''
               OR LOWER(r.description) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(r.employee.firstName) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(r.employee.lastName) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(r.employee.employeeCode) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<Reimbursement> findTenantReimbursementsWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("employeeId") UUID employeeId,
            @Param("category") ExpenseCategory category,
            @Param("status") ReimbursementStatus status,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate,
            @Param("search") String search,
            Pageable pageable
    );

    long countByTenantId(UUID tenantId);

    long countByTenantIdAndStatus(UUID tenantId, ReimbursementStatus status);

    @Query("""
        SELECT COALESCE(SUM(r.amount), 0)
        FROM Reimbursement r
        WHERE r.tenantId = :tenantId AND r.status = :status
        """)
    BigDecimal sumAmountByTenantIdAndStatus(
            @Param("tenantId") UUID tenantId,
            @Param("status") ReimbursementStatus status
    );

    List<Reimbursement> findByTenantIdAndPayrollAdjustmentIdIn(UUID tenantId, List<UUID> payrollAdjustmentIds);
}
