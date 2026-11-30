package com.hrmspro.modules.tenant.dto;

import jakarta.validation.constraints.NotEmpty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateMemberRolesRequest {

    @NotEmpty(message = "At least one role ID is required")
    private List<UUID> roleIds;
}
