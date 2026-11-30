package com.hrmspro.modules.performance;

import com.hrmspro.common.base.BaseTenantEntity;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.tenant.Department;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@Entity
@Table(name = "kpis")
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Kpi extends BaseTenantEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    private Department department;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "employee_id")
    private Employee employee;

    @Column(name = "name", nullable = false, length = 200)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "target_value", nullable = false, precision = 12, scale = 2)
    private BigDecimal targetValue;

    @Builder.Default
    @Column(name = "actual_value", nullable = false, precision = 12, scale = 2)
    private BigDecimal actualValue = BigDecimal.ZERO;

    @Column(name = "achievement_pct", precision = 5, scale = 2, insertable = false, updatable = false)
    private BigDecimal achievementPct;
}
