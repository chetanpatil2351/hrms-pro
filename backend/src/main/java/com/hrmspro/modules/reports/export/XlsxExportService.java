package com.hrmspro.modules.reports.export;

import com.hrmspro.modules.employee.dto.EmployeeResponseDto;
import com.hrmspro.modules.attendance.dto.AttendanceResponseDto;
import com.hrmspro.modules.leave.dto.LeaveApplicationDto;
import com.hrmspro.modules.payroll.dto.PayrollRunDto;
import com.hrmspro.modules.expenses.dto.ExpenseResponseDto;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.OutputStream;
import java.util.List;

@Service
@RequiredArgsConstructor
public class XlsxExportService {

    private CellStyle createHeaderStyle(Workbook wb) {
        Font bold = wb.createFont();
        bold.setBold(true);
        CellStyle style = wb.createCellStyle();
        style.setFont(bold);
        return style;
    }

    private CellStyle createDateStyle(Workbook wb) {
        CreationHelper ch = wb.getCreationHelper();
        CellStyle style = wb.createCellStyle();
        style.setDataFormat(ch.createDataFormat().getFormat("yyyy-mm-dd"));
        return style;
    }

    private CellStyle createCurrencyStyle(Workbook wb) {
        CreationHelper ch = wb.getCreationHelper();
        CellStyle style = wb.createCellStyle();
        style.setDataFormat(ch.createDataFormat().getFormat("$#,##0.00"));
        return style;
    }

    public void writeEmployeeWorkbook(List<EmployeeResponseDto> data, OutputStream out) throws IOException {
        try (Workbook wb = new XSSFWorkbook()) {
            CellStyle headerStyle = createHeaderStyle(wb);
            CellStyle dateStyle = createDateStyle(wb);
            Sheet sheet = wb.createSheet("Employees");
            String[] cols = {"ID", "Code", "Name", "Email", "Phone", "Department", "Branch", "Joining Date"};
            Row header = sheet.createRow(0);
            for (int i = 0; i < cols.length; i++) {
                Cell cell = header.createCell(i);
                cell.setCellValue(cols[i]);
                cell.setCellStyle(headerStyle);
            }
            int rowIdx = 1;
            for (EmployeeResponseDto emp : data) {
                Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(emp.getId() != null ? emp.getId().toString() : "");
                row.createCell(1).setCellValue(emp.getEmployeeCode() != null ? emp.getEmployeeCode() : "");
                row.createCell(2).setCellValue(emp.getFullName() != null ? emp.getFullName() : (emp.getFirstName() + " " + (emp.getLastName() != null ? emp.getLastName() : "")));
                String email = emp.getWorkEmail() != null ? emp.getWorkEmail() : (emp.getPersonalEmail() != null ? emp.getPersonalEmail() : "");
                row.createCell(3).setCellValue(email);
                row.createCell(4).setCellValue(emp.getPhone() != null ? emp.getPhone() : "");
                row.createCell(5).setCellValue(emp.getDepartmentName() != null ? emp.getDepartmentName() : "");
                row.createCell(6).setCellValue(emp.getBranchName() != null ? emp.getBranchName() : "");
                Cell joinCell = row.createCell(7);
                if (emp.getJoiningDate() != null) {
                    joinCell.setCellValue(emp.getJoiningDate().toString());
                    joinCell.setCellStyle(dateStyle);
                }
            }
            autoSizeColumns(sheet, cols.length);
            wb.write(out);
        }
    }

    public void writeAttendanceWorkbook(List<AttendanceResponseDto> data, OutputStream out) throws IOException {
        try (Workbook wb = new XSSFWorkbook()) {
            CellStyle headerStyle = createHeaderStyle(wb);
            CellStyle dateStyle = createDateStyle(wb);
            Sheet sheet = wb.createSheet("Attendance");
            String[] cols = {"Employee Code", "Date", "Status", "Check In", "Check Out", "Net Minutes"};
            Row header = sheet.createRow(0);
            for (int i = 0; i < cols.length; i++) {
                Cell cell = header.createCell(i);
                cell.setCellValue(cols[i]);
                cell.setCellStyle(headerStyle);
            }
            int rowIdx = 1;
            for (AttendanceResponseDto a : data) {
                Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(a.getEmployeeCode() != null ? a.getEmployeeCode() : (a.getEmployeeId() != null ? a.getEmployeeId().toString() : ""));
                Cell dateCell = row.createCell(1);
                if (a.getAttendanceDate() != null) {
                    dateCell.setCellValue(a.getAttendanceDate().toString());
                    dateCell.setCellStyle(dateStyle);
                }
                row.createCell(2).setCellValue(a.getStatus() != null ? a.getStatus() : "");
                row.createCell(3).setCellValue(a.getCheckInTime() != null ? a.getCheckInTime().toString() : "");
                row.createCell(4).setCellValue(a.getCheckOutTime() != null ? a.getCheckOutTime().toString() : "");
                if (a.getNetWorkDurationMinutes() != null) {
                    row.createCell(5).setCellValue(a.getNetWorkDurationMinutes());
                }
            }
            autoSizeColumns(sheet, cols.length);
            wb.write(out);
        }
    }

