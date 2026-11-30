package com.hrmspro.modules.recruitment;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.UserPrincipal;
import com.hrmspro.modules.recruitment.dto.CandidateCreateRequest;
import com.hrmspro.modules.recruitment.dto.CandidateResponse;
import com.hrmspro.modules.recruitment.dto.CandidateUpdateRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Comparator;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CandidateService {

    private static final long MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
    private static final Map<String, Set<String>> ALLOWED_RESUME_MIMES = Map.of(
            "pdf", Set.of("application/pdf"),
            "doc", Set.of("application/msword"),
            "docx", Set.of("application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
            "jpg", Set.of("image/jpeg", "image/jpg", "image/pjpeg"),
            "jpeg", Set.of("image/jpeg", "image/jpg", "image/pjpeg"),
            "png", Set.of("image/png", "image/x-png")
    );

    private final CandidateRepository candidateRepository;
    private final ApplicationRepository applicationRepository;
    private final RecruitmentSupport support;

    @Transactional
    public CandidateResponse create(CandidateCreateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        if (candidateRepository.existsByTenantIdAndEmailIgnoreCase(tenantId, normalizedEmail)) {
            throw new IllegalArgumentException("A candidate with email '" + normalizedEmail + "' already exists in this company");
        }

        Candidate candidate = Candidate.builder()
                .firstName(request.getFirstName().trim())
                .lastName(request.getLastName().trim())
                .email(normalizedEmail)
                .phone(request.getPhone() != null && !request.getPhone().isBlank() ? request.getPhone().trim() : null)
                .resumeUrl(request.getResumeUrl() != null && !request.getResumeUrl().isBlank() ? request.getResumeUrl().trim() : null)
                .build();
        candidate.setTenantId(tenantId);

        Candidate saved = candidateRepository.save(candidate);
        support.audit(tenantId, principal, "CANDIDATE", saved.getId(), "CREATED", "email=" + saved.getEmail());
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<CandidateResponse> list(String search, Pageable pageable, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        String trimmedSearch = search != null ? search.trim() : null;
        return candidateRepository.findWithSearch(tenantId, trimmedSearch, pageable).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public CandidateResponse getById(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        return toDto(findOwned(id, tenantId));
    }

    @Transactional
    public CandidateResponse update(UUID id, CandidateUpdateRequest request, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Candidate candidate = findOwned(id, tenantId);
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        if (candidateRepository.existsByTenantIdAndEmailIgnoreCaseAndIdNot(tenantId, normalizedEmail, id)) {
            throw new IllegalArgumentException("Another candidate with email '" + normalizedEmail + "' already exists in this company");
        }

        candidate.setFirstName(request.getFirstName().trim());
        candidate.setLastName(request.getLastName().trim());
        candidate.setEmail(normalizedEmail);
        candidate.setPhone(request.getPhone() != null && !request.getPhone().isBlank() ? request.getPhone().trim() : null);
        if (request.getResumeUrl() != null) {
            candidate.setResumeUrl(!request.getResumeUrl().isBlank() ? request.getResumeUrl().trim() : null);
        }

        Candidate saved = candidateRepository.save(candidate);
        support.audit(tenantId, principal, "CANDIDATE", saved.getId(), "UPDATED", "email=" + saved.getEmail());
        return toDto(saved);
    }

    @Transactional
    public CandidateResponse uploadResume(UUID id, MultipartFile file, UserPrincipal principal) throws IOException {
        UUID tenantId = support.requireTenantId(principal);
        Candidate candidate = findOwned(id, tenantId);

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Uploaded resume file cannot be empty");
        }
        if (file.getSize() > MAX_RESUME_SIZE_BYTES) {
            throw new IllegalArgumentException("Resume file size exceeds maximum allowed limit of 5 MB");
        }

        String originalFilename = file.getOriginalFilename();
        if (originalFilename == null || originalFilename.isBlank()) {
            throw new IllegalArgumentException("File name must not be blank");
        }
        int dotIndex = originalFilename.lastIndexOf('.');
        if (dotIndex == -1 || dotIndex == originalFilename.length() - 1) {
            throw new IllegalArgumentException("Resume must have a valid extension (.pdf, .doc, .docx, .jpg, .jpeg, .png)");
        }
        String extension = originalFilename.substring(dotIndex + 1).toLowerCase();
        Set<String> allowedMimes = ALLOWED_RESUME_MIMES.get(extension);
        if (allowedMimes == null) {
            throw new IllegalArgumentException("Unsupported resume file extension: ." + extension);
        }

        String rawContentType = file.getContentType();
        String contentType = rawContentType != null ? rawContentType.trim().toLowerCase() : "";
        if (contentType.contains(";")) {
            contentType = contentType.split(";")[0].trim();
        }
        if (contentType.isEmpty() || !allowedMimes.contains(contentType)) {
            throw new IllegalArgumentException("File content type '" + rawContentType + "' does not match extension ." + extension);
        }

        String safeFileName = originalFilename.replaceAll("[^a-zA-Z0-9._-]", "_");
        Path uploadDirPath = getCandidateResumeDir(tenantId, id);
        Files.createDirectories(uploadDirPath);

        String storedFileName = UUID.randomUUID() + "_" + safeFileName;
        Path targetPath = uploadDirPath.resolve(storedFileName).normalize();
        if (!targetPath.startsWith(uploadDirPath)) {
            throw new SecurityException("Invalid upload path");
        }
        Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);

        candidate.setResumeUrl("/api/v1/recruitment/candidates/" + id + "/resume/download");
        Candidate saved = candidateRepository.save(candidate);
        support.audit(tenantId, principal, "CANDIDATE", saved.getId(), "RESUME_UPLOADED", "file=" + safeFileName);
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public ResumeFileData downloadLatestResume(UUID id, UserPrincipal principal) throws IOException {
        UUID tenantId = support.requireTenantId(principal);
        findOwned(id, tenantId);

        Path uploadDir = getCandidateResumeDir(tenantId, id);
        if (!Files.exists(uploadDir) || !Files.isDirectory(uploadDir)) {
            throw new ResourceNotFoundException("No uploaded resume file found for candidate");
        }

        Path latestFile;
        try (var stream = Files.list(uploadDir)) {
            latestFile = stream
                    .filter(Files::isRegularFile)
                    .max(Comparator.comparingLong(p -> p.toFile().lastModified()))
                    .orElseThrow(() -> new ResourceNotFoundException("No uploaded resume file found for candidate"));
        }

        String detectedContentType = Files.probeContentType(latestFile);
        if (detectedContentType == null || detectedContentType.isBlank()) {
            detectedContentType = "application/octet-stream";
        }
        String fileName = latestFile.getFileName().toString();
        if (fileName.length() > 37 && fileName.charAt(36) == '_') {
            fileName = fileName.substring(37);
        }
        return new ResumeFileData(new FileSystemResource(latestFile.toFile()), fileName, detectedContentType);
    }

    @Transactional
    public void delete(UUID id, UserPrincipal principal) {
        UUID tenantId = support.requireTenantId(principal);
        Candidate candidate = findOwned(id, tenantId);

        if (applicationRepository.existsByTenantIdAndCandidateId(tenantId, id)) {
            throw new IllegalStateException("Cannot delete candidate with existing job applications");
        }

        candidateRepository.delete(candidate);
        support.audit(tenantId, principal, "CANDIDATE", id, "DELETED", "email=" + candidate.getEmail());
    }

    public Candidate findOwned(UUID id, UUID tenantId) {
        return candidateRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found: " + id));
    }

    private Path getCandidateResumeDir(UUID tenantId, UUID candidateId) {
        String baseUploadDir = System.getProperty("user.dir") + File.separator + "uploads"
                + File.separator + tenantId + File.separator + "recruitment" + File.separator + "candidates"
                + File.separator + candidateId;
        return Paths.get(baseUploadDir).toAbsolutePath().normalize();
    }

    public CandidateResponse toDto(Candidate c) {
        long appCount = applicationRepository.countByTenantIdAndCandidateId(c.getTenantId(), c.getId());
        return CandidateResponse.builder()
                .id(c.getId())
                .tenantId(c.getTenantId())
                .firstName(c.getFirstName())
                .lastName(c.getLastName())
                .fullName(support.candidateFullName(c))
                .email(c.getEmail())
                .phone(c.getPhone())
                .resumeUrl(c.getResumeUrl())
                .applicationCount(appCount)
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }

    public record ResumeFileData(Resource resource, String fileName, String contentType) {}
}
