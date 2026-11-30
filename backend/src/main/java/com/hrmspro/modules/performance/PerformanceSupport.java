package com.hrmspro.modules.performance;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.notifications.NotificationPriority;
import com.hrmspro.modules.notifications.NotificationType;
import com.hrmspro.modules.notifications.event.NotificationEvent;
import com.hrmspro.modules.tenant.Department;
import com.hrmspro.modules.tenant.DepartmentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class PerformanceSupport {

    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;
    private final ApplicationEventPublisher eventPublisher;

    public UUID requireTenantId(UserPrincipal principal) {
        UUID tenantId = TenantContext.getTenantId();
        if (tenantId == null && principal != null) {
            tenantId = principal.getTenantId();
        }
        if (tenantId == null) {
            throw new IllegalStateException("Tenant context is not set");
        }
        if (principal != null && principal.getTenantId() != null && !principal.getTenantId().equals(tenantId)) {
            throw new AccessDeniedException("Cross-tenant access is denied");
        }
        return tenantId;
    }

    public Employee resolveEmployee(UUID tenantId, UUID employeeId) {
        return employeeRepository.findByIdAndTenantId(employeeId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found in active company: " + employeeId));
    }

    public Employee resolveCurrentEmployee(UUID tenantId, UserPrincipal principal) {
        if (principal == null || principal.getUserId() == null) {
            throw new AccessDeniedException("Authenticated user context is required");
        }
        return employeeRepository.findByTenantIdAndUserId(tenantId, principal.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile not found for authenticated user"));
    }

    public Department resolveDepartment(UUID tenantId, UUID departmentId) {
        return departmentRepository.findById(departmentId)
                .filter(d -> tenantId.equals(d.getTenantId()))
                .orElseThrow(() -> new ResourceNotFoundException("Department not found in active company: " + departmentId));
    }

    public boolean isHrOrAdmin(UserPrincipal principal) {
        if (principal == null || principal.getAuthorities() == null) {
            return false;
        }
        return principal.getAuthorities().stream().anyMatch(a -> {
            String auth = a.getAuthority();
            return "ROLE_COMPANY_ADMIN".equals(auth)
                    || "ROLE_SUPER_ADMIN".equals(auth)
                    || "ROLE_HR_MANAGER".equals(auth);
        });
    }

    public String fullName(Employee employee) {
        if (employee == null) {
            return null;
        }
        return (employee.getFirstName() + " " + employee.getLastName()).trim();
    }

    public void audit(UUID tenantId, UserPrincipal principal, String entityType, UUID entityId, String action, String details) {
        UUID actorUserId = principal != null ? principal.getUserId() : null;
        log.info("PERFORMANCE_AUDIT tenantId={} actorUserId={} entityType={} entityId={} action={} details={}",
                tenantId, actorUserId, entityType, entityId, action, details);
    }

    public void notifyEmployee(
            UUID tenantId,
            Employee recipient,
            NotificationType type,
            NotificationPriority priority,
            String title,
            String message,
            String relatedEntity,
            UUID relatedEntityId
    ) {
        if (recipient == null || recipient.getId() == null || !tenantId.equals(recipient.getTenantId())) {
            return;
        }
        eventPublisher.publishEvent(NotificationEvent.builder()
                .tenantId(tenantId)
                .recipientId(recipient.getId())
                .type(type)
                .priority(priority != null ? priority : NotificationPriority.NORMAL)
                .title(title)
                .message(message)
                .relatedEntity(relatedEntity)
                .relatedEntityId(relatedEntityId)
                .actionUrl("/performance")
                .build());
    }
}
