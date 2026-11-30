package com.hrmspro.modules.tenant.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
// Removed incorrect import
import java.util.HashSet;
import java.util.Set;

/**
 * DTO representing feature limits for a tenant.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FeatureLimitsDto {
    /** Maximum number of employees allowed */
    private Integer maxEmployees;
    /** Maximum number of admin users allowed */
    private Integer maxAdmins;
    /** Storage capacity in bytes */
    private Long storageBytes;
    /** Set of enabled module identifiers */
    @Builder.Default
    private Set<String> enabledModules = new HashSet<>();
}
