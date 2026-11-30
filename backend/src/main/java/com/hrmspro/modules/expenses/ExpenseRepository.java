package com.hrmspro.modules.expenses;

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
public interface ExpenseRepository extends JpaRepository<Expense, UUID> {

    Optional<Expense> findByIdAndTenantId(UUID id, UUID tenantId);

    Page<Expense> findByTenantIdAndEmployeeId(UUID tenantId, UUID employeeId, Pageable pageable);

    @Query("""
        SELECT e FROM Expense e
        LEFT JOIN FETCH e.employee emp
        LEFT JOIN FETCH e.approvedBy app
        WHERE e.tenantId = :tenantId
        AND (:employeeId IS NULL OR e.employee.id = :employeeId)
        AND (:category IS NULL OR e.category = :category)
        AND (:status IS NULL OR e.status = :status)
        AND (cast(:startDate as date) IS NULL OR e.expenseDate >= :startDate)
        AND (cast(:endDate as date) IS NULL OR e.expenseDate <= :endDate)
    """)
    Page<Expense> findWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("employeeId") UUID employeeId,
            @Param("category") ExpenseCategory category,
            @Param("status") ExpenseStatus status,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate,
            Pageable pageable
    );

    @Query("""
        SELECT e FROM Expense e
        LEFT JOIN FETCH e.employee emp
        LEFT JOIN FETCH e.approvedBy app
        WHERE e.tenantId = :tenantId
        AND e.employee.id = :employeeId
        AND (:category IS NULL OR e.category = :category)
        AND (:status IS NULL OR e.status = :status)
        AND (cast(:startDate as date) IS NULL OR e.expenseDate >= :startDate)
        AND (cast(:endDate as date) IS NULL OR e.expenseDate <= :endDate)
    """)
    Page<Expense> findEmployeeExpensesWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("employeeId") UUID employeeId,
            @Param("category") ExpenseCategory category,
            @Param("status") ExpenseStatus status,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate,
            Pageable pageable
    );

    List<Expense> findByTenantIdAndStatus(UUID tenantId, ExpenseStatus status);

    long countByTenantId(UUID tenantId);

    long countByTenantIdAndStatus(UUID tenantId, ExpenseStatus status);

    @Query("SELECT COALESCE(SUM(e.amount), 0) FROM Expense e WHERE e.tenantId = :tenantId AND e.status = :status")
    BigDecimal sumAmountByTenantIdAndStatus(@Param("tenantId") UUID tenantId, @Param("status") ExpenseStatus status);
}
