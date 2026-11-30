package com.hrmspro.modules.performance.repository;

import com.hrmspro.modules.performance.entity.Feedback;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface FeedbackRepository extends JpaRepository<Feedback, UUID> {
    Optional<Feedback> findByIdAndTenantId(UUID id, UUID tenantId);
    Page<Feedback> findAllByTenantId(UUID tenantId, Pageable pageable);
    // Additional methods, e.g., by employeeId, reviewerId can be added as needed
}
