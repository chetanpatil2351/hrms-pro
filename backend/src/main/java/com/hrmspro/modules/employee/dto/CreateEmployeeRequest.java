package com.hrmspro.modules.employee.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateEmployeeRequest {

    @NotBlank(message = "First name is required")
    private String firstName;

    private String middleName;

    @NotBlank(message = "Last name is required")
    private String lastName;

    private LocalDate dateOfBirth;
    private String gender;

    @Email(message = "Invalid personal email format")
    private String personalEmail;

    @Email(message = "Invalid work email format")
    private String workEmail;

    private String phone;
    private String address;
    private String profilePhotoUrl;

    @NotNull(message = "Joining date is required")
    private LocalDate joiningDate;

    @Builder.Default
    private String employmentType = "FULL_TIME";

    @NotBlank(message = "Designation is required")
    private String designation;

    private UUID branchId;
    private UUID departmentId;
    private UUID reportingManagerId;
    private LocalDate probationEndDate;

    // Optional manual code; if null/blank, system auto-generates
    private String employeeCode;

    // Emergency Contact
    private String emergencyContactName;
    private String emergencyContactRelation;
    private String emergencyContactPhone;

    // Sensitive Identity numbers (will be stored masked)
    private String panNumber;
    private String aadhaarNumber;

    // Account creation / linking
    private boolean createAccountInvitation;
    private UUID roleId;

    // --- Manual Builder for compatibility with Java 21 ---
    public static Builder builder() {
        return new Builder();
    }

    public static class Builder {
        private final CreateEmployeeRequest instance = new CreateEmployeeRequest();
        public Builder firstName(String firstName) { instance.setFirstName(firstName); return this; }
        public Builder middleName(String middleName) { instance.setMiddleName(middleName); return this; }
        public Builder lastName(String lastName) { instance.setLastName(lastName); return this; }
        public Builder dateOfBirth(LocalDate date) { instance.setDateOfBirth(date); return this; }
        public Builder gender(String gender) { instance.setGender(gender); return this; }
        public Builder personalEmail(String email) { instance.setPersonalEmail(email); return this; }
        public Builder workEmail(String email) { instance.setWorkEmail(email); return this; }
        public Builder phone(String phone) { instance.setPhone(phone); return this; }
        public Builder address(String address) { instance.setAddress(address); return this; }
        public Builder profilePhotoUrl(String url) { instance.setProfilePhotoUrl(url); return this; }
        public Builder joiningDate(LocalDate date) { instance.setJoiningDate(date); return this; }
        public Builder employmentType(String type) { instance.setEmploymentType(type); return this; }
        public Builder designation(String des) { instance.setDesignation(des); return this; }
        public Builder branchId(UUID id) { instance.setBranchId(id); return this; }
        public Builder departmentId(UUID id) { instance.setDepartmentId(id); return this; }
        public Builder reportingManagerId(UUID id) { instance.setReportingManagerId(id); return this; }
        public Builder probationEndDate(LocalDate date) { instance.setProbationEndDate(date); return this; }
        public Builder employeeCode(String code) { instance.setEmployeeCode(code); return this; }
        public Builder emergencyContactName(String name) { instance.setEmergencyContactName(name); return this; }
        public Builder emergencyContactRelation(String rel) { instance.setEmergencyContactRelation(rel); return this; }
        public Builder emergencyContactPhone(String phone) { instance.setEmergencyContactPhone(phone); return this; }
        public Builder panNumber(String pan) { instance.setPanNumber(pan); return this; }
        public Builder aadhaarNumber(String aadh) { instance.setAadhaarNumber(aadh); return this; }
        public Builder createAccountInvitation(boolean flag) { instance.setCreateAccountInvitation(flag); return this; }
        public Builder roleId(UUID id) { instance.setRoleId(id); return this; }
        public CreateEmployeeRequest build() { return instance; }
    }
}
