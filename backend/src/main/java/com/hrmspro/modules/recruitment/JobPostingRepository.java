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
public interface JobPostingRepository extends JpaRepository<JobPosting, UUID> {

    Optional<JobPosting> findByIdAndTenantId(UUID id, UUID tenantId);

    long countByTenantId(UUID tenantId);

    long countByTenantIdAndStatus(UUID tenantId, JobPostingStatus status);

    long countByTenantIdAndRequisitionId(UUID tenantId, UUID requisitionId);

    boolean existsByTenantIdAndRequisitionId(UUID tenantId, UUID requisitionId);

    @Query("""
        SELECT p FROM JobPosting p
        JOIN p.requisition r
        WHERE p.tenantId = :tenantId
        AND (:status IS NULL OR p.status = :status)
        AND (:requisitionId IS NULL OR r.id = :requisitionId)
        AND (:search IS NULL OR :search = ''
            OR LOWER(r.title) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(COALESCE(r.description, '')) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(COALESCE(p.location, '')) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<JobPosting> findWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("status") JobPostingStatus status,
            @Param("requisitionId") UUID requisitionId,
            @Param("search") String search,
            Pageable pageable);
}
