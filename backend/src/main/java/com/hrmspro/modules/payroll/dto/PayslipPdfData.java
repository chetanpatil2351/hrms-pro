package com.hrmspro.modules.payroll.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PayslipPdfData {
    private String companyName;
    private String companyAddress;

    private String payslipNumber;
    private LocalDate issueDate;
    private String paymentStatus;

    private Integer year;
    private Integer month;
    private String periodName;
    private LocalDate periodStartDate;
    private LocalDate periodEndDate;

    private String employeeName;
    private String employeeCode;
    private String designation;
    private String departmentName;
    private String branchName;
    private LocalDate joiningDate;
    private String panNumberMasked;
    private String aadhaarNumberMasked;

    private Integer totalDays;
    private BigDecimal payableDays;
    private BigDecimal workedDays;
    private BigDecimal unpaidLeaveDays;
    private BigDecimal holidaysAndWeeklyOffs;

    private BigDecimal grossEarnings;
    private BigDecimal totalDeductions;
    private BigDecimal employerContributions;
    private BigDecimal netSalary;

    private List<PayslipLineItemData> earnings;
    private List<PayslipLineItemData> deductions;
    private List<PayslipLineItemData> employerContributionsList;
}
