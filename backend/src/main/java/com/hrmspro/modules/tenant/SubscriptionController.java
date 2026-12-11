package com.hrmspro.modules.tenant;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.tenant.dto.CreateSubscriptionRequest;
import com.hrmspro.modules.tenant.dto.SubscriptionDto;
import com.hrmspro.modules.tenant.dto.UpdateSubscriptionRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * Billing & Subscription REST API.
 */
@RestController
@RequestMapping("/api/v1/billing")
@RequiredArgsConstructor
@Tag(name = "Billing", description = "Subscription lifecycle and payment webhook endpoints")
public class SubscriptionController {

    private final SubscriptionService subscriptionService;

    @PostMapping("/subscriptions")
    @PreAuthorize("hasAuthority('PERM_subscription:create') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Create a new subscription for the current tenant")
    public ResponseEntity<ApiResponse<SubscriptionDto>> createSubscription(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateSubscriptionRequest request) {
        UUID tenantId = resolveAuthenticatedTenantId(principal, true);
        SubscriptionDto dto = subscriptionService.createSubscription(tenantId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(dto, "Subscription created"));
    }

    @GetMapping("/subscriptions/current")
    @PreAuthorize("hasAuthority('PERM_subscription:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Get current tenant subscription details")
    public ResponseEntity<ApiResponse<SubscriptionDto>> getCurrentSubscription(
            @AuthenticationPrincipal UserPrincipal principal) {
        UUID tenantId = resolveAuthenticatedTenantId(principal, true);
        SubscriptionDto dto = subscriptionService.getCurrentSubscription(tenantId);
        return ResponseEntity.ok(ApiResponse.success(dto, "Current subscription retrieved"));
    }

    @GetMapping("/subscriptions/{id}")
    @PreAuthorize("hasAuthority('PERM_subscription:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Get subscription details by ID")
    public ResponseEntity<ApiResponse<SubscriptionDto>> getSubscription(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id) {
        boolean superAdmin = isSuperAdmin(principal);
        UUID tenantId = resolveAuthenticatedTenantId(principal, !superAdmin);
        SubscriptionDto dto = subscriptionService.getSubscription(tenantId, id);
        return ResponseEntity.ok(ApiResponse.success(dto, "Subscription retrieved"));
    }

    @PutMapping("/subscriptions/{id}")
    @PreAuthorize("hasAuthority('PERM_subscription:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Update subscription (plan change, auto‑renew flag, etc.)")
    public ResponseEntity<ApiResponse<SubscriptionDto>> updateSubscription(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateSubscriptionRequest request) {
        boolean superAdmin = isSuperAdmin(principal);
        UUID tenantId = resolveAuthenticatedTenantId(principal, !superAdmin);
        SubscriptionDto dto = subscriptionService.updateSubscription(tenantId, id, request);
        return ResponseEntity.ok(ApiResponse.success(dto, "Subscription updated"));
    }

    @DeleteMapping("/subscriptions/{id}")
    @PreAuthorize("hasAuthority('PERM_subscription:cancel') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN')")
    @Operation(summary = "Cancel a subscription with a reason")
    public ResponseEntity<ApiResponse<SubscriptionDto>> cancelSubscription(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestParam(required = false) String reason) {
        boolean superAdmin = isSuperAdmin(principal);
        UUID tenantId = resolveAuthenticatedTenantId(principal, !superAdmin);
        SubscriptionDto dto = subscriptionService.cancelSubscription(tenantId, id, reason);
        return ResponseEntity.ok(ApiResponse.success(dto, "Subscription cancelled"));
    }

    @PostMapping("/webhook")
    @Operation(summary = "Payment provider webhook – idempotent processing")
    public ResponseEntity<Void> paymentWebhook(
            @RequestHeader("Stripe-Signature") String stripeSignature,
            @RequestBody String payload) {
        if (!subscriptionService.verifyAndProcessWebhook(payload, stripeSignature)) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok().build();
    }

    private UUID resolveAuthenticatedTenantId(UserPrincipal principal, boolean required) {
        UUID principalTenantId = principal != null ? principal.getTenantId() : null;
        UUID contextTenantId = TenantContext.getTenantId();
        if (principalTenantId != null && contextTenantId != null && !principalTenantId.equals(contextTenantId)) {
            throw new AccessDeniedException("Authenticated tenant context mismatch");
        }
        UUID tenantId = principalTenantId != null ? principalTenantId : contextTenantId;
        if (tenantId == null && required) {
            throw new AccessDeniedException("Tenant context not initialized for subscription access");
        }
        return tenantId;
    }

    private boolean isSuperAdmin(UserPrincipal principal) {
        if (principal != null && principal.getAuthorities() != null
                && principal.getAuthorities().stream()
                .anyMatch(a -> "ROLE_SUPER_ADMIN".equals(a.getAuthority()))) {
            return true;
        }
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_SUPER_ADMIN".equals(a.getAuthority()));
    }
}
