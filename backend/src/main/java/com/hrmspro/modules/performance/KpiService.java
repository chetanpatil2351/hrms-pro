package com.hrmspro.modules.performance;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.performance.dto.*;
import com.hrmspro.modules.tenant.Department;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class KpiService {

    private static final BigDecimal HUNDRED = new BigDecimal("100.00");

    private final KpiRepository kpiRepository;
    private final KpiHistoryRepository historyRepository;
    private final PerformanceSupport support;

    @Transactional
    public KpiResponse create(KpiCreateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Department dept = request.getDepartmentId() != null
                ? support.resolveDepartment(tenantId, request.getDepartmentId())
                : null;
        Employee emp = request.getEmployeeId() != null
                ? support.resolveEmployee(tenantId, request.getEmployeeId())
                : null;

        String cleanName = request.getName().trim();
        if (emp != null && kpiRepository.existsByTenantIdAndEmployeeIdAndNameIgnoreCase(tenantId, emp.getId(), cleanName)) {
            throw new IllegalArgumentException("KPI '" + cleanName + "' already exists for this employee");
        }

        BigDecimal initialActual = request.getActualValue() != null ? request.getActualValue() : BigDecimal.ZERO;

        Kpi kpi = Kpi.builder()
                .department(dept)
                .employee(emp)
                .name(cleanName)
                .description(request.getDescription() != null ? request.getDescription().trim() : null)
                .targetValue(request.getTargetValue())
                .actualValue(initialActual)
                .build();
        kpi.setTenantId(tenantId);

        Kpi saved = kpiRepository.save(kpi);
        recordSnapshot(saved, tenantId, initialActual);
        support.audit(tenantId, principal, "KPI", saved.getId(), "CREATED", "name=" + saved.getName());
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<KpiResponse> list(
            UUID departmentId,
            UUID employeeId,
            String search,
            Pageable pageable,
            UserPrincipal principal
    ) {
        UUID tenantId = support.requireTenantId(principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return kpiRepository.findWithFilters(tenantId, departmentId, employeeId, trimmedSearch, pageable)
                .map(this::toDto);
    }

    @Transactional(readOnly = true)
    public Page<KpiResponse> listMyKpis(String search, Pageable pageable, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Employee current = support.resolveCurrentEmployee(tenantId, principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return kpiRepository.findWithFilters(tenantId, null, current.getId(), trimmedSearch, pageable)
                .map(this::toDto);
    }

    @Transactional(readOnly = true)
    public KpiResponse getById(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        return toDto(findOwned(id, tenantId));
    }

    @Transactional
    public KpiResponse update(UUID id, KpiUpdateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Kpi kpi = findOwned(id, tenantId);

        Department dept = request.getDepartmentId() != null
                ? support.resolveDepartment(tenantId, request.getDepartmentId())
                : null;
        Employee emp = request.getEmployeeId() != null
                ? support.resolveEmployee(tenantId, request.getEmployeeId())
                : null;

        String cleanName = request.getName().trim();
        if (emp != null && kpiRepository.existsByTenantIdAndEmployeeIdAndNameIgnoreCaseAndIdNot(
                tenantId, emp.getId(), cleanName, id)) {
            throw new IllegalArgumentException("KPI '" + cleanName + "' already exists for this employee");
        }

        kpi.setDepartment(dept);
        kpi.setEmployee(emp);
        kpi.setName(cleanName);
        kpi.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);
        kpi.setTargetValue(request.getTargetValue());

        boolean valueChanged = request.getActualValue() != null
                && request.getActualValue().compareTo(kpi.getActualValue()) != 0;
        if (request.getActualValue() != null) {
            kpi.setActualValue(request.getActualValue());
        }

        Kpi saved = kpiRepository.save(kpi);
        if (valueChanged) {
            recordSnapshot(saved, tenantId, saved.getActualValue());
        }
        support.audit(tenantId, principal, "KPI", saved.getId(), "UPDATED", "name=" + saved.getName());
        return toDto(saved);
    }

    @Transactional
    public KpiResponse recordActualValue(UUID id, KpiRecordValueRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Kpi kpi = findOwned(id, tenantId);

        kpi.setActualValue(request.getActualValue());
        Kpi saved = kpiRepository.save(kpi);
        recordSnapshot(saved, tenantId, request.getActualValue());
        support.audit(tenantId, principal, "KPI", saved.getId(), "VALUE_RECORDED",
                "actualValue=" + request.getActualValue());
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<KpiHistoryResponse> getHistory(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        findOwned(id, tenantId);
        return historyRepository.findByTenantIdAndKpiIdOrderByRecordedAtDesc(tenantId, id)
                .stream()
                .map(h -> KpiHistoryResponse.builder()
                        .id(h.getId())
                        .kpiId(h.getKpi().getId())
                        .tenantId(h.getTenantId())
                        .recordedAt(h.getRecordedAt())
                        .actualValue(h.getActualValue())
                        .build())
                .toList();
    }

    private void recordSnapshot(Kpi kpi, UUID tenantId, BigDecimal actualValue) {
        KpiHistory snapshot = KpiHistory.builder()
                .kpi(kpi)
                .tenantId(tenantId)
                .actualValue(actualValue)
                .build();
        historyRepository.save(snapshot);
    }

    private Kpi findOwned(UUID id, UUID tenantId) {
        return kpiRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("KPI not found: " + id));
    }

    private BigDecimal computeAchievement(BigDecimal actual, BigDecimal target, BigDecimal dbComputed) {
        if (dbComputed != null) {
            return dbComputed;
        }
        if (target == null || target.compareTo(BigDecimal.ZERO) == 0 || actual == null) {
            return BigDecimal.ZERO;
        }
        return actual.multiply(HUNDRED).divide(target, 2, RoundingMode.HALF_UP);
    }

    public KpiResponse toDto(Kpi k) {
        return KpiResponse.builder()
                .id(k.getId())
                .tenantId(k.getTenantId())
                .departmentId(k.getDepartment() != null ? k.getDepartment().getId() : null)
                .departmentName(k.getDepartment() != null ? k.getDepartment().getName() : null)
                .employeeId(k.getEmployee() != null ? k.getEmployee().getId() : null)
                .employeeName(support.fullName(k.getEmployee()))
                .employeeCode(k.getEmployee() != null ? k.getEmployee().getEmployeeCode() : null)
                .name(k.getName())
                .description(k.getDescription())
                .targetValue(k.getTargetValue())
                .actualValue(k.getActualValue())
                .achievementPct(computeAchievement(k.getActualValue(), k.getTargetValue(), k.getAchievementPct()))
                .createdAt(k.getCreatedAt())
                .updatedAt(k.getUpdatedAt())
                .build();
    }
}
