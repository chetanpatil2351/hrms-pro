
package com.hrmspro.modules.employee;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface EmployeeDocumentRepository
        extends JpaRepository<EmployeeDocument, UUID> {

    List<EmployeeDocument> findByTenantIdAndEmployeeId(
            UUID tenantId,
            UUID employeeId
    );

    Optional<EmployeeDocument> findByIdAndTenantId(
            UUID id,
            UUID tenantId
    );

    @Query("""
            SELECT COALESCE(SUM(d.fileSizeBytes), 0)
            FROM EmployeeDocument d
            WHERE d.tenantId = :tenantId
            """)
    Long sumFileSizeByTenantId(@Param("tenantId") UUID tenantId);
}
