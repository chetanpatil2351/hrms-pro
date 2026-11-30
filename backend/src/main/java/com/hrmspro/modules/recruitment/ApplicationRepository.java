package com.hrmspro.modules.recruitment;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import com.hrmspro.modules.recruitment.RecruitmentStage;

import java.util.List;
import java.util.UUID;
public interface ApplicationRepository extends JpaRepository<Application, UUID> {

    Optional<Application> findByIdAndTenantId(UUID id, UUID tenantId);

    boolean existsByTenantIdAndCandidateIdAndPostingId(UUID tenantId, UUID candidateId, UUID postingId);

    boolean existsByTenantIdAndCandidateId(UUID tenantId, UUID candidateId);

    boolean existsByTenantIdAndPostingId(UUID tenantId, UUID postingId);

    long countByTenantId(UUID tenantId);

    long countByTenantIdAndStatus(UUID tenantId, ApplicationStatus status);

    long countByTenantIdAndPostingId(UUID tenantId, UUID postingId);

    List<Application> findByTenantIdAndStage(UUID tenantId, RecruitmentStage stage);


    @Query("""
        SELECT a FROM Application a
        JOIN a.candidate c
        JOIN a.posting p
        JOIN p.requisition r
        WHERE a.tenantId = :tenantId
        AND (:status IS NULL OR a.status = :status)
        AND (:postingId IS NULL OR p.id = :postingId)
        AND (:candidateId IS NULL OR c.id = :candidateId)
        AND (:search IS NULL OR :search = ''
            OR LOWER(c.firstName) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(c.lastName) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(c.email) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(r.title) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<Application> findWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("status") ApplicationStatus status,
            @Param("postingId") UUID postingId,
            @Param("candidateId") UUID candidateId,
            @Param("search") String search,
            Pageable pageable);

        @Query("""
            SELECT COUNT(a)
            FROM Application a
            WHERE a.tenantId = :tenantId
            AND a.candidate.id = :candidateId
        """)
        long countByTenantIdAndCandidateId(
                @Param("tenantId") UUID tenantId,
                @Param("candidateId") UUID candidateId
        );
}
