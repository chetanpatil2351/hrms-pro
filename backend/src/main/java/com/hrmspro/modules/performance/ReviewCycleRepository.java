package com.hrmspro.modules.performance;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface ReviewCycleRepository extends JpaRepository<ReviewCycle, UUID> {

    Optional<ReviewCycle> findByIdAndTenantId(UUID id, UUID tenantId);

    Optional<ReviewCycle> findByTenantIdAndActiveTrue(UUID tenantId);

    boolean existsByTenantIdAndNameIgnoreCase(UUID tenantId, String name);

    boolean existsByTenantIdAndNameIgnoreCaseAndIdNot(UUID tenantId, String name, UUID id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE ReviewCycle c SET c.active = false WHERE c.tenantId = :tenantId AND c.active = true")
    int deactivateActiveCycles(@Param("tenantId") UUID tenantId);

    @Query("""
        SELECT c FROM ReviewCycle c
        WHERE c.tenantId = :tenantId
        AND (:active IS NULL OR c.active = :active)
        AND (:search IS NULL OR :search = '' OR LOWER(c.name) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<ReviewCycle> findWithFilters(
            @Param("tenantId") UUID tenantId,
            @Param("active") Boolean active,
            @Param("search") String search,
            Pageable pageable);
}
