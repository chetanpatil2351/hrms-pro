package com.hrmspro.modules.employee;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.common.context.TenantContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/ess/tickets")
public class EssHelpdeskTicketController {

    private final EssHelpdeskTicketRepository repository;

    public EssHelpdeskTicketController(EssHelpdeskTicketRepository repository) {
        this.repository = repository;
    }

    public record CreateTicketRequest(UUID employeeId, String category, String subject, String description, String priority) {}

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'OWNER')")
    public ResponseEntity<ApiResponse<List<EssHelpdeskTicket>>> listAll() {
        return ResponseEntity.ok(ApiResponse.success(
                repository.findByTenantIdOrderByCreatedAtDesc(TenantContext.getTenantId())));
    }

    @GetMapping("/employee/{employeeId}")
    public ResponseEntity<ApiResponse<List<EssHelpdeskTicket>>> listForEmployee(@PathVariable UUID employeeId) {
        return ResponseEntity.ok(ApiResponse.success(
                repository.findByTenantIdAndEmployeeIdOrderByCreatedAtDesc(TenantContext.getTenantId(), employeeId)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<EssHelpdeskTicket>> create(@RequestBody CreateTicketRequest req) {
        EssHelpdeskTicket ticket = new EssHelpdeskTicket();
        ticket.setTenantId(TenantContext.getTenantId());
        ticket.setEmployeeId(req.employeeId());
        ticket.setCategory(req.category());
        ticket.setSubject(req.subject());
        ticket.setDescription(req.description());
        ticket.setPriority(req.priority() != null ? req.priority() : "NORMAL");
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(repository.save(ticket)));
    }

    @PatchMapping("/{id}/resolve")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'OWNER')")
    public ResponseEntity<ApiResponse<EssHelpdeskTicket>> resolve(@PathVariable UUID id) {
        EssHelpdeskTicket ticket = repository.findById(id)
                .filter(t -> t.getTenantId().equals(TenantContext.getTenantId()))
                .orElseThrow(() -> new IllegalArgumentException("Ticket not found"));
        ticket.setStatus("RESOLVED");
        ticket.setResolvedAt(Instant.now());
        return ResponseEntity.ok(ApiResponse.success(repository.save(ticket)));
    }
}
