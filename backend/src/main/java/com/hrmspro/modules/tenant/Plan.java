package com.hrmspro.modules.tenant;

import com.hrmspro.common.base.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "plans")
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Plan extends BaseEntity {

    @Column(nullable = false, unique = true, length = 50)
    private String code; // e.g., FREE, BASIC, PROFESSIONAL, ENTERPRISE

    @Column(nullable = false, length = 100)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "price_monthly_cents", nullable = false)
    private Long priceMonthlyCents; // stored as cents to avoid floating errors

    @Column(name = "price_annual_cents", nullable = false)
    private Long priceAnnualCents;
    
    @Builder.Default
    @Column(length = 10, nullable = false)
    private String currency = "USD";

    @Column(name = "max_employees", nullable = false)
    private Integer maxEmployees;

    @Column(name = "max_users", nullable = false)
    private Integer maxUsers;

    @Column(name = "feature_limits", columnDefinition = "TEXT")
    private String featureLimitsJson; // JSON representation of limits per feature

    @Column(name = "feature_configuration", columnDefinition = "TEXT")
    private String featureConfigurationJson; // custom config per plan
    
    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private Boolean active = true;

    // tenantId is inherited from BaseTenantEntity, but plans are global. The tenantId will be null for global plans.
    // To enforce global nature we leave tenantId null and never filter by it.
}
