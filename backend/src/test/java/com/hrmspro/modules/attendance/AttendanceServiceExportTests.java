package com.hrmspro.modules.attendance;

import com.hrmspro.modules.attendance.dto.AttendanceResponseDto;
import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.employee.EmployeeRepository;
import com.hrmspro.modules.shift.ShiftAssignmentService;
import com.hrmspro.modules.shift.ShiftService;
import com.hrmspro.modules.tenant.BranchRepository;
import com.hrmspro.modules.tenant.TenantMembershipRepository;
import com.hrmspro.modules.tenant.TenantRepository;
import com.hrmspro.modules.user.AppUserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Verifies that the employee attendance export resolves the employee from the
 * authenticated user and always filters the attendance query by that employee.
 */
@ExtendWith(MockitoExtension.class)
class AttendanceServiceExportTests {

    private static final UUID TENANT_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID USER_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final UUID EMPLOYEE_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");

    @Mock
    private AttendanceRecordRepository recordRepository;
    @Mock
    private AttendanceEventRepository eventRepository;
    @Mock
    private AttendanceLocationRepository locationRepository;
    @Mock
    private AttendanceBreakRepository breakRepository;
    @Mock
    private AttendanceCorrectionRepository correctionRepository;
    @Mock
    private EmployeeRepository employeeRepository;
    @Mock
    private BranchRepository branchRepository;
    @Mock
    private TenantRepository tenantRepository;
    @Mock
    private TenantMembershipRepository tenantMembershipRepository;
    @Mock
    private AppUserRepository userRepository;
    @Mock
    private ShiftAssignmentService shiftAssignmentService;
    @Mock
    private ShiftService shiftService;
    @Mock
    private AttendanceFraudFlagRepository fraudFlagRepository;

    @InjectMocks
    private AttendanceService attendanceService;

    @Test
    @DisplayName("Self export resolves the employee from the authenticated user and filters by it")
    void selfExportFiltersByResolvedEmployee() {
        LocalDate start = LocalDate.of(2026, 1, 1);
        LocalDate end = LocalDate.of(2026, 1, 31);

        Employee employee = Employee.builder()
                .employeeCode("EMP-001")
                .firstName("Self")
                .lastName("Exporter")
                .build();
        employee.setId(EMPLOYEE_ID);
        employee.setTenantId(TENANT_ID);

        when(tenantMembershipRepository.existsByUserIdAndTenantId(USER_ID, TENANT_ID))
                .thenReturn(true);
        when(employeeRepository.findByTenantIdAndUserId(TENANT_ID, USER_ID))
                .thenReturn(Optional.of(employee));
        when(recordRepository.findAttendanceWithFilters(
                eq(TENANT_ID), isNull(), eq(EMPLOYEE_ID), eq(start), eq(end), any(Pageable.class)))
                .thenReturn(Page.empty());

        List<AttendanceResponseDto> result = attendanceService.getMyAttendanceRecords(
                TENANT_ID, USER_ID, start, end);

        assertThat(result).isEmpty();
        verify(recordRepository).findAttendanceWithFilters(
                eq(TENANT_ID), isNull(), eq(EMPLOYEE_ID), eq(start), eq(end), any(Pageable.class));
        // The tenant-wide query (null employee filter) must never be used for self export.
        verify(recordRepository, never()).findAttendanceWithFilters(
                eq(TENANT_ID), isNull(), isNull(), any(), any(), any(Pageable.class));
    }

    @Test
    @DisplayName("Self export rejects users who are not members of the tenant")
    void selfExportRejectsNonMember() {
        when(tenantMembershipRepository.existsByUserIdAndTenantId(USER_ID, TENANT_ID))
                .thenReturn(false);

        org.junit.jupiter.api.Assertions.assertThrows(
                org.springframework.security.access.AccessDeniedException.class,
                () -> attendanceService.getMyAttendanceRecords(
                        TENANT_ID, USER_ID, null, null));

        verify(employeeRepository, never()).findByTenantIdAndUserId(any(), any());
        verify(recordRepository, never()).findAttendanceWithFilters(
                any(), any(), any(), any(), any(), any(Pageable.class));
    }
}
