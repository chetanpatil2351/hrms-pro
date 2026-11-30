package com.hrmspro.modules.performance.repository;

import com.hrmspro.modules.performance.entity.ReviewCycle;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface ReviewCycleRepository extends JpaRepository<ReviewCycle, UUID> {
    Optional<ReviewCycle> findByIdAndTenantId(UUID id, UUID tenantId);
    Page<ReviewCycle> findAllByTenantId(UUID tenantId, Pageable pageable);
}
