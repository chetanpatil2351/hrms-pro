package com.hrmspro.modules.recruitment;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.recruitment.dto.OfferCreateRequest;
import com.hrmspro.modules.recruitment.dto.OfferResponse;
import com.hrmspro.modules.recruitment.dto.OfferStatusUpdateRequest;
import com.hrmspro.modules.recruitment.dto.OfferUpdateRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/recruitment/offers")
@RequiredArgsConstructor
@Tag(name = "Recruitment - Offers", description = "Endpoints for creating and managing job offers")
public class OfferController {

    private final OfferService offerService;

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_recruitment:offer:create') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Create a job offer for an application")
    public ResponseEntity<ApiResponse<OfferResponse>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody OfferCreateRequest request
    ) {
        OfferResponse created = offerService.create(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Job offer created successfully"));
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_recruitment:offer:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "List job offers with filtering, search, and pagination")
    public ResponseEntity<ApiResponse<Page<OfferResponse>>> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) OfferStatus status,
            @RequestParam(required = false) UUID applicationId,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                offerService.list(status, applicationId, search, pageable, principal),
                "Offers retrieved"
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:offer:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Get offer details by ID")
    public ResponseEntity<ApiResponse<OfferResponse>> getById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(offerService.getById(id, principal), "Offer retrieved"));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:offer:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Update salary or start date of a PENDING offer")
    public ResponseEntity<ApiResponse<OfferResponse>> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody OfferUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(offerService.update(id, request, principal), "Offer updated"));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('PERM_recruitment:offer:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Transition job offer status")
    public ResponseEntity<ApiResponse<OfferResponse>> updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody OfferStatusUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                offerService.updateStatus(id, request.getStatus(), principal),
                "Offer status updated"
        ));
    }

    @PostMapping("/{id}/accept")
    @PreAuthorize("hasAuthority('PERM_recruitment:offer:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Mark job offer as accepted")
    public ResponseEntity<ApiResponse<OfferResponse>> accept(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                offerService.updateStatus(id, OfferStatus.ACCEPTED, principal),
                "Offer accepted"
        ));
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasAuthority('PERM_recruitment:offer:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Mark job offer as rejected")
    public ResponseEntity<ApiResponse<OfferResponse>> reject(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                offerService.updateStatus(id, OfferStatus.REJECTED, principal),
                "Offer rejected"
        ));
    }

    @PostMapping("/{id}/withdraw")
    @PreAuthorize("hasAuthority('PERM_recruitment:offer:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Withdraw a pending job offer")
    public ResponseEntity<ApiResponse<OfferResponse>> withdraw(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                offerService.updateStatus(id, OfferStatus.WITHDRAWN, principal),
                "Offer withdrawn"
        ));
    }

    @PostMapping("/{id}/onboard")
    @PreAuthorize("hasAuthority('PERM_recruitment:offer:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Onboard an accepted job offer into Employee Management")
    public ResponseEntity<ApiResponse<OfferResponse>> onboard(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestParam(required = false) String employeeCode
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                offerService.onboardAcceptedOffer(id, employeeCode, principal),
                "Candidate onboarded as employee"
        ));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:offer:delete') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Delete a non-accepted offer")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        offerService.delete(id, principal);
        return ResponseEntity.ok(ApiResponse.success(null, "Offer deleted"));
    }
}
