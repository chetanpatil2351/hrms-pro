
package com.hrmspro.modules.tenant;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TenantMembershipRepository extends JpaRepository<TenantMembership, UUID> {

    List<TenantMembership> findByUserId(UUID userId);

    List<TenantMembership> findByTenantId(UUID tenantId);

    Page<TenantMembership> findByTenantId(UUID tenantId, Pageable pageable);

    Optional<TenantMembership> findByIdAndTenantId(UUID id, UUID tenantId);

    Optional<TenantMembership> findByUserIdAndTenantId(UUID userId, UUID tenantId);

    boolean existsByUserIdAndTenantId(UUID userId, UUID tenantId);

    long countByTenantIdAndStatus(UUID tenantId, String status);

    long countByTenantId(UUID tenantId);

    long countByTenantIdAndRoles_Name(UUID tenantId, String roleName);
}
