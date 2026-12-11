package com.hrmspro.modules.tenant;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.context.RlsContextService;
import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.config.security.JwtService;
import com.hrmspro.modules.auth.service.SmtpEmailService;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.rbac.Role;
import com.hrmspro.modules.rbac.RoleRepository;
import com.hrmspro.modules.tenant.dto.*;
import com.hrmspro.modules.user.AppUser;
import com.hrmspro.modules.user.AppUserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class TenantService {

    private final TenantRepository tenantRepository;
    private final TenantMembershipRepository membershipRepository;
    private final BranchRepository branchRepository;
    private final DepartmentRepository departmentRepository;
    private final TenantInvitationRepository invitationRepository;
    private final EmployeeRepository employeeRepository;
    private final AppUserRepository userRepository;
    private final RoleRepository roleRepository;
    private final SubscriptionService subscriptionService;
    private final RlsContextService rlsContextService;
    private final SmtpEmailService smtpEmailService;
    private final PasswordEncoder passwordEncoder;

    private final SecureRandom secureRandom = new SecureRandom();

    private static final int ROLE_RANK_EMPLOYEE = 10;
    private static final int ROLE_RANK_MANAGER = 30;
    private static final int ROLE_RANK_ACCOUNTANT = 40;
    private static final int ROLE_RANK_ATTENDANCE_MANAGER = 50;
    private static final int ROLE_RANK_PAYROLL_MANAGER = 60;
    private static final int ROLE_RANK_BRANCH_MANAGER = 70;
    private static final int ROLE_RANK_HR_MANAGER = 80;
    private static final int ROLE_RANK_COMPANY_ADMIN = 90;
    private static final int ROLE_RANK_SUPER_ADMIN = 100;

    /**
     * Canonical role hierarchy used to stop lower-privileged administrators from
     * granting roles at or above their own level. Custom tenant roles have no fixed
     * rank and are handled separately by comparing permissions.
     */
    private static final Map<String, Integer> ROLE_RANKS = Map.ofEntries(
            Map.entry("SUPER_ADMIN", ROLE_RANK_SUPER_ADMIN),
            Map.entry("COMPANY_ADMIN", ROLE_RANK_COMPANY_ADMIN),
            Map.entry("ADMIN", ROLE_RANK_COMPANY_ADMIN),
            Map.entry("OWNER", ROLE_RANK_COMPANY_ADMIN),
            Map.entry("HR_MANAGER", ROLE_RANK_HR_MANAGER),
            Map.entry("HR", ROLE_RANK_HR_MANAGER),
            Map.entry("BRANCH_MANAGER", ROLE_RANK_BRANCH_MANAGER),
            Map.entry("PAYROLL_MANAGER", ROLE_RANK_PAYROLL_MANAGER),
            Map.entry("ATTENDANCE_MANAGER", ROLE_RANK_ATTENDANCE_MANAGER),
            Map.entry("ACCOUNTANT", ROLE_RANK_ACCOUNTANT),
            Map.entry("FINANCE", ROLE_RANK_ACCOUNTANT),
            Map.entry("MANAGER", ROLE_RANK_MANAGER),
            Map.entry("EMPLOYEE", ROLE_RANK_EMPLOYEE)
    );

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public TenantResponseDto createTenant(UUID creatorUserId, CreateTenantRequest request) {
        String subdomain = request.getSubdomain().trim().toLowerCase();
        String companyCode = request.getCompanyCode().trim().toUpperCase();

        if (tenantRepository.existsBySubdomain(subdomain)) {
            throw new IllegalArgumentException("Subdomain '" + subdomain + "' is already in use");
        }
        if (tenantRepository.existsByCompanyCode(companyCode)) {
            throw new IllegalArgumentException("Company code '" + companyCode + "' is already in use");
        }

        AppUser creator = userRepository.findById(creatorUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        // 1. Create Tenant
        Tenant tenant = Tenant.builder()
                .name(request.getName().trim())
                .legalName(request.getLegalName() != null ? request.getLegalName().trim() : null)
                .subdomain(subdomain)
                .companyCode(companyCode)
                .email(request.getEmail().trim().toLowerCase())
                .phone(request.getPhone() != null ? request.getPhone().trim() : null)
                .address(request.getAddress())
                .city(request.getCity())
                .state(request.getState())
                .country(request.getCountry() != null ? request.getCountry() : "India")
                .postalCode(request.getPostalCode())
                .industry(request.getIndustry())
                .website(request.getWebsite())
                .timezone(request.getTimezone() != null ? request.getTimezone() : "Asia/Kolkata")
                .subscriptionPlan("FREE_TRIAL")
                .subscriptionStatus("TRIAL")
                .maxEmployees(10)
                .isActive(true)
                .build();

        tenant = tenantRepository.save(tenant);

        // Bootstrap tenant-owned rows under the newly-created tenant context.
        // Restore Java TenantContext only after the REQUIRES_NEW transaction completes
        // (after Hibernate's commit-time flush), while PostgreSQL transaction-local
        // set_config(..., true) resets automatically on commit or rollback.
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            throw new IllegalStateException("Transaction synchronization must be active during tenant creation");
        }
        UUID previousTenantId = TenantContext.getTenantId();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (previousTenantId != null) {
                    TenantContext.setTenantId(previousTenantId);
                } else {
                    TenantContext.clear();
                }
            }
        });

        TenantContext.setTenantId(tenant.getId());
        rlsContextService.setTenantId(tenant.getId());

        // 2. Fetch or create COMPANY_ADMIN system role
        Role companyAdminRole = roleRepository.findByNameAndTenantIdIsNull("COMPANY_ADMIN")
                .orElseGet(() -> roleRepository.save(Role.builder()
                        .name("COMPANY_ADMIN")
                        .description("Company Administrator / Owner")
                        .isSystemRole(true)
                        .build()));

        // 3. Create initial Branch (Head Office)
        Branch defaultBranch = Branch.builder()
                .name("Head Office")
                .code("HO")
                .city(tenant.getCity())
                .state(tenant.getState())
                .country(tenant.getCountry())
                .isActive(true)
                .build();
        defaultBranch.setTenantId(tenant.getId());
        defaultBranch = branchRepository.save(defaultBranch);

        // 4. Create Creator Membership as COMPANY_ADMIN
        TenantMembership membership = TenantMembership.builder()
                .user(creator)
                .branch(defaultBranch)
                .status("ACTIVE")
                .designation("Company Owner")
                .roles(Set.of(companyAdminRole))
                .joinedAt(Instant.now())
                .build();
        membership.setTenantId(tenant.getId());
        membershipRepository.save(membership);

        // 5. Provision TRIAL subscription in the same transaction.
        subscriptionService.provisionTrialSubscription(tenant.getId());

        log.info("Tenant created successfully: {} (ID: {}) by user {}", tenant.getName(), tenant.getId(), creator.getEmail());

        return mapToTenantResponse(tenant, 1L);
    }

    @Transactional(readOnly = true)
    public TenantResponseDto getCurrentTenant(UUID tenantId) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Tenant not found"));
        long employeeCount = membershipRepository.countByTenantIdAndStatus(tenantId, "ACTIVE");
        return mapToTenantResponse(tenant, employeeCount);
    }

    @Transactional
    public TenantResponseDto updateCurrentTenant(UUID tenantId, UpdateTenantRequest request) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Tenant not found"));

        tenant.setName(request.getName().trim());
        tenant.setLegalName(request.getLegalName());
        tenant.setEmail(request.getEmail().trim().toLowerCase());
        tenant.setPhone(request.getPhone());
        tenant.setAddress(request.getAddress());
        tenant.setCity(request.getCity());
        tenant.setState(request.getState());
        if (request.getCountry() != null) tenant.setCountry(request.getCountry());
        tenant.setPostalCode(request.getPostalCode());
        tenant.setIndustry(request.getIndustry());
        tenant.setWebsite(request.getWebsite());
        tenant.setLogoUrl(request.getLogoUrl());
        if (request.getTimezone() != null) tenant.setTimezone(request.getTimezone());

        tenant = tenantRepository.save(tenant);
        long employeeCount = membershipRepository.countByTenantIdAndStatus(tenantId, "ACTIVE");
        return mapToTenantResponse(tenant, employeeCount);
    }

    @Transactional(readOnly = true)
    public List<TenantResponseDto> getMyCompanies(UUID userId) {
        List<TenantMembership> memberships = membershipRepository.findByUserId(userId);
        List<TenantResponseDto> list = new ArrayList<>();
        for (TenantMembership m : memberships) {
            tenantRepository.findById(m.getTenantId()).ifPresent(t -> {
                long count = membershipRepository.countByTenantIdAndStatus(t.getId(), "ACTIVE");
                list.add(mapToTenantResponse(t, count));
            });
        }
        return list;
    }

    // --- Branch Management ---

    @Transactional
    public BranchDto createBranch(UUID tenantId, BranchDto request) {
        String code = request.getCode().trim().toUpperCase();
        if (branchRepository.findByTenantIdAndCode(tenantId, code).isPresent()) {
            throw new IllegalArgumentException("Branch code '" + code + "' already exists in this company");
        }

        Branch branch = Branch.builder()
                .name(request.getName().trim())
                .code(code)
                .address(request.getAddress())
                .city(request.getCity())
                .state(request.getState())
                .country(request.getCountry() != null ? request.getCountry() : "India")
                .isActive(request.getActive() != null ? request.getActive() : true)
                .build();
        branch.setTenantId(tenantId);
        branch = branchRepository.save(branch);

        return mapToBranchDto(branch);
    }

    @Transactional(readOnly = true)
    public List<BranchDto> getBranches(UUID tenantId) {
        return branchRepository.findByTenantId(tenantId).stream()
                .map(this::mapToBranchDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public BranchDto getBranchById(UUID tenantId, UUID branchId) {
        Branch branch = branchRepository.findById(branchId)
                .filter(b -> b.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Branch not found in this company"));
        return mapToBranchDto(branch);
    }

    @Transactional
    public BranchDto updateBranch(UUID tenantId, UUID branchId, BranchDto request) {
        Branch branch = branchRepository.findById(branchId)
                .filter(b -> b.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Branch not found in this company"));

        String newCode = request.getCode().trim().toUpperCase();
        if (!branch.getCode().equalsIgnoreCase(newCode) &&
                branchRepository.findByTenantIdAndCode(tenantId, newCode).isPresent()) {
            throw new IllegalArgumentException("Branch code '" + newCode + "' is already in use");
        }

        branch.setName(request.getName().trim());
        branch.setCode(newCode);
        branch.setAddress(request.getAddress());
        branch.setCity(request.getCity());
        branch.setState(request.getState());
        if (request.getCountry() != null) branch.setCountry(request.getCountry());
        if (request.getActive() != null) branch.setIsActive(request.getActive());

        branch = branchRepository.save(branch);
        return mapToBranchDto(branch);
    }

    @Transactional
    public BranchDto updateBranchStatus(UUID tenantId, UUID branchId, boolean active) {
        Branch branch = branchRepository.findById(branchId)
                .filter(b -> b.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Branch not found in this company"));
        branch.setIsActive(active);
        branch = branchRepository.save(branch);
        return mapToBranchDto(branch);
    }

    // --- Department Management ---

    @Transactional
    public DepartmentDto createDepartment(UUID tenantId, DepartmentDto request) {
        Branch branch = null;
        if (request.getBranchId() != null) {
            branch = branchRepository.findById(request.getBranchId())
                    .filter(b -> b.getTenantId().equals(tenantId))
                    .orElseThrow(() -> new IllegalArgumentException("Branch does not belong to this company"));
        }

        Department department = Department.builder()
                .branch(branch)
                .name(request.getName().trim())
                .code(request.getCode().trim().toUpperCase())
                .isActive(request.getActive() != null ? request.getActive() : true)
                .build();
        department.setTenantId(tenantId);
        department = departmentRepository.save(department);

        return mapToDepartmentDto(department);
    }

    @Transactional(readOnly = true)
    public List<DepartmentDto> getDepartments(UUID tenantId) {
        return departmentRepository.findByTenantId(tenantId).stream()
                .map(this::mapToDepartmentDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public DepartmentDto getDepartmentById(UUID tenantId, UUID deptId) {
        Department dept = departmentRepository.findById(deptId)
                .filter(d -> d.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Department not found in this company"));
        return mapToDepartmentDto(dept);
    }

    @Transactional
    public DepartmentDto updateDepartment(UUID tenantId, UUID deptId, DepartmentDto request) {
        Department dept = departmentRepository.findById(deptId)
                .filter(d -> d.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Department not found in this company"));

        if (request.getBranchId() != null) {
            Branch branch = branchRepository.findById(request.getBranchId())
                    .filter(b -> b.getTenantId().equals(tenantId))
                    .orElseThrow(() -> new IllegalArgumentException("Branch does not belong to this company"));
            dept.setBranch(branch);
        } else {
            dept.setBranch(null);
        }

        dept.setName(request.getName().trim());
        dept.setCode(request.getCode().trim().toUpperCase());
        if (request.getActive() != null) dept.setIsActive(request.getActive());

        dept = departmentRepository.save(dept);
        return mapToDepartmentDto(dept);
    }

    @Transactional
    public DepartmentDto updateDepartmentStatus(UUID tenantId, UUID deptId, boolean active) {
        Department dept = departmentRepository.findById(deptId)
                .filter(d -> d.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Department not found in this company"));
        dept.setIsActive(active);
        dept = departmentRepository.save(dept);
        return mapToDepartmentDto(dept);
    }

    // --- Membership & Invitation Foundation ---

    @Transactional
    public InvitationResponseDto inviteMember(UUID tenantId, UUID inviterUserId, InviteMemberRequest request) {
        Tenant tenant = lockTenant(tenantId);
        if (!Boolean.TRUE.equals(tenant.getIsActive())) {
            throw new AccessDeniedException("Cannot invite members to an inactive company");
        }

        TenantMembership inviterMembership = getActiveActorMembership(tenantId, inviterUserId);

        // Capacity enforcement
        long activeCount = membershipRepository.countByTenantIdAndStatus(tenantId, "ACTIVE");
        if (activeCount >= tenant.getMaxEmployees()) {
            throw new IllegalStateException("Company employee capacity limit reached (" +
                    activeCount + "/" + tenant.getMaxEmployees() + "). Please upgrade subscription plan.");
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase();

        // Check if user is already a member
        Optional<AppUser> existingUser = userRepository.findByEmail(normalizedEmail);
        if (existingUser.isPresent() && membershipRepository.existsByUserIdAndTenantId(existingUser.get().getId(), tenantId)) {
            throw new IllegalArgumentException("User with email " + normalizedEmail + " is already a member of this company");
        }

        if (invitationRepository.existsByTenantIdAndEmailAndStatus(tenantId, normalizedEmail, "PENDING")) {
            throw new IllegalArgumentException("A pending invitation already exists for " + normalizedEmail);
        }

        AppUser inviter = userRepository.findById(inviterUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Inviter not found"));

        Role role = roleRepository.findById(request.getRoleId())
                .orElseThrow(() -> new ResourceNotFoundException("Role not found"));
        if (role.getTenantId() != null && !role.getTenantId().equals(tenantId)) {
            throw new AccessDeniedException("Cannot invite a member with a role owned by another company");
        }

        // Guard: Prevent granting SUPER_ADMIN
        if ("SUPER_ADMIN".equalsIgnoreCase(role.getName())) {
            throw new AccessDeniedException("Cannot invite users with SUPER_ADMIN role");
        }

        // Server-side privilege check: HR_MANAGER must never grant COMPANY_ADMIN,
        // another HR_MANAGER, or any custom role that exceeds its own permissions.
        assertActorCanAssignRole(inviterMembership, role);

        Branch branch = null;
        if (request.getBranchId() != null) {
            branch = branchRepository.findById(request.getBranchId())
                    .filter(b -> b.getTenantId().equals(tenantId))
                    .orElseThrow(() -> new IllegalArgumentException("Branch does not belong to this company"));
        }

        Department department = null;
        if (request.getDepartmentId() != null) {
            department = departmentRepository.findById(request.getDepartmentId())
                    .filter(d -> d.getTenantId().equals(tenantId))
                    .orElseThrow(() -> new IllegalArgumentException("Department does not belong to this company"));
        }

        String normalizedEmployeeCode = null;
        if (request.getEmployeeCode() != null && !request.getEmployeeCode().isBlank()) {
            normalizedEmployeeCode = request.getEmployeeCode().trim().toUpperCase();
            if (employeeRepository.existsByTenantIdAndEmployeeCode(tenantId, normalizedEmployeeCode)
                    || membershipRepository.existsByTenantIdAndEmployeeCode(tenantId, normalizedEmployeeCode)
                    || invitationRepository.existsByTenantIdAndEmployeeCodeAndStatus(tenantId, normalizedEmployeeCode, "PENDING")) {
                throw new IllegalArgumentException("Employee code '" + normalizedEmployeeCode + "' is already assigned or pending in this company");
            }
        }

        String rawToken = generateSecureToken();
        String tokenHash = JwtService.hashToken(rawToken);

        TenantInvitation invitation = TenantInvitation.builder()
                .email(normalizedEmail)
                .role(role)
                .branch(branch)
                .department(department)
                .tokenHash(tokenHash)
                .invitedBy(inviter)
                .designation(request.getDesignation())
                .employeeCode(normalizedEmployeeCode)
                .status("PENDING")
                .expiresAt(Instant.now().plusSeconds(604800)) // 7 days
                .build();
        invitation.setTenantId(tenantId);
        invitation = invitationRepository.save(invitation);

        String inviterName = (inviter.getFirstName() + " " + inviter.getLastName()).trim();
        smtpEmailService.sendEmployeeInvitationEmail(
                normalizedEmail,
                tenant.getName(),
                inviterName,
                role.getName(),
                rawToken
        );

        InvitationResponseDto dto = mapToInvitationDto(invitation);
        dto.setRawToken(rawToken); // returned only in creation response
        return dto;
    }

    @Transactional(noRollbackFor = IllegalStateException.class)
    public InvitationResponseDto previewInvitation(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new IllegalArgumentException("Invitation token is required");
        }
        String tokenHash = JwtService.hashToken(rawToken.trim());
        rlsContextService.setInvitationTokenHash(tokenHash);

        TenantInvitation invitation = invitationRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new IllegalArgumentException("Invalid invitation token"));

        rlsContextService.setTenantId(invitation.getTenantId());

        if ("ACCEPTED".equalsIgnoreCase(invitation.getStatus())) {
            throw new IllegalStateException("This invitation has already been used.");
        }
        if ("REVOKED".equalsIgnoreCase(invitation.getStatus())) {
            throw new IllegalStateException("This invitation has been revoked.");
        }
        if ("EXPIRED".equalsIgnoreCase(invitation.getStatus()) || invitation.getExpiresAt().isBefore(Instant.now())) {
            if ("PENDING".equalsIgnoreCase(invitation.getStatus())) {
                invitation.setStatus("EXPIRED");
                invitationRepository.save(invitation);
            }
            throw new IllegalStateException("This invitation has expired.");
        }
        if (!"PENDING".equalsIgnoreCase(invitation.getStatus())) {
            throw new IllegalStateException("Invitation is no longer valid (Status: " + invitation.getStatus() + ")");
        }

        InvitationResponseDto dto = mapToInvitationDto(invitation);
        tenantRepository.findById(invitation.getTenantId())
                .ifPresent(tenant -> dto.setCompanyName(tenant.getName()));
        return dto;
    }

    @Transactional(noRollbackFor = IllegalStateException.class)
    public void acceptInvitation(UUID currentUserId, AcceptInvitationRequest request) {
        String tokenHash = JwtService.hashToken(request.getToken());
        rlsContextService.setInvitationTokenHash(tokenHash);

        TenantInvitation invitation = invitationRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new IllegalArgumentException("Invalid invitation token"));

        // Bind the invitation's tenant before any update, including expiry handling.
        rlsContextService.setTenantId(invitation.getTenantId());

        if (!"PENDING".equalsIgnoreCase(invitation.getStatus())) {
            throw new IllegalStateException("Invitation is no longer valid (Status: " + invitation.getStatus() + ")");
        }

        if (invitation.getExpiresAt().isBefore(Instant.now())) {
            invitation.setStatus("EXPIRED");
            invitationRepository.save(invitation);
            throw new IllegalStateException("Invitation has expired");
        }

        // Invitation acceptance is allowed to bootstrap a membership, but all subsequent
        // tenant-owned reads and writes are bound to the invitation's tenant.
        AppUser user;
        if (currentUserId != null) {
            user = userRepository.findById(currentUserId)
                    .orElseThrow(() -> new ResourceNotFoundException("User not found"));

            if (!user.getEmail().equalsIgnoreCase(invitation.getEmail())) {
                throw new AccessDeniedException("Invitation was issued to " + invitation.getEmail() +
                        ", but current authenticated account is " + user.getEmail());
            }
        } else {
            // An invitation token proves access to the invited mailbox, not ownership of an
            // existing account. Existing accounts must accept through the authenticated path
            // above so that an invitation can never reset a password, re-activate an account,
            // or change its security settings.
            if (userRepository.findByEmail(invitation.getEmail()).isPresent()) {
                throw new AccessDeniedException(
                        "An account already exists for this invitation. Sign in to that account to accept the invitation.");
            }

            String rawPassword = request.getPassword();
            if (rawPassword == null || rawPassword.isBlank() || rawPassword.length() < 8) {
                throw new IllegalArgumentException("Password must be at least 8 characters long");
            }

            String emailPrefix = invitation.getEmail().contains("@")
                    ? invitation.getEmail().substring(0, invitation.getEmail().indexOf('@'))
                    : invitation.getEmail();
            user = AppUser.builder()
                    .email(invitation.getEmail())
                    .passwordHash(passwordEncoder.encode(rawPassword))
                    .firstName(emailPrefix)
                    .lastName("User")
                    .isActive(true)
                    .isEmailVerified(true)
                    .build();
            user = userRepository.save(user);
        }

        Tenant tenant = lockTenant(invitation.getTenantId());
        if (!Boolean.TRUE.equals(tenant.getIsActive())) {
            throw new AccessDeniedException("Cannot accept an invitation for an inactive company");
        }
        Role invitedRole = invitation.getRole();
        if ((invitedRole.getTenantId() != null && !invitedRole.getTenantId().equals(tenant.getId()))
                || "SUPER_ADMIN".equalsIgnoreCase(invitedRole.getName())) {
            throw new AccessDeniedException("Invitation contains a role that cannot be assigned to this company");
        }

        // Re-validate elevated invitations at acceptance time so a pending invitation
        // cannot bypass a later demotion of the inviter.
        if (roleRank(invitedRole) >= ROLE_RANK_HR_MANAGER) {
            TenantMembership inviterMembership = membershipRepository
                    .findByUserIdAndTenantId(invitation.getInvitedBy().getId(), tenant.getId())
                    .orElse(null);
            if (inviterMembership == null || !"ACTIVE".equalsIgnoreCase(inviterMembership.getStatus())) {
                throw new AccessDeniedException(
                        "The invitation issuer is no longer authorized to grant this role");
            }
            assertActorCanAssignRole(inviterMembership, invitedRole);
        }

        // Re-check capacity limit
        long activeCount = membershipRepository.countByTenantIdAndStatus(tenant.getId(), "ACTIVE");
        if (activeCount >= tenant.getMaxEmployees()) {
            throw new IllegalStateException("Company has reached maximum capacity of " + tenant.getMaxEmployees() + " employees.");
        }

        // Create or activate membership
        final AppUser acceptedUser = user;
        TenantMembership membership = membershipRepository.findByUserIdAndTenantId(acceptedUser.getId(), tenant.getId())
                .orElseGet(() -> {
                    TenantMembership m = TenantMembership.builder()
                            .user(acceptedUser)
                            .branch(invitation.getBranch())
                            .department(invitation.getDepartment())
                            .designation(invitation.getDesignation())
                            .employeeCode(invitation.getEmployeeCode())
                            .status("ACTIVE")
                            .joinedAt(Instant.now())
                            .roles(new HashSet<>(Set.of(invitation.getRole())))
                            .build();
                    m.setTenantId(tenant.getId());
                    return m;
                });

        membership.setStatus("ACTIVE");
        membership.setBranch(invitation.getBranch());
        membership.setDepartment(invitation.getDepartment());
        membership.setDesignation(invitation.getDesignation());
        membership.setEmployeeCode(invitation.getEmployeeCode());
        membership.getRoles().add(invitation.getRole());
        membershipRepository.save(membership);

        invitation.setStatus("ACCEPTED");
        invitation.setAcceptedAt(Instant.now());
        invitationRepository.save(invitation);

        log.info("Invitation accepted: User {} joined company {}", user.getEmail(), tenant.getName());
    }

    @Transactional
    public void updateMembershipStatus(UUID tenantId, UUID actorUserId, UUID membershipId, String status) {
        lockTenant(tenantId);

        String normalizedStatus = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!List.of("ACTIVE", "SUSPENDED", "REVOKED").contains(normalizedStatus)) {
            throw new IllegalArgumentException("Invalid status: " + status);
        }

        TenantMembership actor = getActiveActorMembership(tenantId, actorUserId);
        TenantMembership membership = membershipRepository.findByIdAndTenantId(membershipId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Membership not found in this company"));

        assertActorCanManageMembership(actor, membership);

        boolean targetIsActiveCompanyAdmin = "ACTIVE".equalsIgnoreCase(membership.getStatus())
                && hasRole(membership, "COMPANY_ADMIN");

        if (!"ACTIVE".equals(normalizedStatus)
                && membership.getUser().getId().equals(actorUserId)) {
            throw new IllegalStateException("You cannot suspend or deactivate your own membership");
        }

        if (targetIsActiveCompanyAdmin && !"ACTIVE".equals(normalizedStatus)
                && countActiveCompanyAdmins(tenantId) <= 1) {
            throw new IllegalStateException(
                    "Cannot suspend or deactivate the last active COMPANY_ADMIN");
        }

        membership.setStatus(normalizedStatus);
        membershipRepository.save(membership);
    }

    @Transactional(readOnly = true)
    public Page<MemberResponseDto> getMembers(UUID tenantId, Pageable pageable) {
        return membershipRepository.findByTenantId(tenantId, pageable)
                .map(this::mapToMemberResponseDto);
    }

    @Transactional
    public MemberResponseDto updateMemberRoles(
            UUID tenantId, UUID actorUserId, UUID membershipId, UpdateMemberRolesRequest request) {
        lockTenant(tenantId);

        TenantMembership actor = getActiveActorMembership(tenantId, actorUserId);
        TenantMembership membership = membershipRepository.findByIdAndTenantId(membershipId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Membership not found in this company"));

        assertActorCanManageMembership(actor, membership);

        List<Role> roles = roleRepository.findAllById(request.getRoleIds());
        if (roles.size() != new HashSet<>(request.getRoleIds()).size()) {
            throw new IllegalArgumentException("One or more requested roles do not exist");
        }
        // Verify roles belong to this tenant or are system roles, and ensure the
        // actor cannot grant a role at or above their own privilege level.
        for (Role r : roles) {
            if (r.getTenantId() != null && !r.getTenantId().equals(tenantId)) {
                throw new IllegalArgumentException("Role " + r.getName() + " does not belong to this company");
            }
            if ("SUPER_ADMIN".equalsIgnoreCase(r.getName())) {
                throw new AccessDeniedException("Cannot assign SUPER_ADMIN role to company members");
            }
            assertActorCanAssignRole(actor, r);
        }

        boolean targetIsActiveCompanyAdmin = "ACTIVE".equalsIgnoreCase(membership.getStatus())
                && hasRole(membership, "COMPANY_ADMIN");
        boolean newRolesContainCompanyAdmin = roles.stream()
                .anyMatch(r -> "COMPANY_ADMIN".equalsIgnoreCase(r.getName()));

        if (targetIsActiveCompanyAdmin && !newRolesContainCompanyAdmin) {
            if (membership.getUser().getId().equals(actorUserId)) {
                throw new IllegalStateException("You cannot remove your own COMPANY_ADMIN role");
            }
            if (countActiveCompanyAdmins(tenantId) <= 1) {
                throw new IllegalStateException("Cannot remove the last active COMPANY_ADMIN role");
            }
        }

        membership.setRoles(new HashSet<>(roles));
        membership = membershipRepository.save(membership);
        return mapToMemberResponseDto(membership);
    }

    @Transactional(readOnly = true)
    public List<String> getAvailableEmployeeCodes(UUID tenantId) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Company not found"));
        String prefix = (tenant.getCompanyCode() != null && !tenant.getCompanyCode().isBlank())
                ? tenant.getCompanyCode().trim().toUpperCase()
                : "EMP";

        List<String> available = new ArrayList<>();
        long seq = 1;
        int attempts = 0;
        while (available.size() < 15 && attempts < 1000) {
            String candidate = String.format("%s-%04d", prefix, seq);
            boolean taken = employeeRepository.existsByTenantIdAndEmployeeCode(tenantId, candidate)
                    || membershipRepository.existsByTenantIdAndEmployeeCode(tenantId, candidate)
                    || invitationRepository.existsByTenantIdAndEmployeeCodeAndStatus(tenantId, candidate, "PENDING");
            if (!taken) {
                available.add(candidate);
            }
            seq++;
            attempts++;
        }
        return available;
    }

    @Transactional(readOnly = true)
    public List<InvitationResponseDto> getInvitations(UUID tenantId, String status) {
        List<TenantInvitation> list = status != null && !status.isBlank()
                ? invitationRepository.findByTenantIdAndStatus(tenantId, status.toUpperCase())
                : invitationRepository.findByTenantIdOrderByCreatedAtDesc(tenantId);

        return list.stream()
                .map(this::mapToInvitationDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public void revokeInvitation(UUID tenantId, UUID invitationId) {
        TenantInvitation invitation = invitationRepository.findByIdAndTenantId(invitationId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Invitation not found in this company"));

        if (!"PENDING".equalsIgnoreCase(invitation.getStatus())) {
            throw new IllegalStateException("Only pending invitations can be revoked (Current status: " + invitation.getStatus() + ")");
        }

        invitation.setStatus("REVOKED");
        invitationRepository.save(invitation);
        log.info("Invitation revoked: ID {} in tenant {}", invitationId, tenantId);
    }

    @Transactional
    public void deleteRevokedInvitation(UUID tenantId, UUID invitationId) {
        TenantInvitation invitation = invitationRepository.findByIdAndTenantId(invitationId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Invitation not found in this company"));

        if (!"REVOKED".equalsIgnoreCase(invitation.getStatus())) {
            throw new IllegalStateException("Only REVOKED invitations can be deleted (Current status: " + invitation.getStatus() + ")");
        }

        invitationRepository.delete(invitation);
        log.info("Revoked invitation deleted: ID {} in tenant {}", invitationId, tenantId);
    }

    private Tenant lockTenant(UUID tenantId) {
        return tenantRepository.findByIdForUpdate(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Tenant not found"));
    }

    private TenantMembership getActiveActorMembership(UUID tenantId, UUID actorUserId) {
        if (actorUserId == null) {
            throw new AccessDeniedException("An authenticated company member is required");
        }
        TenantMembership membership = membershipRepository.findByUserIdAndTenantId(actorUserId, tenantId)
                .orElseThrow(() -> new AccessDeniedException("Actor is not a member of this company"));
        if (!"ACTIVE".equalsIgnoreCase(membership.getStatus())) {
            throw new AccessDeniedException("Only an active company member can perform this action");
        }
        return membership;
    }

    private void assertActorCanManageMembership(TenantMembership actor, TenantMembership target) {
        int actorRank = membershipRank(actor);
        int targetRank = membershipRank(target);

        if (actorRank < ROLE_RANK_HR_MANAGER) {
            throw new AccessDeniedException(
                    "Only HR managers and company administrators can manage members");
        }

        if (actorRank >= ROLE_RANK_COMPANY_ADMIN) {
            if (targetRank > actorRank) {
                throw new AccessDeniedException(
                        "Cannot manage a member with a role above your own privilege level");
            }
            return;
        }

        if (targetRank >= actorRank) {
            throw new AccessDeniedException(
                    "Cannot manage a member with a role at or above your own privilege level");
        }

        // Custom roles have no fixed rank, so also require that every target role
        // is one the actor could itself assign. This prevents an HR manager from
        // stripping a more privileged custom role from another member.
        if (target.getRoles() != null
                && target.getRoles().stream().anyMatch(role -> !canActorAssignRole(actor, role))) {
            throw new AccessDeniedException(
                    "Cannot manage a member whose roles exceed your privilege level");
        }
    }

    private void assertActorCanAssignRole(TenantMembership actor, Role role) {
        String roleName = role.getName() == null ? "" : role.getName();
        if ("SUPER_ADMIN".equalsIgnoreCase(roleName)) {
            throw new AccessDeniedException("Cannot assign the SUPER_ADMIN role to company members");
        }
        if (!canActorAssignRole(actor, role)) {
            throw new AccessDeniedException(
                    "Cannot assign role " + roleName + " at or above your privilege level");
        }
    }

    private boolean canActorAssignRole(TenantMembership actor, Role role) {
        String roleName = role.getName() == null ? "" : role.getName();
        if ("SUPER_ADMIN".equalsIgnoreCase(roleName)) {
            return false;
        }

        int actorRank = membershipRank(actor);
        if (actorRank < ROLE_RANK_HR_MANAGER) {
            return false;
        }

        Integer targetRank = ROLE_RANKS.get(roleName.toUpperCase(Locale.ROOT));
        if (targetRank == null) {
            // Custom tenant role: a non-admin actor may only grant it when every
            // permission on the custom role is already held by the actor.
            return actorRank >= ROLE_RANK_COMPANY_ADMIN || actorHoldsAllPermissions(actor, role);
        }

        if (actorRank >= ROLE_RANK_COMPANY_ADMIN) {
            return targetRank <= actorRank;
        }

        // HR_MANAGER and any lower role may only grant strictly lower roles.
        return targetRank < actorRank;
    }

    private boolean actorHoldsAllPermissions(TenantMembership actor, Role role) {
        if (role.getPermissions() == null || role.getPermissions().isEmpty()) {
            return true;
        }
        Set<String> actorPermissions = actor.getRoles().stream()
                .filter(Objects::nonNull)
                .flatMap(r -> r.getPermissions().stream())
                .map(p -> p.getCode())
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        return role.getPermissions().stream()
                .map(p -> p.getCode())
                .allMatch(actorPermissions::contains);
    }

    private int membershipRank(TenantMembership membership) {
        if (membership.getRoles() == null || membership.getRoles().isEmpty()) {
            return 0;
        }
        return membership.getRoles().stream()
                .mapToInt(this::roleRank)
                .max()
                .orElse(0);
    }

    private int roleRank(Role role) {
        if (role == null || role.getName() == null) {
            return 0;
        }
        return ROLE_RANKS.getOrDefault(role.getName().toUpperCase(Locale.ROOT), 0);
    }

    private boolean hasRole(TenantMembership membership, String roleName) {
        return membership.getRoles() != null && membership.getRoles().stream()
                .anyMatch(r -> roleName.equalsIgnoreCase(r.getName()));
    }

    private long countActiveCompanyAdmins(UUID tenantId) {
        return membershipRepository.countByTenantIdAndStatusAndRoleName(
                tenantId, "ACTIVE", "COMPANY_ADMIN");
    }

    private MemberResponseDto mapToMemberResponseDto(TenantMembership m) {
        AppUser u = m.getUser();
        List<String> roleNames = m.getRoles() != null
                ? m.getRoles().stream().map(Role::getName).sorted().collect(Collectors.toList())
                : Collections.emptyList();
        List<UUID> roleIds = m.getRoles() != null
                ? m.getRoles().stream().map(Role::getId).collect(Collectors.toList())
                : Collections.emptyList();

        return MemberResponseDto.builder()
                .membershipId(m.getId())
                .userId(u != null ? u.getId() : null)
                .email(u != null ? u.getEmail() : null)
                .firstName(u != null ? u.getFirstName() : null)
                .lastName(u != null ? u.getLastName() : null)
                .phone(u != null ? u.getPhone() : null)
                .branchId(m.getBranch() != null ? m.getBranch().getId() : null)
                .branchName(m.getBranch() != null ? m.getBranch().getName() : null)
                .departmentId(m.getDepartment() != null ? m.getDepartment().getId() : null)
                .departmentName(m.getDepartment() != null ? m.getDepartment().getName() : null)
                .designation(m.getDesignation())
                .employeeCode(m.getEmployeeCode())
                .status(m.getStatus())
                .roles(roleNames)
                .roleIds(roleIds)
                .joinedAt(m.getJoinedAt())
                .build();
    }

    // --- Helpers ---

    private TenantResponseDto mapToTenantResponse(Tenant tenant, long employeeCount) {
        return TenantResponseDto.builder()
                .id(tenant.getId())
                .name(tenant.getName())
                .legalName(tenant.getLegalName())
                .subdomain(tenant.getSubdomain())
                .companyCode(tenant.getCompanyCode())
                .email(tenant.getEmail())
                .phone(tenant.getPhone())
                .address(tenant.getAddress())
                .city(tenant.getCity())
                .state(tenant.getState())
                .country(tenant.getCountry())
                .postalCode(tenant.getPostalCode())
                .industry(tenant.getIndustry())
                .website(tenant.getWebsite())
                .logoUrl(tenant.getLogoUrl())
                .timezone(tenant.getTimezone())
                .subscriptionPlan(tenant.getSubscriptionPlan())
                .subscriptionStatus(tenant.getSubscriptionStatus())
                .maxEmployees(tenant.getMaxEmployees())
                .currentEmployeeCount(employeeCount)
                .active(tenant.getIsActive())
                .createdAt(tenant.getCreatedAt())
                .build();
    }

    private BranchDto mapToBranchDto(Branch branch) {
        return BranchDto.builder()
                .id(branch.getId())
                .name(branch.getName())
                .code(branch.getCode())
                .address(branch.getAddress())
                .city(branch.getCity())
                .state(branch.getState())
                .country(branch.getCountry())
                .active(branch.getIsActive())
                .build();
    }

    private DepartmentDto mapToDepartmentDto(Department dept) {
        return DepartmentDto.builder()
                .id(dept.getId())
                .branchId(dept.getBranch() != null ? dept.getBranch().getId() : null)
                .branchName(dept.getBranch() != null ? dept.getBranch().getName() : null)
                .name(dept.getName())
                .code(dept.getCode())
                .active(dept.getIsActive())
                .build();
    }

    private InvitationResponseDto mapToInvitationDto(TenantInvitation inv) {
        return InvitationResponseDto.builder()
                .id(inv.getId())
                .tenantId(inv.getTenantId())
                .email(inv.getEmail())
                .roleName(inv.getRole() != null ? inv.getRole().getName() : null)
                .branchName(inv.getBranch() != null ? inv.getBranch().getName() : null)
                .departmentName(inv.getDepartment() != null ? inv.getDepartment().getName() : null)
                .designation(inv.getDesignation())
                .employeeCode(inv.getEmployeeCode())
                .status(inv.getStatus())
                .expiresAt(inv.getExpiresAt())
                .build();
    }

    private String generateSecureToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}