package com.hrmspro.modules.recruitment;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface OfferRepository extends JpaRepository<Offer, UUID> {

    Optional<Offer> findByIdAndTenantId(UUID id, UUID tenantId);

    boolean existsByTenantIdAndApplicationId(UUID tenantId, UUID applicationId);

    boolean existsByTenantIdAndApplicationIdAndStatusIn(UUID tenantId, UUID applicationId, Collection<OfferStatus> statuses);

    long countByTenantId(UUID tenantId);

    long countByTenantIdAndStatus(UUID tenantId, OfferStatus status);

    @Query("""
        SELECT o FROM Offer o
        JOIN o.application a
        JOIN a.candidate c
        JOIN a.posting p
        JOIN p.requisition r
        WHERE o.tenantId = :tenantId
        AND (:status IS NULL OR o.status = :status)
        AND (:applicationId IS NULL OR a.id = :applicationId)
        AND (:search IS NULL OR :search = ''
            OR LOWER(c.firstName) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(c.lastName) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(c.email) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(r.title) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<Offer> findWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("status") OfferStatus status,
            @Param("applicationId") UUID applicationId,
            @Param("search") String search,
            Pageable pageable);
}
