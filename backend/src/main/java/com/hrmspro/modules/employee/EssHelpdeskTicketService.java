package com.hrmspro.modules.employee;

import com.hrmspro.common.context.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class EssHelpdeskTicketService {

    private final EssHelpdeskTicketRepository repository;

    public EssHelpdeskTicketService(EssHelpdeskTicketRepository repository) {
        this.repository = repository;
    }

    public List<EssHelpdeskTicket> listAll() {
        return repository.findByTenantIdOrderByCreatedAtDesc(TenantContext.getTenantId());
    }

    public List<EssHelpdeskTicket> listForEmployee(UUID employeeId) {
        return repository.findByTenantIdAndEmployeeIdOrderByCreatedAtDesc(TenantContext.getTenantId(), employeeId);
    }

    public EssHelpdeskTicket create(UUID employeeId, String category, String subject, String description, String priority) {
        EssHelpdeskTicket ticket = new EssHelpdeskTicket();
        ticket.setTenantId(TenantContext.getTenantId());
        ticket.setEmployeeId(employeeId);
        ticket.setCategory(category);
        ticket.setSubject(subject);
        ticket.setDescription(description);
        ticket.setPriority(priority != null ? priority : "NORMAL");
        ticket.setStatus("OPEN");
        return repository.save(ticket);
    }

    public EssHelpdeskTicket assign(UUID id, UUID assigneeId) {
        EssHelpdeskTicket ticket = repository.findById(id)
                .filter(t -> t.getTenantId().equals(TenantContext.getTenantId()))
                .orElseThrow(() -> new IllegalArgumentException("Ticket not found"));
        ticket.setAssignedTo(assigneeId);
        if ("OPEN".equals(ticket.getStatus())) {
            ticket.setStatus("IN_PROGRESS");
        }
        return repository.save(ticket);
    }

    public EssHelpdeskTicket resolve(UUID id) {
        EssHelpdeskTicket ticket = repository.findById(id)
                .filter(t -> t.getTenantId().equals(TenantContext.getTenantId()))
                .orElseThrow(() -> new IllegalArgumentException("Ticket not found"));
        ticket.setStatus("RESOLVED");
        ticket.setResolvedAt(Instant.now());
        return repository.save(ticket);
    }
}
