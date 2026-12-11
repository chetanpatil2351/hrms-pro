package com.hrmspro.modules.tenant;

import com.hrmspro.common.context.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class SubscriptionInvoiceService {

    private final SubscriptionInvoiceRepository repository;

    public SubscriptionInvoiceService(SubscriptionInvoiceRepository repository) {
        this.repository = repository;
    }

    public List<SubscriptionInvoice> listForTenant() {
        return repository.findByTenantIdOrderByCreatedAtDesc(TenantContext.getTenantId());
    }

    public SubscriptionInvoice createInvoice(UUID subscriptionId, String invoiceNumber, BigDecimal amount, String currency, LocalDate periodStart, LocalDate periodEnd) {
        SubscriptionInvoice inv = new SubscriptionInvoice();
        inv.setTenantId(TenantContext.getTenantId());
        inv.setSubscriptionId(subscriptionId);
        inv.setInvoiceNumber(invoiceNumber);
        inv.setAmount(amount);
        inv.setCurrency(currency != null ? currency : "INR");
        inv.setStatus("PENDING");
        inv.setBillingPeriodStart(periodStart);
        inv.setBillingPeriodEnd(periodEnd);
        return repository.save(inv);
    }

    public SubscriptionInvoice markPaid(UUID id) {
        SubscriptionInvoice inv = repository.findById(id)
                .filter(i -> i.getTenantId().equals(TenantContext.getTenantId()))
                .orElseThrow(() -> new IllegalArgumentException("Invoice not found"));
        inv.setStatus("PAID");
        inv.setPaidAt(Instant.now());
        return repository.save(inv);
    }

    public SubscriptionInvoice markFailed(UUID id) {
        SubscriptionInvoice inv = repository.findById(id)
                .filter(i -> i.getTenantId().equals(TenantContext.getTenantId()))
                .orElseThrow(() -> new IllegalArgumentException("Invoice not found"));
        inv.setStatus("FAILED");
        return repository.save(inv);
    }
}
