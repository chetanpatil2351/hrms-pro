package com.hrmspro.modules.payroll;

import com.hrmspro.modules.payroll.dto.PayslipLineItemData;
import com.hrmspro.modules.payroll.dto.PayslipPdfData;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

@Service
public class PayslipPdfService {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    private static final float PAGE_MARGIN = 36f;
    private static final float PAGE_WIDTH = 595.28f; // A4 width
    private static final float CONTENT_WIDTH = PAGE_WIDTH - (2 * PAGE_MARGIN); // 523.28f

    public byte[] generatePayslipPdf(PayslipPdfData data) throws IOException {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            writePayslipPdf(data, baos);
            return baos.toByteArray();
        }
    }

    public void writePayslipPdf(PayslipPdfData data, OutputStream out) throws IOException {
        try (PDDocument doc = new PDDocument()) {
            PDPage page = new PDPage(PDRectangle.A4);
            doc.addPage(page);

            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                float y = 806f; // top margin

                // 1. Header Banner
                y = drawHeader(cs, y, data);

                // 2. Metadata Bar (Payslip No, Date, Status)
                y = drawMetaBar(cs, y, data);

                // 3. Employee & Attendance Details Grid
                y = drawEmployeeDetailsGrid(cs, y, data);

                // 4. Earnings and Deductions Side-by-Side Tables
                y = drawEarningsAndDeductions(cs, y, data);

                // 5. Net Salary Highlight Banner
                y = drawNetPayBanner(cs, y, data);

                // 6. Optional Employer Contributions
                if (data.getEmployerContributionsList() != null && !data.getEmployerContributionsList().isEmpty()) {
                    y = drawEmployerContributions(cs, y, data.getEmployerContributionsList());
                }

                // 7. Footer
                drawFooter(cs, data);
            }

            doc.save(out);
        }
    }

    private float drawHeader(PDPageContentStream cs, float yStart, PayslipPdfData data) throws IOException {
        float headerHeight = 70f;
        float y = yStart - headerHeight;

        // Dark Navy Background
        cs.setNonStrokingColor(30, 58, 138); // #1E3A8A
        cs.addRect(PAGE_MARGIN, y, CONTENT_WIDTH, headerHeight);
        cs.fill();

        // Company Name
        String company = data.getCompanyName() != null && !data.getCompanyName().isBlank()
                ? data.getCompanyName().toUpperCase()
                : "HRMS PRO ENTERPRISE";
        drawText(cs, PDType1Font.HELVETICA_BOLD, 15, 255, 255, 255, PAGE_MARGIN + 16, y + 46, company);

        // Subtitle
        drawText(cs, PDType1Font.HELVETICA, 10, 203, 213, 225, PAGE_MARGIN + 16, y + 30, "EMPLOYEE SALARY SLIP");

        // Period on the right
        String periodStr = "Period: " + (data.getPeriodName() != null ? data.getPeriodName() : (data.getMonth() + "/" + data.getYear()));
        drawText(cs, PDType1Font.HELVETICA_BOLD, 11, 255, 255, 255, PAGE_WIDTH - PAGE_MARGIN - 160, y + 40, periodStr);

        if (data.getPeriodStartDate() != null && data.getPeriodEndDate() != null) {
            String datesStr = data.getPeriodStartDate().format(DATE_FORMAT) + " to " + data.getPeriodEndDate().format(DATE_FORMAT);
            drawText(cs, PDType1Font.HELVETICA, 8, 203, 213, 225, PAGE_WIDTH - PAGE_MARGIN - 160, y + 26, datesStr);
        }

        return y - 10f;
    }

    private float drawMetaBar(PDPageContentStream cs, float yStart, PayslipPdfData data) throws IOException {
        float height = 22f;
        float y = yStart - height;

        // Slate background
        cs.setNonStrokingColor(241, 245, 249); // #F1F5F9
        cs.addRect(PAGE_MARGIN, y, CONTENT_WIDTH, height);
        cs.fill();

        // Border
        cs.setStrokingColor(203, 213, 225);
        cs.setLineWidth(0.8f);
        cs.addRect(PAGE_MARGIN, y, CONTENT_WIDTH, height);
        cs.stroke();

        float textY = y + 7f;
        // Payslip Number
        String psNum = "Payslip No: " + (data.getPayslipNumber() != null ? data.getPayslipNumber() : "N/A");
        drawText(cs, PDType1Font.HELVETICA_BOLD, 9, 30, 41, 59, PAGE_MARGIN + 10, textY, psNum);

        // Issue Date
        String issueDateStr = "Issue Date: " + (data.getIssueDate() != null ? data.getIssueDate().format(DATE_FORMAT) : LocalDate.now().format(DATE_FORMAT));
        drawText(cs, PDType1Font.HELVETICA, 9, 71, 85, 105, PAGE_MARGIN + 220, textY, issueDateStr);

        // Payment Status
        String status = data.getPaymentStatus() != null ? data.getPaymentStatus() : "PAID";
        int r = "PAID".equalsIgnoreCase(status) ? 22 : 185;
        int g = "PAID".equalsIgnoreCase(status) ? 101 : 28;
        int b = "PAID".equalsIgnoreCase(status) ? 52 : 28;
        drawText(cs, PDType1Font.HELVETICA_BOLD, 9, r, g, b, PAGE_WIDTH - PAGE_MARGIN - 120, textY, "Status: " + status);

        return y - 10f;
    }

    private float drawEmployeeDetailsGrid(PDPageContentStream cs, float yStart, PayslipPdfData data) throws IOException {
        float height = 80f;
        float y = yStart - height;

        // Outer box
        cs.setStrokingColor(203, 213, 225);
        cs.setLineWidth(0.8f);
        cs.addRect(PAGE_MARGIN, y, CONTENT_WIDTH, height);
        cs.stroke();

        // Left Column (Employee Details)
        float leftX = PAGE_MARGIN + 10f;
        float leftValX = PAGE_MARGIN + 110f;
        float rightX = PAGE_MARGIN + 270f;
        float rightValX = PAGE_MARGIN + 380f;

        float row1 = y + 64f;
        float row2 = y + 49f;
        float row3 = y + 34f;
        float row4 = y + 19f;
        float row5 = y + 4f;

        // Row 1
        drawLabelAndValue(cs, "Employee Name:", data.getEmployeeName(), leftX, leftValX, row1);
        drawLabelAndValue(cs, "Date of Joining:", data.getJoiningDate() != null ? data.getJoiningDate().format(DATE_FORMAT) : "N/A", rightX, rightValX, row1);

        // Row 2
        drawLabelAndValue(cs, "Employee Code:", data.getEmployeeCode(), leftX, leftValX, row2);
        drawLabelAndValue(cs, "PAN Number:", data.getPanNumberMasked() != null ? data.getPanNumberMasked() : "N/A", rightX, rightValX, row2);

        // Row 3
        drawLabelAndValue(cs, "Department:", data.getDepartmentName(), leftX, leftValX, row3);
        drawLabelAndValue(cs, "Aadhaar:", data.getAadhaarNumberMasked() != null ? data.getAadhaarNumberMasked() : "N/A", rightX, rightValX, row3);

        // Row 4
        drawLabelAndValue(cs, "Designation:", data.getDesignation(), leftX, leftValX, row4);
        String daysStr = (data.getTotalDays() != null ? data.getTotalDays() : 30) + " / " + (data.getPayableDays() != null ? data.getPayableDays().toString() : "30");
        drawLabelAndValue(cs, "Total / Paid Days:", daysStr, rightX, rightValX, row4);

        // Row 5
        drawLabelAndValue(cs, "Branch:", data.getBranchName(), leftX, leftValX, row5);
        drawLabelAndValue(cs, "Loss of Pay (LOP):", data.getUnpaidLeaveDays() != null ? data.getUnpaidLeaveDays().toString() : "0", rightX, rightValX, row5);

        return y - 12f;
    }

    private void drawLabelAndValue(PDPageContentStream cs, String label, String value, float labelX, float valX, float y) throws IOException {
        drawText(cs, PDType1Font.HELVETICA_BOLD, 8.5f, 71, 85, 105, labelX, y, label);
        String val = value != null && !value.isBlank() ? value : "N/A";
        if (val.length() > 24) val = val.substring(0, 22) + "...";
        drawText(cs, PDType1Font.HELVETICA, 8.5f, 15, 23, 42, valX, y, val);
    }

    private float drawEarningsAndDeductions(PDPageContentStream cs, float yStart, PayslipPdfData data) throws IOException {
        float colWidth = (CONTENT_WIDTH - 10f) / 2f; // 256.64f
        float leftColX = PAGE_MARGIN;
        float rightColX = PAGE_MARGIN + colWidth + 10f;

        List<PayslipLineItemData> earnings = data.getEarnings() != null && !data.getEarnings().isEmpty()
                ? data.getEarnings()
                : defaultEarningsList(data.getGrossEarnings());

        List<PayslipLineItemData> deductions = data.getDeductions() != null && !data.getDeductions().isEmpty()
                ? data.getDeductions()
                : defaultDeductionsList(data.getTotalDeductions());

        int maxRows = Math.max(earnings.size(), deductions.size());
        if (maxRows < 3) maxRows = 3;

        float headerHeight = 20f;
        float rowHeight = 18f;
        float tableHeight = headerHeight + (maxRows * rowHeight) + rowHeight; // includes total row
        float yTable = yStart - tableHeight;

        // Draw Earnings Table Header (#E0F2FE)
        cs.setNonStrokingColor(224, 242, 254);
        cs.addRect(leftColX, yStart - headerHeight, colWidth, headerHeight);
        cs.fill();
        drawText(cs, PDType1Font.HELVETICA_BOLD, 9.5f, 3, 105, 161, leftColX + 8, yStart - 14, "EARNINGS");
        drawText(cs, PDType1Font.HELVETICA_BOLD, 9.5f, 3, 105, 161, leftColX + colWidth - 75, yStart - 14, "AMOUNT (INR)");

        // Draw Deductions Table Header (#FFE4E6)
        cs.setNonStrokingColor(255, 228, 230);
        cs.addRect(rightColX, yStart - headerHeight, colWidth, headerHeight);
        cs.fill();
        drawText(cs, PDType1Font.HELVETICA_BOLD, 9.5f, 190, 18, 60, rightColX + 8, yStart - 14, "DEDUCTIONS");
        drawText(cs, PDType1Font.HELVETICA_BOLD, 9.5f, 190, 18, 60, rightColX + colWidth - 75, yStart - 14, "AMOUNT (INR)");

        // Table Borders
        cs.setStrokingColor(203, 213, 225);
        cs.setLineWidth(0.8f);
        cs.addRect(leftColX, yTable, colWidth, tableHeight);
        cs.stroke();
        cs.addRect(rightColX, yTable, colWidth, tableHeight);
        cs.stroke();

        // Rows
        for (int i = 0; i < maxRows; i++) {
            float rowY = yStart - headerHeight - ((i + 1) * rowHeight) + 5f;

            // Earnings item
            if (i < earnings.size()) {
                PayslipLineItemData item = earnings.get(i);
                String name = sanitizeText(item.getComponentName());
                if (name.length() > 25) name = name.substring(0, 23) + "...";
                drawText(cs, PDType1Font.HELVETICA, 8.5f, 51, 65, 85, leftColX + 8, rowY, name);
                String amt = formatCurrency(item.getAmount());
                drawText(cs, PDType1Font.HELVETICA, 8.5f, 15, 23, 42, leftColX + colWidth - 65, rowY, amt);
            }

            // Deductions item
            if (i < deductions.size()) {
                PayslipLineItemData item = deductions.get(i);
                String name = sanitizeText(item.getComponentName());
                if (name.length() > 25) name = name.substring(0, 23) + "...";
                drawText(cs, PDType1Font.HELVETICA, 8.5f, 51, 65, 85, rightColX + 8, rowY, name);
                String amt = formatCurrency(item.getAmount());
                drawText(cs, PDType1Font.HELVETICA, 8.5f, 15, 23, 42, rightColX + colWidth - 65, rowY, amt);
            }

            // Light horizontal grid line
            cs.setStrokingColor(241, 245, 249);
            cs.setLineWidth(0.5f);
            cs.moveTo(leftColX, rowY - 4f);
            cs.lineTo(leftColX + colWidth, rowY - 4f);
            cs.stroke();
            cs.moveTo(rightColX, rowY - 4f);
            cs.lineTo(rightColX + colWidth, rowY - 4f);
            cs.stroke();
        }

        // Totals Row
        float totalRowY = yTable + 6f;
        // Background fill for totals row
        cs.setNonStrokingColor(248, 250, 252);
        cs.addRect(leftColX, yTable, colWidth, rowHeight);
        cs.fill();
        cs.addRect(rightColX, yTable, colWidth, rowHeight);
        cs.fill();

        // Top line for totals
        cs.setStrokingColor(203, 213, 225);
        cs.setLineWidth(0.8f);
        cs.moveTo(leftColX, yTable + rowHeight);
        cs.lineTo(leftColX + colWidth, yTable + rowHeight);
        cs.stroke();
        cs.moveTo(rightColX, yTable + rowHeight);
        cs.lineTo(rightColX + colWidth, yTable + rowHeight);
        cs.stroke();

        // Earnings Total
        drawText(cs, PDType1Font.HELVETICA_BOLD, 9f, 15, 23, 42, leftColX + 8, totalRowY, "Gross Earnings");
        drawText(cs, PDType1Font.HELVETICA_BOLD, 9f, 15, 23, 42, leftColX + colWidth - 75, totalRowY, formatCurrency(data.getGrossEarnings()));

        // Deductions Total
        drawText(cs, PDType1Font.HELVETICA_BOLD, 9f, 15, 23, 42, rightColX + 8, totalRowY, "Total Deductions");
        drawText(cs, PDType1Font.HELVETICA_BOLD, 9f, 15, 23, 42, rightColX + colWidth - 75, totalRowY, formatCurrency(data.getTotalDeductions()));

        return yTable - 12f;
    }

    private float drawNetPayBanner(PDPageContentStream cs, float yStart, PayslipPdfData data) throws IOException {
        float height = 44f;
        float y = yStart - height;

        // Soft Emerald Background
        cs.setNonStrokingColor(236, 253, 245); // #ECFDF5
        cs.addRect(PAGE_MARGIN, y, CONTENT_WIDTH, height);
        cs.fill();

        // Border Emerald
        cs.setStrokingColor(16, 185, 129); // #10B981
        cs.setLineWidth(1.2f);
        cs.addRect(PAGE_MARGIN, y, CONTENT_WIDTH, height);
        cs.stroke();

        // Net Amount
        String netFormatted = "NET TAKE-HOME SALARY: INR " + formatCurrency(data.getNetSalary());
        drawText(cs, PDType1Font.HELVETICA_BOLD, 12, 6, 95, 70, PAGE_MARGIN + 14, y + 26, netFormatted);

        // Amount in Words
        String inWords = "In Words: " + convertAmountToWords(data.getNetSalary());
        if (inWords.length() > 75) inWords = inWords.substring(0, 72) + "...";
        drawText(cs, PDType1Font.HELVETICA_OBLIQUE, 8.5f, 51, 65, 85, PAGE_MARGIN + 14, y + 11, inWords);

        return y - 12f;
    }

    private float drawEmployerContributions(PDPageContentStream cs, float yStart, List<PayslipLineItemData> contributions) throws IOException {
        float height = 30f + (contributions.size() * 14f);
        float y = yStart - height;

        cs.setNonStrokingColor(248, 250, 252);
        cs.addRect(PAGE_MARGIN, y, CONTENT_WIDTH, height);
        cs.fill();

        cs.setStrokingColor(226, 232, 240);
        cs.setLineWidth(0.8f);
        cs.addRect(PAGE_MARGIN, y, CONTENT_WIDTH, height);
        cs.stroke();

        drawText(cs, PDType1Font.HELVETICA_BOLD, 9, 30, 41, 59, PAGE_MARGIN + 10, y + height - 16, "EMPLOYER CONTRIBUTIONS (Statutory Benefits)");

        float rowY = y + height - 30;
        for (PayslipLineItemData item : contributions) {
            drawText(cs, PDType1Font.HELVETICA, 8, 71, 85, 105, PAGE_MARGIN + 14, rowY, sanitizeText(item.getComponentName()));
            drawText(cs, PDType1Font.HELVETICA, 8, 15, 23, 42, PAGE_MARGIN + 220, rowY, "INR " + formatCurrency(item.getAmount()));
            rowY -= 14;
        }

        return y - 10f;
    }

    private void drawFooter(PDPageContentStream cs, PayslipPdfData data) throws IOException {
        float y = 50f;

        // Separator Line
        cs.setStrokingColor(203, 213, 225);
        cs.setLineWidth(0.8f);
        cs.moveTo(PAGE_MARGIN, y);
        cs.lineTo(PAGE_WIDTH - PAGE_MARGIN, y);
        cs.stroke();

        // Footer Text
        drawText(cs, PDType1Font.HELVETICA, 7.5f, 100, 116, 139, PAGE_MARGIN, y - 12,
                "Note: This is a system-generated document generated by HRMS Pro and does not require a physical signature.");
        drawText(cs, PDType1Font.HELVETICA_OBLIQUE, 7.5f, 148, 163, 184, PAGE_MARGIN, y - 22,
                "Confidential -- Strictly intended for the designated employee. Any unauthorized reproduction or distribution is prohibited.");
    }

    private void drawText(PDPageContentStream cs, PDFont font, float fontSize, int r, int g, int b, float x, float y, String text) throws IOException {
        cs.beginText();
        cs.setFont(font, fontSize);
        cs.setNonStrokingColor(r, g, b);
        cs.newLineAtOffset(x, y);
        cs.showText(sanitizeText(text));
        cs.endText();
    }

    private String sanitizeText(String text) {
        if (text == null) return "";
        // Replace non-WinAnsi characters to prevent PDFBox Type 1 font encoding crashes
        return text.replace("₹", "INR ")
                .replace("\n", " ")
                .replace("\r", "")
                .replace("\t", " ")
                .trim();
    }

    private String formatCurrency(BigDecimal amount) {
        if (amount == null) return "0.00";
        return String.format("%,.2f", amount.setScale(2, RoundingMode.HALF_UP));
    }

    private List<PayslipLineItemData> defaultEarningsList(BigDecimal gross) {
        List<PayslipLineItemData> list = new ArrayList<>();
        list.add(PayslipLineItemData.builder()
                .componentName("Basic & Allowances")
                .componentCode("BASIC_GROSS")
                .amount(gross != null ? gross : BigDecimal.ZERO)
                .build());
        return list;
    }

    private List<PayslipLineItemData> defaultDeductionsList(BigDecimal totalDeductions) {
        List<PayslipLineItemData> list = new ArrayList<>();
        list.add(PayslipLineItemData.builder()
                .componentName("Total Statutory & Other Deductions")
                .componentCode("TOTAL_DED")
                .amount(totalDeductions != null ? totalDeductions : BigDecimal.ZERO)
                .build());
        return list;
    }

    // Number to words converter for INR
    public static String convertAmountToWords(BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            return "INR Zero Only";
        }

        long rupees = amount.longValue();
        int paise = amount.remainder(BigDecimal.ONE).multiply(BigDecimal.valueOf(100)).intValue();

        StringBuilder words = new StringBuilder("INR ");
        words.append(convertNumberToWords(rupees)).append(" Rupees");

        if (paise > 0) {
            words.append(" and ").append(convertNumberToWords(paise)).append(" Paise");
        }
        words.append(" Only");

        return words.toString();
    }

    private static final String[] ONES = {
            "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
            "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
            "Seventeen", "Eighteen", "Nineteen"
    };

    private static final String[] TENS = {
            "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"
    };

    private static String convertNumberToWords(long n) {
        if (n == 0) return "Zero";
        if (n < 0) return "Minus " + convertNumberToWords(-n);

        StringBuilder sb = new StringBuilder();

        if (n >= 10000000) { // Crores (1,00,00,000)
            sb.append(convertNumberToWords(n / 10000000)).append(" Crore ");
            n %= 10000000;
        }
        if (n >= 100000) { // Lakhs (1,00,000)
            sb.append(convertNumberToWords(n / 100000)).append(" Lakh ");
            n %= 100000;
        }
        if (n >= 1000) { // Thousands (1,000)
            sb.append(convertNumberToWords(n / 1000)).append(" Thousand ");
            n %= 1000;
        }
        if (n >= 100) { // Hundreds (100)
            sb.append(convertNumberToWords(n / 100)).append(" Hundred ");
            n %= 100;
        }
        if (n > 0) {
            if (n < 20) {
                sb.append(ONES[(int) n]);
            } else {
                sb.append(TENS[(int) (n / 10)]);
                if (n % 10 > 0) {
                    sb.append(" ").append(ONES[(int) (n % 10)]);
                }
            }
        }

        return sb.toString().trim();
    }
}