    public void writeLeaveWorkbook(List<LeaveApplicationDto> data, OutputStream out) throws IOException {
        try (Workbook wb = new XSSFWorkbook()) {
            CellStyle headerStyle = createHeaderStyle(wb);
            CellStyle dateStyle = createDateStyle(wb);
            Sheet sheet = wb.createSheet("Leaves");
            String[] cols = {"ID", "Employee", "Leave Type", "Start", "End", "Days", "Status"};
            Row header = sheet.createRow(0);
            for (int i = 0; i < cols.length; i++) {
                Cell cell = header.createCell(i);
                cell.setCellValue(cols[i]);
                cell.setCellStyle(headerStyle);
            }
            int rowIdx = 1;
            for (LeaveApplicationDto l : data) {
                Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(l.getId() != null ? l.getId().toString() : "");
                row.createCell(1).setCellValue(l.getEmployeeName() != null ? l.getEmployeeName() : "");
                row.createCell(2).setCellValue(l.getLeaveTypeName() != null ? l.getLeaveTypeName() : "");
                Cell start = row.createCell(3);
                if (l.getStartDate() != null) { start.setCellValue(l.getStartDate().toString()); start.setCellStyle(dateStyle); }
                Cell end = row.createCell(4);
                if (l.getEndDate() != null) { end.setCellValue(l.getEndDate().toString()); end.setCellStyle(dateStyle); }
                row.createCell(5).setCellValue(l.getTotalDays() != null ? l.getTotalDays().doubleValue() : 0.0);
                row.createCell(6).setCellValue(l.getStatus() != null ? l.getStatus() : "");
            }
            autoSizeColumns(sheet, cols.length);
            wb.write(out);
        }
    }

    public void writePayrollWorkbook(List<PayrollRunDto> data, OutputStream out) throws IOException {
        try (Workbook wb = new XSSFWorkbook()) {
            CellStyle headerStyle = createHeaderStyle(wb);
            CellStyle currencyStyle = createCurrencyStyle(wb);
            Sheet sheet = wb.createSheet("Payroll");
            String[] cols = {"Run ID", "Run #", "Type", "Status", "Employees", "Gross", "Deductions", "Net"};
            Row header = sheet.createRow(0);
            for (int i = 0; i < cols.length; i++) {
                Cell cell = header.createCell(i);
                cell.setCellValue(cols[i]);
                cell.setCellStyle(headerStyle);
            }
            int rowIdx = 1;
            for (PayrollRunDto p : data) {
                Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(p.getRunId() != null ? p.getRunId().toString() : "");
                row.createCell(1).setCellValue(p.getRunNumber() != null ? p.getRunNumber() : 1);
                row.createCell(2).setCellValue(p.getRunType() != null ? p.getRunType() : "");
                row.createCell(3).setCellValue(p.getStatus() != null ? p.getStatus() : "");
                row.createCell(4).setCellValue(p.getProcessedEmployees() != null ? p.getProcessedEmployees() : 0);
                Cell gross = row.createCell(5);
                gross.setCellValue(p.getTotalGross() != null ? p.getTotalGross().doubleValue() : 0.0);
                gross.setCellStyle(currencyStyle);
                Cell deductions = row.createCell(6);
                deductions.setCellValue(p.getTotalDeductions() != null ? p.getTotalDeductions().doubleValue() : 0.0);
                deductions.setCellStyle(currencyStyle);
                Cell net = row.createCell(7);
                net.setCellValue(p.getTotalNet() != null ? p.getTotalNet().doubleValue() : 0.0);
                net.setCellStyle(currencyStyle);
            }
            autoSizeColumns(sheet, cols.length);
            wb.write(out);
        }
    }

    public void writeExpenseWorkbook(List<ExpenseResponseDto> data, OutputStream out) throws IOException {
        try (Workbook wb = new XSSFWorkbook()) {
            CellStyle headerStyle = createHeaderStyle(wb);
            CellStyle dateStyle = createDateStyle(wb);
            CellStyle currencyStyle = createCurrencyStyle(wb);
            Sheet sheet = wb.createSheet("Expenses");
            String[] cols = {"ID", "Employee", "Category", "Amount", "Date", "Status", "Description"};
            Row header = sheet.createRow(0);
            for (int i = 0; i < cols.length; i++) {
                Cell cell = header.createCell(i);
                cell.setCellValue(cols[i]);
                cell.setCellStyle(headerStyle);
            }
            int rowIdx = 1;
            for (ExpenseResponseDto e : data) {
                Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(e.getId() != null ? e.getId().toString() : "");
                row.createCell(1).setCellValue(e.getEmployeeName() != null ? e.getEmployeeName() : "");
                row.createCell(2).setCellValue(e.getCategory() != null ? e.getCategory().name() : "");
                Cell amt = row.createCell(3);
                amt.setCellValue(e.getAmount() != null ? e.getAmount().doubleValue() : 0.0);
                amt.setCellStyle(currencyStyle);
                Cell date = row.createCell(4);
                if (e.getExpenseDate() != null) {
                    date.setCellValue(e.getExpenseDate().toString());
                    date.setCellStyle(dateStyle);
                }
                row.createCell(5).setCellValue(e.getStatus() != null ? e.getStatus().name() : "");
                row.createCell(6).setCellValue(e.getDescription() != null ? e.getDescription() : "");
            }
            autoSizeColumns(sheet, cols.length);
            wb.write(out);
        }
    }

    private void autoSizeColumns(Sheet sheet, int colCount) {
        for (int i = 0; i < colCount; i++) {
            sheet.autoSizeColumn(i);
        }
    }
}
