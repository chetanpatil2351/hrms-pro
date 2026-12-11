package com.hrmspro.modules.payroll;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.hrmspro.modules.employee.Employee;
import com.hrmspro.modules.leave.LeaveApplication;
import com.hrmspro.modules.leave.LeaveApplicationRepository;
import com.hrmspro.modules.leave.LeaveType;
import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PayrollPtAndHalfDayLopTests {

    @Test
    void computeUnpaidLeaveDays_rejectsMultiDayHalfDayLeave() throws Exception {
        LeaveApplicationRepository leaveRepo = mock(LeaveApplicationRepository.class);
        PayrollCalculationEngine engine = new PayrollCalculationEngine(
                null, null, null, null, leaveRepo, null, null, null, null, null);

        UUID tenantId = UUID.randomUUID();
        Employee emp = new Employee();
        emp.setId(UUID.randomUUID());

        LeaveType unpaidType = new LeaveType();
        unpaidType.setIsPaid(false);

        LeaveApplication multiHalfDay = new LeaveApplication();
        multiHalfDay.setStatus("APPROVED");
        multiHalfDay.setLeaveType(unpaidType);
        multiHalfDay.setStartDate(LocalDate.of(2026, 12, 1));
        multiHalfDay.setEndDate(LocalDate.of(2026, 12, 3));
        multiHalfDay.setIsHalfDay(true);

        when(leaveRepo.findByTenantIdAndEmployeeIdOrderByCreatedAtDesc(any(), any()))
                .thenReturn(List.of(multiHalfDay));

        Method m = PayrollCalculationEngine.class.getDeclaredMethod(
                "computeUnpaidLeaveDays", UUID.class, Employee.class, LocalDate.class, LocalDate.class);
        m.setAccessible(true);

        Exception ex = assertThrows(Exception.class,
                () -> m.invoke(engine, tenantId, emp, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31)));
        assertEquals(IllegalArgumentException.class, ex.getCause().getClass());
    }

    @Test
    void computeUnpaidLeaveDays_allowsSingleDayHalfDayLeave() throws Exception {
        LeaveApplicationRepository leaveRepo = mock(LeaveApplicationRepository.class);
        PayrollCalculationEngine engine = new PayrollCalculationEngine(
                null, null, null, null, leaveRepo, null, null, null, null, null);

        UUID tenantId = UUID.randomUUID();
        Employee emp = new Employee();
        emp.setId(UUID.randomUUID());

        LeaveType unpaidType = new LeaveType();
        unpaidType.setIsPaid(false);

        LeaveApplication singleHalfDay = new LeaveApplication();
        singleHalfDay.setStatus("APPROVED");
        unpaidType.setIsPaid(false);
        singleHalfDay.setLeaveType(unpaidType);
        singleHalfDay.setStartDate(LocalDate.of(2026, 12, 5));
        singleHalfDay.setEndDate(LocalDate.of(2026, 12, 5));
        singleHalfDay.setIsHalfDay(true);

        when(leaveRepo.findByTenantIdAndEmployeeIdOrderByCreatedAtDesc(any(), any()))
                .thenReturn(List.of(singleHalfDay));

        Method m = PayrollCalculationEngine.class.getDeclaredMethod(
                "computeUnpaidLeaveDays", UUID.class, Employee.class, LocalDate.class, LocalDate.class);
        m.setAccessible(true);

        BigDecimal result = (BigDecimal) m.invoke(
                engine, tenantId, emp, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31));
        assertEquals(0, BigDecimal.valueOf(0.5).compareTo(result));
    }
}
