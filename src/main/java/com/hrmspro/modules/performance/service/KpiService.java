package com.hrmspro.modules.performance.service;

import com.hrmspro.modules.performance.dto.KpiCreateRequest;
import com.hrmspro.modules.performance.dto.KpiResponse;
import com.hrmspro.modules.performance.dto.KpiUpdateRequest;
import com.hrmspro.modules.performance.entity.Kpi;
import com.hrmspro.modules.performance.enums.KpiStatus;
import com.hrmspro.modules.performance.repository.KpiRepository;
import com.hrmspro.security.TenantContextHolder;
import com.hrmspro.security.PermissionChecker;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
public class KpiService {
    @Autowired
    private KpiRepository kpiRepository;

    @Autowired
    private PermissionChecker permissionChecker;

    public KpiResponse createKpi(KpiCreateRequest request) {
        permissionChecker.checkPermission("PERM_performance:kpi:create");
        UUID tenantId = TenantContextHolder.getTenantId();
        Kpi kpi = new Kpi();
        kpi.setTenantId(tenantId);
        kpi.setEmployeeId(request.getEmployeeId());
        kpi.setName(request.getName());
        kpi.setTargetValue(request.getTargetValue());
        kpi.setStatus(KpiStatus.DRAFT);
        kpi.setCreatedAt(Instant.now());
        Kpi saved = kpiRepository.save(kpi);
        return toResponse(saved);
    }

    public KpiResponse updateKpi(KpiUpdateRequest request) {
        permissionChecker.checkPermission("PERM_performance:kpi:update");
        UUID tenantId = TenantContextHolder.getTenantId();
        Kpi kpi = kpiRepository.findByIdAndTenantId(request.getId(), tenantId)
                .orElseThrow(() -> new RuntimeException("KPI not found"));
        if (request.getName() != null) kpi.setName(request.getName());
        if (request.getTargetValue() != null) kpi.setTargetValue(request.getTargetValue());
        if (request.getActualValue() != null) kpi.setActualValue(request.getActualValue());
        if (request.getStatus() != null) kpi.setStatus(request.getStatus());
        kpi.setUpdatedAt(Instant.now());
        Kpi saved = kpiRepository.save(kpi);
        return toResponse(saved);
    }

    public KpiResponse getKpi(UUID id) {
        permissionChecker.checkPermission("PERM_performance:kpi:view");
        UUID tenantId = TenantContextHolder.getTenantId();
        Kpi kpi = kpiRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new RuntimeException("KPI not found"));
        return toResponse(kpi);
    }

    public Page<KpiResponse> listKpis(Pageable pageable) {
        permissionChecker.checkPermission("PERM_performance:kpi:list");
        UUID tenantId = TenantContextHolder.getTenantId();
        Page<Kpi> page = kpiRepository.findAllByTenantId(tenantId, pageable);
        return page.map(this::toResponse);
    }

    private KpiResponse toResponse(Kpi kpi) {
        KpiResponse resp = new KpiResponse();
        resp.setId(kpi.getId());
        resp.setEmployeeId(kpi.getEmployeeId());
        resp.setName(kpi.getName());
        resp.setTargetValue(kpi.getTargetValue());
        resp.setActualValue(kpi.getActualValue());
        resp.setStatus(kpi.getStatus() != null ? kpi.getStatus().name() : null);
        resp.setCreatedAt(kpi.getCreatedAt());
        resp.setUpdatedAt(kpi.getUpdatedAt());
        return resp;
    }
}
