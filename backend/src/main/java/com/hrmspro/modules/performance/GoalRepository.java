package com.hrmspro.modules.performance;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GoalRepository extends JpaRepository<Goal, UUID> {

    Optional<Goal> findByIdAndTenantId(UUID id, UUID tenantId);

    boolean existsByTenantIdAndEmployeeIdAndTitleIgnoreCase(UUID tenantId, UUID employeeId, String title);

    boolean existsByTenantIdAndEmployeeIdAndTitleIgnoreCaseAndIdNot(UUID tenantId, UUID employeeId, String title, UUID id);

    long countByTenantIdAndArchivedFalse(UUID tenantId);

    long countByTenantIdAndStatusAndArchivedFalse(UUID tenantId, GoalStatus status);

    @Query("SELECT COALESCE(AVG(g.progressPct), 0) FROM Goal g WHERE g.tenantId = :tenantId AND g.archived = false")
    BigDecimal findAverageProgressByTenantId(@Param("tenantId") UUID tenantId);

    @Query("""
        SELECT g FROM Goal g
        JOIN g.employee e
        WHERE g.tenantId = :tenantId
        AND (:employeeId IS NULL OR e.id = :employeeId)
        AND (:teamId IS NULL OR g.teamId = :teamId)
        AND (:status IS NULL OR g.status = :status)
        AND (:archived IS NULL OR g.archived = :archived)
        AND (:category IS NULL OR :category = '' OR LOWER(COALESCE(g.category, '')) = LOWER(:category))
        AND (:search IS NULL OR :search = ''
            OR LOWER(g.title) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(COALESCE(g.description, '')) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(e.firstName) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(e.lastName) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<Goal> findWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("employeeId") UUID employeeId,
            @Param("teamId") UUID teamId,
            @Param("status") GoalStatus status,
            @Param("archived") Boolean archived,
            @Param("category") String category,
            @Param("search") String search,
            Pageable pageable);
}
