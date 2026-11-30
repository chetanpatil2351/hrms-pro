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
public interface KpiRepository extends JpaRepository<Kpi, UUID> {

    Optional<Kpi> findByIdAndTenantId(UUID id, UUID tenantId);

    boolean existsByTenantIdAndEmployeeIdAndNameIgnoreCase(UUID tenantId, UUID employeeId, String name);

    boolean existsByTenantIdAndEmployeeIdAndNameIgnoreCaseAndIdNot(UUID tenantId, UUID employeeId, String name, UUID id);

    long countByTenantId(UUID tenantId);

    @Query("SELECT COALESCE(AVG(k.achievementPct), 0) FROM Kpi k WHERE k.tenantId = :tenantId")
    BigDecimal findAverageAchievementByTenantId(@Param("tenantId") UUID tenantId);

    @Query("""
        SELECT k FROM Kpi k
        LEFT JOIN k.department d
        LEFT JOIN k.employee e
        WHERE k.tenantId = :tenantId
        AND (:departmentId IS NULL OR d.id = :departmentId)
        AND (:employeeId IS NULL OR e.id = :employeeId)
        AND (:search IS NULL OR :search = ''
            OR LOWER(k.name) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(COALESCE(k.description, '')) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<Kpi> findWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("departmentId") UUID departmentId,
            @Param("employeeId") UUID employeeId,
            @Param("search") String search,
            Pageable pageable);
}
