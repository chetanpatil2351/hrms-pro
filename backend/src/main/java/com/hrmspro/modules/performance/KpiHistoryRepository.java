package com.hrmspro.modules.performance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface KpiHistoryRepository extends JpaRepository<KpiHistory, UUID> {

    List<KpiHistory> findByTenantIdAndKpiIdOrderByRecordedAtDesc(UUID tenantId, UUID kpiId);
}
