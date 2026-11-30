package com.hrmspro.modules.recruitment;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.recruitment.dto.CandidateCreateRequest;
import com.hrmspro.modules.recruitment.dto.CandidateResponse;
import com.hrmspro.modules.recruitment.dto.CandidateUpdateRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/recruitment/candidates")
@RequiredArgsConstructor
@Tag(name = "Recruitment - Candidates", description = "Endpoints for candidate profiles, search, and resume management")
public class CandidateController {

    private final CandidateService candidateService;

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_recruitment:candidate:create') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Register a new candidate profile")
    public ResponseEntity<ApiResponse<CandidateResponse>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CandidateCreateRequest request
    ) {
        CandidateResponse created = candidateService.create(request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Candidate created successfully"));
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_recruitment:candidate:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "List and search candidates with pagination")
    public ResponseEntity<ApiResponse<Page<CandidateResponse>>> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(candidateService.list(search, pageable, principal), "Candidates retrieved"));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:candidate:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Get candidate profile by ID")
    public ResponseEntity<ApiResponse<CandidateResponse>> getById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.success(candidateService.getById(id, principal), "Candidate retrieved"));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:candidate:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Update candidate profile")
    public ResponseEntity<ApiResponse<CandidateResponse>> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody CandidateUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(candidateService.update(id, request, principal), "Candidate updated"));
    }

    @PostMapping(value = "/{id}/resume", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('PERM_recruitment:candidate:update') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Upload candidate resume file")
    public ResponseEntity<ApiResponse<CandidateResponse>> uploadResume(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @RequestParam("file") MultipartFile file
    ) throws IOException {
        return ResponseEntity.ok(ApiResponse.success(candidateService.uploadResume(id, file, principal), "Resume uploaded successfully"));
    }

    @GetMapping("/{id}/resume/download")
    @PreAuthorize("hasAuthority('PERM_recruitment:candidate:read') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Download uploaded resume file for a candidate")
    public ResponseEntity<Resource> downloadResume(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) throws IOException {
        CandidateService.ResumeFileData data = candidateService.downloadLatestResume(id, principal);
        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(data.contentType());
        } catch (Exception e) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + data.fileName() + "\"")
                .body(data.resource());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_recruitment:candidate:delete') or hasAnyRole('COMPANY_ADMIN', 'SUPER_ADMIN', 'HR_MANAGER')")
    @Operation(summary = "Delete candidate profile without existing applications")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        candidateService.delete(id, principal);
        return ResponseEntity.ok(ApiResponse.success(null, "Candidate deleted"));
    }
}
