package com.hrmspro.modules.performance.repository;

import com.hrmspro.modules.performance.entity.Kpi;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface KpiRepository extends JpaRepository<Kpi, UUID> {
    Optional<Kpi> findByIdAndTenantId(UUID id, UUID tenantId);
    List<Kpi> findByEmployeeIdAndTenantId(UUID employeeId, UUID tenantId);
    Page<Kpi> findAllByTenantId(UUID tenantId, Pageable pageable);
}
