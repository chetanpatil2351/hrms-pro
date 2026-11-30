package com.hrmspro.modules.recruitment;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface JobRequisitionRepository extends JpaRepository<JobRequisition, UUID> {

    Optional<JobRequisition> findByIdAndTenantId(UUID id, UUID tenantId);

    Page<JobRequisition> findByTenantId(UUID tenantId, Pageable pageable);

    long countByTenantId(UUID tenantId);

    long countByTenantIdAndStatus(UUID tenantId, JobRequisitionStatus status);

    @Query("""
        SELECT r FROM JobRequisition r
        LEFT JOIN r.createdBy cb
        WHERE r.tenantId = :tenantId
        AND (:status IS NULL OR r.status = :status)
        AND (:createdById IS NULL OR cb.id = :createdById)
        AND (:search IS NULL OR :search = ''
            OR LOWER(r.title) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(COALESCE(r.description, '')) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<JobRequisition> findWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("status") JobRequisitionStatus status,
            @Param("createdById") UUID createdById,
            @Param("search") String search,
            Pageable pageable);
}
