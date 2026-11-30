package com.hrmspro.modules.reports.export;

import java.io.IOException;
import java.io.OutputStream;
import java.time.format.DateTimeFormatter;
import java.util.List;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.springframework.stereotype.Service;
import com.hrmspro.modules.employee.dto.EmployeeResponseDto;
import com.hrmspro.modules.attendance.dto.AttendanceResponseDto;
import com.hrmspro.modules.leave.dto.LeaveApplicationDto;
import com.hrmspro.modules.payroll.dto.PayrollRunDto;
import com.hrmspro.modules.expenses.dto.ExpenseResponseDto;

@Service
public class PdfExportService {

    private static final float MARGIN = 40f;
    private static final float ROW_HEIGHT = 18f;
    private static final float CELL_PADDING = 4f;
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    public void writeEmployeePdf(List<EmployeeResponseDto> employees, OutputStream out) throws IOException {
        try (PDDocument doc = new PDDocument()) {
            PDPage page = new PDPage(PDRectangle.LETTER);
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                addTitle(cs, page, "Employee Report");
                float y = page.getMediaBox().getHeight() - MARGIN - 30;
                String[] headers = {"ID", "Code", "Name", "Email", "Department", "Joining Date"};
                float[] colWidths = {60f, 60f, 120f, 140f, 90f, 60f};
                y = drawTableHeader(cs, y, headers, colWidths);
                for (EmployeeResponseDto e : employees) {
                    if (y < MARGIN + ROW_HEIGHT) break;
                    String email = e.getWorkEmail() != null ? e.getWorkEmail() : (e.getPersonalEmail() != null ? e.getPersonalEmail() : "");
                    String[] cells = {
                        e.getId() != null ? e.getId().toString().substring(0, 8) : "",
                        e.getEmployeeCode() != null ? e.getEmployeeCode() : "",
                        e.getFullName() != null ? e.getFullName() : (e.getFirstName() + " " + (e.getLastName() != null ? e.getLastName() : "")),
                        email,
                        e.getDepartmentName() != null ? e.getDepartmentName() : "",
                        e.getJoiningDate() != null ? e.getJoiningDate().format(DATE_FORMAT) : ""
                    };
                    y = drawTableRow(cs, y, cells, colWidths);
                }
            }
            doc.save(out);
        }
    }

    public void writeAttendancePdf(List<AttendanceResponseDto> records, OutputStream out) throws IOException {
        try (PDDocument doc = new PDDocument()) {
            PDPage page = new PDPage(PDRectangle.LETTER);
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                addTitle(cs, page, "Attendance Report");
                float y = page.getMediaBox().getHeight() - MARGIN - 30;
                String[] headers = {"Employee Code", "Date", "Status", "Check-In", "Check-Out", "Duration(m)"};
                float[] colWidths = {90f, 80f, 80f, 100f, 100f, 80f};
                y = drawTableHeader(cs, y, headers, colWidths);
                for (AttendanceResponseDto a : records) {
                    if (y < MARGIN + ROW_HEIGHT) break;
                    String[] cells = {
                        a.getEmployeeCode() != null ? a.getEmployeeCode() : (a.getEmployeeId() != null ? a.getEmployeeId().toString().substring(0, 8) : ""),
                        a.getAttendanceDate() != null ? a.getAttendanceDate().format(DATE_FORMAT) : "",
                        a.getStatus() != null ? a.getStatus() : "",
                        a.getCheckInTime() != null ? a.getCheckInTime().toString() : "",
                        a.getCheckOutTime() != null ? a.getCheckOutTime().toString() : "",
                        a.getNetWorkDurationMinutes() != null ? String.valueOf(a.getNetWorkDurationMinutes()) : ""
                    };
                    y = drawTableRow(cs, y, cells, colWidths);
                }
            }
            doc.save(out);
        }
    }

    public void writeLeavePdf(List<LeaveApplicationDto> leaves, OutputStream out) throws IOException {
        try (PDDocument doc = new PDDocument()) {
            PDPage page = new PDPage(PDRectangle.LETTER);
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                addTitle(cs, page, "Leave Report");
                float y = page.getMediaBox().getHeight() - MARGIN - 30;
                String[] headers = {"Employee", "Type", "Start", "End", "Days", "Status"};
                float[] colWidths = {120f, 100f, 80f, 80f, 50f, 80f};
                y = drawTableHeader(cs, y, headers, colWidths);
                for (LeaveApplicationDto l : leaves) {
                    if (y < MARGIN + ROW_HEIGHT) break;
                    String[] cells = {
                        l.getEmployeeName() != null ? l.getEmployeeName() : (l.getEmployeeCode() != null ? l.getEmployeeCode() : ""),
                        l.getLeaveTypeName() != null ? l.getLeaveTypeName() : (l.getLeaveTypeCode() != null ? l.getLeaveTypeCode() : ""),
                        l.getStartDate() != null ? l.getStartDate().format(DATE_FORMAT) : "",
                        l.getEndDate() != null ? l.getEndDate().format(DATE_FORMAT) : "",
                        l.getTotalDays() != null ? l.getTotalDays().toString() : "",
                        l.getStatus() != null ? l.getStatus() : ""
                    };
                    y = drawTableRow(cs, y, cells, colWidths);
                }
            }
            doc.save(out);
        }
    }

    public void writePayrollPdf(List<PayrollRunDto> payrolls, OutputStream out) throws IOException {
        try (PDDocument doc = new PDDocument()) {
            PDPage page = new PDPage(PDRectangle.LETTER);
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                addTitle(cs, page, "Payroll Summary Report");
                float y = page.getMediaBox().getHeight() - MARGIN - 30;
                String[] headers = {"Run #", "Type", "Status", "Employees", "Gross", "Deductions", "Net"};
                float[] colWidths = {50f, 80f, 80f, 70f, 80f, 80f, 80f};
                y = drawTableHeader(cs, y, headers, colWidths);
                for (PayrollRunDto p : payrolls) {
                    if (y < MARGIN + ROW_HEIGHT) break;
                    String[] cells = {
                        p.getRunNumber() != null ? String.valueOf(p.getRunNumber()) : "",
                        p.getRunType() != null ? p.getRunType() : "",
                        p.getStatus() != null ? p.getStatus() : "",
                        p.getProcessedEmployees() != null ? String.valueOf(p.getProcessedEmployees()) : "",
                        p.getTotalGross() != null ? String.format("%.2f", p.getTotalGross()) : "0.00",
                        p.getTotalDeductions() != null ? String.format("%.2f", p.getTotalDeductions()) : "0.00",
                        p.getTotalNet() != null ? String.format("%.2f", p.getTotalNet()) : "0.00"
                    };
                    y = drawTableRow(cs, y, cells, colWidths);
                }
            }
            doc.save(out);
        }
    }

    public void writeExpensePdf(List<ExpenseResponseDto> expenses, OutputStream out) throws IOException {
        try (PDDocument doc = new PDDocument()) {
            PDPage page = new PDPage(PDRectangle.LETTER);
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                addTitle(cs, page, "Expense Report");
                float y = page.getMediaBox().getHeight() - MARGIN - 30;
                String[] headers = {"Employee", "Category", "Amount", "Date", "Status"};
                float[] colWidths = {120f, 100f, 80f, 80f, 80f};
                y = drawTableHeader(cs, y, headers, colWidths);
                for (ExpenseResponseDto e : expenses) {
                    if (y < MARGIN + ROW_HEIGHT) break;
                    String[] cells = {
                        e.getEmployeeName() != null ? e.getEmployeeName() : "",
                        e.getCategory() != null ? e.getCategory().name() : "",
                        e.getAmount() != null ? String.format("%.2f", e.getAmount()) : "0.00",
                        e.getExpenseDate() != null ? e.getExpenseDate().format(DATE_FORMAT) : "",
                        e.getStatus() != null ? e.getStatus().name() : ""
                    };
                    y = drawTableRow(cs, y, cells, colWidths);
                }
            }
            doc.save(out);
        }
    }

    private void addTitle(PDPageContentStream cs, PDPage page, String title) throws IOException {
        cs.beginText();
        cs.setFont(PDType1Font.HELVETICA_BOLD, 16);
        cs.newLineAtOffset(MARGIN, page.getMediaBox().getHeight() - MARGIN);
        cs.showText(title);
        cs.endText();
    }

    private float drawTableHeader(PDPageContentStream cs, float yStart, String[] headers, float[] colWidths) throws IOException {
        cs.setFont(PDType1Font.HELVETICA_BOLD, 10);
        float y = yStart;
        float x = MARGIN;
        for (int i = 0; i < headers.length; i++) {
            cs.beginText();
            cs.newLineAtOffset(x + CELL_PADDING, y - ROW_HEIGHT + CELL_PADDING);
            cs.showText(headers[i]);
            cs.endText();
            x += colWidths[i];
        }
        return y - ROW_HEIGHT;
    }

    private float drawTableRow(PDPageContentStream cs, float yStart, String[] cells, float[] colWidths) throws IOException {
        cs.setFont(PDType1Font.HELVETICA, 9);
        float y = yStart;
        float x = MARGIN;
        for (int i = 0; i < cells.length; i++) {
            cs.beginText();
            cs.newLineAtOffset(x + CELL_PADDING, y - ROW_HEIGHT + CELL_PADDING);
            String text = cells[i] != null ? cells[i] : "";
            if (text.length() > 25) {
                text = text.substring(0, 22) + "...";
            }
            cs.showText(text);
            cs.endText();
            x += colWidths[i];
        }
        return y - ROW_HEIGHT;
    }
}
