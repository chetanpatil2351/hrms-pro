package com.hrmspro.modules.reports;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface SavedReportRepository extends JpaRepository<SavedReport, UUID> {
    List<SavedReport> findByTenantIdOrderByCreatedAtDesc(UUID tenantId);
}
