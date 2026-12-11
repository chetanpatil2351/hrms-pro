package com.hrmspro.modules.reports;

import com.hrmspro.common.context.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class SavedReportService {

    private final SavedReportRepository repository;

    public SavedReportService(SavedReportRepository repository) {
        this.repository = repository;
    }

    public List<SavedReport> list() {
        return repository.findByTenantIdOrderByCreatedAtDesc(TenantContext.getTenantId());
    }

    public SavedReport create(UUID createdBy, String name, String reportType, String filtersJson, String scheduleCron) {
        SavedReport report = new SavedReport();
        report.setTenantId(TenantContext.getTenantId());
        report.setCreatedBy(createdBy);
        report.setName(name);
        report.setReportType(reportType);
        report.setFiltersJson(filtersJson != null ? filtersJson : "{}");
        report.setScheduleCron(scheduleCron);
        return repository.save(report);
    }

    public SavedReport markExecuted(UUID id) {
        SavedReport report = repository.findById(id)
                .filter(r -> r.getTenantId().equals(TenantContext.getTenantId()))
                .orElseThrow(() -> new IllegalArgumentException("Saved report not found"));
        report.setLastRunAt(Instant.now());
        return repository.save(report);
    }

    public void delete(UUID id) {
        SavedReport report = repository.findById(id)
                .filter(r -> r.getTenantId().equals(TenantContext.getTenantId()))
                .orElseThrow(() -> new IllegalArgumentException("Saved report not found"));
        repository.delete(report);
    }
}
