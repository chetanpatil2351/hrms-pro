package com.hrmspro.modules.performance;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface PerformanceFeedbackRepository extends JpaRepository<PerformanceFeedback, UUID> {

    long countByTenantId(UUID tenantId);

    @Query("""
        SELECT f FROM PerformanceFeedback f
        JOIN f.fromEmployee fe
        JOIN f.toEmployee te
        WHERE f.tenantId = :tenantId
        AND (:fromEmployeeId IS NULL OR fe.id = :fromEmployeeId)
        AND (:toEmployeeId IS NULL OR te.id = :toEmployeeId)
        AND (:type IS NULL OR f.type = :type)
        AND (:visibleTo IS NULL OR f.visibleTo = :visibleTo)
        AND (:search IS NULL OR :search = ''
            OR LOWER(f.comment) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(te.firstName) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(te.lastName) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<PerformanceFeedback> findWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("fromEmployeeId") UUID fromEmployeeId,
            @Param("toEmployeeId") UUID toEmployeeId,
            @Param("type") FeedbackType type,
            @Param("visibleTo") FeedbackVisibility visibleTo,
            @Param("search") String search,
            Pageable pageable);

    @Query("""
        SELECT f FROM PerformanceFeedback f
        JOIN f.fromEmployee fe
        JOIN f.toEmployee te
        WHERE f.tenantId = :tenantId
        AND (
            fe.id = :employeeId
            OR (te.id = :employeeId AND f.visibleTo IN (com.hrmspro.modules.performance.FeedbackVisibility.EMPLOYEE, com.hrmspro.modules.performance.FeedbackVisibility.BOTH))
        )
        ORDER BY f.createdAt DESC
        """)
    Page<PerformanceFeedback> findMyVisibleFeedback(
            @Param("tenantId") UUID tenantId,
            @Param("employeeId") UUID employeeId,
            Pageable pageable);
}
