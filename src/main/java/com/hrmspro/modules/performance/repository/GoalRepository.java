package com.hrmspro.modules.performance.repository;

import com.hrmspro.modules.performance.entity.Goal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GoalRepository extends JpaRepository<Goal, UUID> {
    Optional<Goal> findByIdAndTenantId(UUID id, UUID tenantId);
    List<Goal> findByEmployeeIdAndTenantId(UUID employeeId, UUID tenantId);
    Page<Goal> findAllByTenantId(UUID tenantId, Pageable pageable);
}
