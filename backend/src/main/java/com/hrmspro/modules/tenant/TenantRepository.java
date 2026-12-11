package com.hrmspro.modules.tenant;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface TenantRepository extends JpaRepository<Tenant, UUID> {
    Optional<Tenant> findBySubdomain(String subdomain);
    Optional<Tenant> findByCompanyCode(String companyCode);
    boolean existsBySubdomain(String subdomain);
    boolean existsByCompanyCode(String companyCode);

    /**
     * Serializes membership administration for a tenant. Every operation that can
     * change the set of active COMPANY_ADMIN members must acquire this lock first so
     * two concurrent demotions cannot remove the last administrator.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM Tenant t WHERE t.id = :tenantId")
    Optional<Tenant> findByIdForUpdate(@Param("tenantId") UUID tenantId);
}