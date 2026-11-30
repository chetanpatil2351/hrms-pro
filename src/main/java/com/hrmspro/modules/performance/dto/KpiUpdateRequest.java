package com.hrmspro.modules.performance.dto;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import com.hrmspro.modules.performance.enums.KpiStatus;

public class KpiUpdateRequest {
    @NotNull
    private UUID id;

    private String name;
    private Double targetValue;
    private Double actualValue;
    private KpiStatus status;

    // getters and setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Double getTargetValue() { return targetValue; }
    public void setTargetValue(Double targetValue) { this.targetValue = targetValue; }
    public Double getActualValue() { return actualValue; }
    public void setActualValue(Double actualValue) { this.actualValue = actualValue; }
    public KpiStatus getStatus() { return status; }
    public void setStatus(KpiStatus status) { this.status = status; }
}
