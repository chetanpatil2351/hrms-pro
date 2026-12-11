package com.hrmspro.modules.tenant;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.common.context.TenantContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/subscriptions/invoices")
public class SubscriptionInvoiceController {

    private final SubscriptionInvoiceRepository repository;

    public SubscriptionInvoiceController(SubscriptionInvoiceRepository repository) {
        this.repository = repository;
    }

    public record CreateInvoiceRequest(UUID subscriptionId, String invoiceNumber, BigDecimal amount, String currency, LocalDate billingPeriodStart, LocalDate billingPeriodEnd) {}

    @GetMapping
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'ACCOUNTANT', 'PAYROLL_MANAGER', 'ADMIN', 'OWNER', 'FINANCE')")
    public ResponseEntity<ApiResponse<List<SubscriptionInvoice>>> list() {
        return ResponseEntity.ok(ApiResponse.success(
                repository.findByTenantIdOrderByCreatedAtDesc(TenantContext.getTenantId())));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'ACCOUNTANT', 'PAYROLL_MANAGER', 'ADMIN', 'OWNER', 'FINANCE')")
    public ResponseEntity<ApiResponse<SubscriptionInvoice>> create(@RequestBody CreateInvoiceRequest req) {
        SubscriptionInvoice inv = new SubscriptionInvoice();
        inv.setTenantId(TenantContext.getTenantId());
        inv.setSubscriptionId(req.subscriptionId());
        inv.setInvoiceNumber(req.invoiceNumber());
        inv.setAmount(req.amount());
        inv.setCurrency(req.currency() != null ? req.currency() : "INR");
        inv.setBillingPeriodStart(req.billingPeriodStart());
        inv.setBillingPeriodEnd(req.billingPeriodEnd());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(repository.save(inv)));
    }

    @PatchMapping("/{id}/pay")
    @PreAuthorize("hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'ACCOUNTANT', 'PAYROLL_MANAGER', 'ADMIN', 'OWNER', 'FINANCE')")
    public ResponseEntity<ApiResponse<SubscriptionInvoice>> markPaid(@PathVariable UUID id) {
        SubscriptionInvoice inv = repository.findById(id)
                .filter(i -> i.getTenantId().equals(TenantContext.getTenantId()))
                .orElseThrow(() -> new IllegalArgumentException("Invoice not found"));
        inv.setStatus("PAID");
        inv.setPaidAt(Instant.now());
        return ResponseEntity.ok(ApiResponse.success(repository.save(inv)));
    }
}
