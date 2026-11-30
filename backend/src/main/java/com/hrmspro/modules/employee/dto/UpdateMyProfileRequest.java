package com.hrmspro.modules.employee.dto;

import jakarta.validation.constraints.Email;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO for employee self‑service profile updates.
 * Only fields that an employee is allowed to edit are included.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateMyProfileRequest {
    @Email(message = "Invalid personal email format")
    private String personalEmail;

    private String phone;
    private String address;
    private String profilePhotoUrl;

    private String emergencyContactName;
    private String emergencyContactRelation;
    private String emergencyContactPhone;
}
