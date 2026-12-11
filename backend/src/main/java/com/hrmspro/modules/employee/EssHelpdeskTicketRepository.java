package com.hrmspro.modules.employee;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface EssHelpdeskTicketRepository extends JpaRepository<EssHelpdeskTicket, UUID> {
    List<EssHelpdeskTicket> findByTenantIdOrderByCreatedAtDesc(UUID tenantId);
    List<EssHelpdeskTicket> findByTenantIdAndEmployeeIdOrderByCreatedAtDesc(UUID tenantId, UUID employeeId);
}
