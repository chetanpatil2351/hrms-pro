package com.hrmspro.modules.performance.repository;

import com.hrmspro.modules.performance.entity.PerformanceReview;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface PerformanceReviewRepository extends JpaRepository<PerformanceReview, UUID> {
    Optional<PerformanceReview> findByIdAndTenantId(UUID id, UUID tenantId);
    Page<PerformanceReview> findAllByTenantId(UUID tenantId, Pageable pageable);
    // Additional queries can be added for status filtering, employee filtering, etc.
}
