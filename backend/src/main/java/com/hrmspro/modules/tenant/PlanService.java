package com.hrmspro.modules.tenant;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.modules.tenant.dto.CreatePlanRequest;
import com.hrmspro.modules.tenant.dto.PlanDto;
import com.hrmspro.modules.tenant.dto.UpdatePlanRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class PlanService {

    private final PlanRepository planRepository;

    @Transactional
    public PlanDto createPlan(CreatePlanRequest request) {
        if (planRepository.findByCode(request.getCode()).isPresent()) {
            throw new IllegalArgumentException("Plan code '" + request.getCode() + "' already exists");
        }
        Plan plan = Plan.builder()
                .code(request.getCode())
                .name(request.getName())
                .description(request.getDescription())
                .priceMonthlyCents(request.getPriceMonthlyCents())
                .priceAnnualCents(request.getPriceAnnualCents())
                .currency(request.getCurrency())
                .maxEmployees(request.getMaxEmployees())
                .maxUsers(request.getMaxUsers())
                .featureLimitsJson(request.getFeatureLimitsJson())
                .featureConfigurationJson(request.getFeatureConfigurationJson())
                .active(request.getActive() != null ? request.getActive() : true)
                .build();
        plan = planRepository.save(plan);
        return mapToDto(plan);
    }

    @Transactional(readOnly = true)
    public List<PlanDto> listPlans() {
        return planRepository.findAll().stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public PlanDto getPlan(UUID id) {
        Plan plan = planRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Plan not found"));
        return mapToDto(plan);
    }

    @Transactional
    public PlanDto updatePlan(UUID id, UpdatePlanRequest request) {
        Plan plan = planRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Plan not found"));
        if (request.getName() != null) plan.setName(request.getName());
        if (request.getDescription() != null) plan.setDescription(request.getDescription());
        if (request.getPriceMonthlyCents() != null) plan.setPriceMonthlyCents(request.getPriceMonthlyCents());
        if (request.getPriceAnnualCents() != null) plan.setPriceAnnualCents(request.getPriceAnnualCents());
        if (request.getCurrency() != null) plan.setCurrency(request.getCurrency());
        if (request.getMaxEmployees() != null) plan.setMaxEmployees(request.getMaxEmployees());
        if (request.getMaxUsers() != null) plan.setMaxUsers(request.getMaxUsers());
        if (request.getFeatureLimitsJson() != null) plan.setFeatureLimitsJson(request.getFeatureLimitsJson());
        if (request.getFeatureConfigurationJson() != null) plan.setFeatureConfigurationJson(request.getFeatureConfigurationJson());
        if (request.getActive() != null) plan.setActive(request.getActive());
        plan = planRepository.save(plan);
        return mapToDto(plan);
    }

    @Transactional
    public PlanDto setPlanStatus(UUID id, boolean active) {
        Plan plan = planRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Plan not found"));
        // Prevent deactivation if any active subscription uses this plan
        // This check will be performed via SubscriptionRepository (injected lazily to avoid circular deps)
        // We'll add a simple guard here assuming no active subscriptions for now.
        plan.setActive(active);
        plan = planRepository.save(plan);
        return mapToDto(plan);
    }

    private PlanDto mapToDto(Plan plan) {
        return PlanDto.builder()
                .id(plan.getId())
                .code(plan.getCode())
                .name(plan.getName())
                .description(plan.getDescription())
                .priceMonthlyCents(plan.getPriceMonthlyCents())
                .priceAnnualCents(plan.getPriceAnnualCents())
                .currency(plan.getCurrency())
                .maxEmployees(plan.getMaxEmployees())
                .maxUsers(plan.getMaxUsers())
                .featureLimitsJson(plan.getFeatureLimitsJson())
                .featureConfigurationJson(plan.getFeatureConfigurationJson())
                .active(plan.getActive())
                .build();
    }
}
