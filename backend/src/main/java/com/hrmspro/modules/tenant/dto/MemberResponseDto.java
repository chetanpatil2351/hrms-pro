package com.hrmspro.modules.tenant.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MemberResponseDto {
    private UUID membershipId;
    private UUID userId;
    private String email;
    private String firstName;
    private String lastName;
    private String phone;
    private UUID branchId;
    private String branchName;
    private UUID departmentId;
    private String departmentName;
    private String designation;
    private String employeeCode;
    private String status;
    private List<String> roles;
    private List<UUID> roleIds;
    private Instant joinedAt;
}
