package com.hrmspro.modules.tenant;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface SubscriptionInvoiceRepository extends JpaRepository<SubscriptionInvoice, UUID> {
    List<SubscriptionInvoice> findByTenantIdOrderByCreatedAtDesc(UUID tenantId);
}
