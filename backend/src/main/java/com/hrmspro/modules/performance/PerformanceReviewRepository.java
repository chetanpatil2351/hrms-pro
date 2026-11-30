package com.hrmspro.modules.performance;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface PerformanceReviewRepository extends JpaRepository<PerformanceReview, UUID> {

    Optional<PerformanceReview> findByIdAndTenantId(UUID id, UUID tenantId);

    boolean existsByTenantIdAndCycleIdAndEmployeeId(UUID tenantId, UUID cycleId, UUID employeeId);

    long countByTenantId(UUID tenantId);

    long countByTenantIdAndStatus(UUID tenantId, ReviewStatus status);

    long countByTenantIdAndRating(UUID tenantId, PerformanceRating rating);

    @Query("""
        SELECT r FROM PerformanceReview r
        JOIN r.cycle c
        JOIN r.employee e
        JOIN r.manager m
        WHERE r.tenantId = :tenantId
        AND (:cycleId IS NULL OR c.id = :cycleId)
        AND (:employeeId IS NULL OR e.id = :employeeId)
        AND (:managerId IS NULL OR m.id = :managerId)
        AND (:status IS NULL OR r.status = :status)
        AND (:rating IS NULL OR r.rating = :rating)
        AND (:search IS NULL OR :search = ''
            OR LOWER(e.firstName) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(e.lastName) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(c.name) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<PerformanceReview> findWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("cycleId") UUID cycleId,
            @Param("employeeId") UUID employeeId,
            @Param("managerId") UUID managerId,
            @Param("status") ReviewStatus status,
            @Param("rating") PerformanceRating rating,
            @Param("search") String search,
            Pageable pageable);
}
