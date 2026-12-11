package com.hrmspro.modules.notifications;

import com.hrmspro.common.response.ApiResponse;
import com.hrmspro.common.context.TenantContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/announcements")
public class AnnouncementController {

    private final AnnouncementRepository announcementRepository;

    public AnnouncementController(AnnouncementRepository announcementRepository) {
        this.announcementRepository = announcementRepository;
    }

    public record CreateAnnouncementRequest(String title, String content, String priority, Instant expiresAt) {}

    @GetMapping
    public ResponseEntity<ApiResponse<List<Announcement>>> listActive() {
        UUID tenantId = TenantContext.getTenantId();
        return ResponseEntity.ok(ApiResponse.success(
                announcementRepository.findByTenantIdAndIsActiveTrueOrderByPublishedAtDesc(tenantId)));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'OWNER')")
    public ResponseEntity<ApiResponse<Announcement>> create(@RequestBody CreateAnnouncementRequest req) {
        UUID tenantId = TenantContext.getTenantId();
        Announcement a = new Announcement();
        a.setTenantId(tenantId);
        a.setTitle(req.title());
        a.setContent(req.content());
        a.setPriority(req.priority() != null ? req.priority() : "NORMAL");
        a.setExpiresAt(req.expiresAt());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(announcementRepository.save(a)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'OWNER')")
    public ResponseEntity<ApiResponse<Void>> deactivate(@PathVariable UUID id) {
        announcementRepository.findById(id).ifPresent(a -> {
            a.setActive(false);
            announcementRepository.save(a);
        });
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
