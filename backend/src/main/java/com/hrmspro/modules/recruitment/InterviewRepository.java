package com.hrmspro.modules.recruitment;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface InterviewRepository extends JpaRepository<Interview, UUID> {

    Optional<Interview> findByIdAndTenantId(UUID id, UUID tenantId);

    boolean existsByTenantIdAndApplicationId(UUID tenantId, UUID applicationId);

    long countByTenantId(UUID tenantId);

    long countByTenantIdAndStatus(UUID tenantId, InterviewStatus status);

    List<Interview> findByTenantIdAndApplicationIdOrderByScheduledAtDesc(UUID tenantId, UUID applicationId);

    @Query("""
        SELECT i FROM Interview i
        JOIN i.application a
        JOIN a.candidate c
        JOIN a.posting p
        JOIN p.requisition r
        LEFT JOIN i.interviewer emp
        WHERE i.tenantId = :tenantId
        AND (cast(:applicationId as uuid) IS NULL OR a.id = :applicationId)
        AND (cast(:interviewerId as uuid) IS NULL OR emp.id = :interviewerId)
        AND (:status IS NULL OR i.status = :status)
        AND (cast(:fromDate as timestamp) IS NULL OR i.scheduledAt >= :fromDate)
        AND (cast(:toDate as timestamp) IS NULL OR i.scheduledAt <= :toDate)
        AND (cast(:search as string) IS NULL OR :search = ''
            OR LOWER(c.firstName) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(c.lastName) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(r.title) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<Interview> findWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("applicationId") UUID applicationId,
            @Param("interviewerId") UUID interviewerId,
            @Param("status") InterviewStatus status,
            @Param("fromDate") Instant fromDate,
            @Param("toDate") Instant toDate,
            @Param("search") String search,
            Pageable pageable);
}
