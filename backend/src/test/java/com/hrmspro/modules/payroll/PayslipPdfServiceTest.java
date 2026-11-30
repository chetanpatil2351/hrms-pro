package com.hrmspro.modules.payroll;

import com.hrmspro.modules.payroll.dto.PayslipLineItemData;
import com.hrmspro.modules.payroll.dto.PayslipPdfData;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PayslipPdfServiceTest {

    private PayslipPdfService payslipPdfService;

    @BeforeEach
    void setUp() {
        payslipPdfService = new PayslipPdfService();
    }

    @Test
    @DisplayName("Should generate valid non-empty PDF document with proper pages")
    void testGeneratePayslipPdf_Success() throws IOException {
        PayslipPdfData data = PayslipPdfData.builder()
                .companyName("Acme Solutions Private Limited")
                .payslipNumber("PS-2026-04-EMP001")
                .issueDate(LocalDate.of(2026, 4, 30))
                .paymentStatus("PAID")
                .year(2026)
                .month(4)
                .periodName("April 2026")
                .periodStartDate(LocalDate.of(2026, 4, 1))
                .periodEndDate(LocalDate.of(2026, 4, 30))
                .employeeName("Sarah Connor")
                .employeeCode("EMP-1001")
                .designation("Lead Software Engineer")
                .departmentName("Product Engineering")
                .branchName("Bangalore Tech Park")
                .joiningDate(LocalDate.of(2022, 6, 15))
                .panNumberMasked("ABCDE****F")
                .aadhaarNumberMasked("****-****-1234")
                .totalDays(30)
                .payableDays(new BigDecimal("30.0"))
                .workedDays(new BigDecimal("22.0"))
                .unpaidLeaveDays(BigDecimal.ZERO)
                .holidaysAndWeeklyOffs(new BigDecimal("8.0"))
                .grossEarnings(new BigDecimal("85000.00"))
                .totalDeductions(new BigDecimal("9200.00"))
                .employerContributions(new BigDecimal("3600.00"))
                .netSalary(new BigDecimal("75800.00"))
                .earnings(List.of(
                        PayslipLineItemData.builder().componentName("Basic Salary").componentCode("BASIC").amount(new BigDecimal("42500.00")).build(),
                        PayslipLineItemData.builder().componentName("House Rent Allowance").componentCode("HRA").amount(new BigDecimal("21250.00")).build(),
                        PayslipLineItemData.builder().componentName("Special Allowance").componentCode("SPL_ALW").amount(new BigDecimal("21250.00")).build()
                ))
                .deductions(List.of(
                        PayslipLineItemData.builder().componentName("Employee Provident Fund").componentCode("EPF_EE").amount(new BigDecimal("5100.00")).build(),
                        PayslipLineItemData.builder().componentName("Professional Tax").componentCode("PT").amount(new BigDecimal("200.00")).build(),
                        PayslipLineItemData.builder().componentName("Tax Deducted at Source").componentCode("TDS").amount(new BigDecimal("3900.00")).build()
                ))
                .employerContributionsList(List.of(
                        PayslipLineItemData.builder().componentName("Provident Fund (Employer)").componentCode("EPF_ER").amount(new BigDecimal("3600.00")).build()
                ))
                .build();

        byte[] pdfBytes = payslipPdfService.generatePayslipPdf(data);

        assertThat(pdfBytes).isNotNull();
        assertThat(pdfBytes.length).isGreaterThan(1000);

        // Verify PDF can be loaded and parsed by PDFBox
        try (PDDocument doc = PDDocument.load(new ByteArrayInputStream(pdfBytes))) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
        }
    }

    @Test
    @DisplayName("Should handle missing or empty line items gracefully without throwing error")
    void testGeneratePayslipPdf_WithEmptyLineItems() throws IOException {
        PayslipPdfData data = PayslipPdfData.builder()
                .companyName("Test Tenant")
                .payslipNumber("PS-2026-01-EMP002")
                .year(2026)
                .month(1)
                .employeeName("John Doe")
                .employeeCode("EMP-002")
                .grossEarnings(new BigDecimal("50000.00"))
                .totalDeductions(new BigDecimal("5000.00"))
                .netSalary(new BigDecimal("45000.00"))
                .earnings(null)
                .deductions(null)
                .build();

        byte[] pdfBytes = payslipPdfService.generatePayslipPdf(data);

        assertThat(pdfBytes).isNotNull();
        assertThat(pdfBytes.length).isGreaterThan(500);

        try (PDDocument doc = PDDocument.load(new ByteArrayInputStream(pdfBytes))) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
        }
    }

    @Test
    @DisplayName("Should convert currency amounts into English words accurately")
    void testConvertAmountToWords() {
        assertThat(PayslipPdfService.convertAmountToWords(BigDecimal.ZERO)).isEqualTo("INR Zero Only");
        assertThat(PayslipPdfService.convertAmountToWords(new BigDecimal("100"))).isEqualTo("INR One Hundred Rupees Only");
        assertThat(PayslipPdfService.convertAmountToWords(new BigDecimal("1500.50")))
                .isEqualTo("INR One Thousand Five Hundred Rupees and Fifty Paise Only");
        assertThat(PayslipPdfService.convertAmountToWords(new BigDecimal("75800.00")))
                .isEqualTo("INR Seventy Five Thousand Eight Hundred Rupees Only");
        assertThat(PayslipPdfService.convertAmountToWords(new BigDecimal("1250000.00")))
                .isEqualTo("INR Twelve Lakh Fifty Thousand Rupees Only");
    }
}
