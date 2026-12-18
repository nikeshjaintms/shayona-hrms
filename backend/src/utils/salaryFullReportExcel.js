const ExcelJS = require("exceljs");

const CURRENCY_FMT = "#,##0.00";
const HOURS_FMT = "0.00";

function styleSheetHeader(worksheet) {
  const header = worksheet.getRow(1);
  header.height = 24;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF155E75" }
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  worksheet.views = [{ state: "frozen", ySplit: 1 }];
}

function applyColumnFormats(worksheet, columns) {
  columns.forEach((col, index) => {
    const sheetCol = worksheet.getColumn(index + 1);
    if (col.numFmt) {
      sheetCol.numFmt = col.numFmt;
    }
  });
}

function styleTotalRow(row) {
  row.height = 22;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FF0F172A" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE2E8F0" }
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF94A3B8" } },
      bottom: { style: "double", color: { argb: "FF475569" } }
    };
  });
}

function sumField(rows, key) {
  return rows.reduce((sum, item) => sum + Number(item[key] || 0), 0);
}

async function generateFullSalaryExcelReport(reportData) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Shayona HRMS";
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet("All Employees Full Report");
  const summaryCols = [
    { header: "Sr. No.", key: "srNo", width: 9, numFmt: "0" },
    { header: "Employee Code", key: "employeeCode", width: 15, numFmt: "@" },
    { header: "Employee Name", key: "employeeName", width: 26 },
    { header: "Status", key: "status", width: 11 },
    { header: "Department", key: "departmentName", width: 18 },
    { header: "Designation", key: "designationName", width: 20 },
    { header: "Category", key: "categoryName", width: 15 },
    { header: "Contractor", key: "contractorName", width: 22 },
    { header: "Mobile", key: "mobile", width: 15, numFmt: "@" },
    { header: "Email", key: "email", width: 26 },
    { header: "Joining Date", key: "joiningDate", width: 14, numFmt: "@" },
    { header: "PAN No.", key: "panNo", width: 14, numFmt: "@" },
    { header: "Aadhaar No.", key: "aadhaarNo", width: 16, numFmt: "@" },
    { header: "Swipe Card No.", key: "swipeCardNo", width: 15, numFmt: "@" },
    { header: "OT Allowed", key: "otAllowed", width: 12 },
    { header: "Structure Month", key: "salaryMonth", width: 15, numFmt: "@" },
    {
      header: "Per Hour (INR)",
      key: "perHourCharge",
      width: 15,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Per Day (INR)",
      key: "perDaySalary",
      width: 15,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Basic (INR)",
      key: "basicSalary",
      width: 15,
      numFmt: CURRENCY_FMT
    },
    { header: "HRA (INR)", key: "hra", width: 13, numFmt: CURRENCY_FMT },
    {
      header: "Allowances (INR)",
      key: "allowances",
      width: 16,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Medical (INR)",
      key: "medicalAmount",
      width: 14,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Structure PF (INR)",
      key: "structurePfAmount",
      width: 17,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Structure Ded. (INR)",
      key: "structureDeductions",
      width: 18,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Structure Net (INR)",
      key: "structureNetSalary",
      width: 18,
      numFmt: CURRENCY_FMT
    },
    { header: "Months Covered", key: "monthsCovered", width: 15, numFmt: "0" },
    { header: "Present Days", key: "presentDays", width: 13, numFmt: "0" },
    {
      header: "Worked Hours",
      key: "workedHours",
      width: 14,
      numFmt: HOURS_FMT
    },
    {
      header: "Regular Hours",
      key: "regularHours",
      width: 14,
      numFmt: HOURS_FMT
    },
    {
      header: "Overtime Hours",
      key: "overtimeHours",
      width: 15,
      numFmt: HOURS_FMT
    },
    {
      header: "Regular Pay (INR)",
      key: "regularPay",
      width: 17,
      numFmt: CURRENCY_FMT
    },
    {
      header: "OT Pay (INR)",
      key: "overtimePay",
      width: 15,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Payroll Additions (INR)",
      key: "allowancesAmount",
      width: 20,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Payroll PF (INR)",
      key: "pfAmount",
      width: 16,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Payroll Ded. (INR)",
      key: "deductionsAmount",
      width: 17,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Net Salary (INR)",
      key: "netSalary",
      width: 17,
      numFmt: CURRENCY_FMT
    },
    { header: "Payroll Status", key: "transferStatus", width: 22 },
    {
      header: "Latest Bonus Year",
      key: "latestBonusYear",
      width: 17,
      numFmt: "0"
    },
    {
      header: "Latest Bonus Date",
      key: "latestBonusDate",
      width: 17,
      numFmt: "@"
    },
    {
      header: "Latest Bonus (INR)",
      key: "latestBonusAmount",
      width: 18,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Total Bonus (INR)",
      key: "totalBonusAmount",
      width: 17,
      numFmt: CURRENCY_FMT
    },
    { header: "Bonus History", key: "bonusHistory", width: 28 },
    {
      header: "Latest Inc. Month",
      key: "latestIncrementMonth",
      width: 17,
      numFmt: "@"
    },
    {
      header: "Prev. Rate (INR/hr)",
      key: "previousRate",
      width: 18,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Inc. Amount (INR/hr)",
      key: "incrementAmount",
      width: 19,
      numFmt: CURRENCY_FMT
    },
    {
      header: "New Rate (INR/hr)",
      key: "newRate",
      width: 17,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Increments Count",
      key: "incrementCount",
      width: 16,
      numFmt: "0"
    },
    { header: "Increment History", key: "incrementHistory", width: 32 }
  ];
  summarySheet.columns = summaryCols.map(({ header, key, width }) => ({
    header,
    key,
    width
  }));
  styleSheetHeader(summarySheet);
  applyColumnFormats(summarySheet, summaryCols);

  reportData.summaryRows.forEach((row, idx) => {
    summarySheet.addRow({ srNo: idx + 1, ...row });
  });

  if (reportData.summaryRows.length > 0) {
    const totalRow = summarySheet.addRow({
      employeeCode: "TOTAL",
      employeeName: `${reportData.summaryRows.length} Employee(s)`,
      presentDays: sumField(reportData.summaryRows, "presentDays"),
      workedHours: sumField(reportData.summaryRows, "workedHours"),
      regularHours: sumField(reportData.summaryRows, "regularHours"),
      overtimeHours: sumField(reportData.summaryRows, "overtimeHours"),
      regularPay: sumField(reportData.summaryRows, "regularPay"),
      overtimePay: sumField(reportData.summaryRows, "overtimePay"),
      allowancesAmount: sumField(reportData.summaryRows, "allowancesAmount"),
      pfAmount: sumField(reportData.summaryRows, "pfAmount"),
      deductionsAmount: sumField(reportData.summaryRows, "deductionsAmount"),
      netSalary: sumField(reportData.summaryRows, "netSalary"),
      latestBonusAmount: sumField(reportData.summaryRows, "latestBonusAmount"),
      totalBonusAmount: sumField(reportData.summaryRows, "totalBonusAmount")
    });
    styleTotalRow(totalRow);
  }

  return workbook.xlsx.writeBuffer();
}

async function generateMonthlySalaryExcelReport(reportData) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Shayona HRMS";
  workbook.created = new Date();

  const monthlySheet = workbook.addWorksheet("Monthly Wise Salary");
  const monthlyCols = [
    { header: "Sr. No.", key: "srNo", width: 9, numFmt: "0" },
    { header: "Salary Month", key: "salaryMonth", width: 14, numFmt: "@" },
    { header: "Employee Code", key: "employeeCode", width: 15, numFmt: "@" },
    { header: "Employee Name", key: "employeeName", width: 26 },
    { header: "Department", key: "departmentName", width: 18 },
    { header: "Designation", key: "designationName", width: 20 },
    { header: "Category", key: "categoryName", width: 15 },
    {
      header: "Per Hour (INR)",
      key: "perHourCharge",
      width: 15,
      numFmt: CURRENCY_FMT
    },
    { header: "Present Days", key: "presentDays", width: 13, numFmt: "0" },
    {
      header: "Worked Hours",
      key: "workedHours",
      width: 14,
      numFmt: HOURS_FMT
    },
    {
      header: "Regular Hours",
      key: "regularHours",
      width: 14,
      numFmt: HOURS_FMT
    },
    {
      header: "Overtime Hours",
      key: "overtimeHours",
      width: 15,
      numFmt: HOURS_FMT
    },
    {
      header: "Regular Pay (INR)",
      key: "regularPay",
      width: 17,
      numFmt: CURRENCY_FMT
    },
    {
      header: "OT Pay (INR)",
      key: "overtimePay",
      width: 15,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Additions (INR)",
      key: "allowancesAmount",
      width: 16,
      numFmt: CURRENCY_FMT
    },
    {
      header: "PF Amount (INR)",
      key: "pfAmount",
      width: 16,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Other Ded. (INR)",
      key: "deductionsAmount",
      width: 16,
      numFmt: CURRENCY_FMT
    },
    {
      header: "Net Salary (INR)",
      key: "netSalary",
      width: 17,
      numFmt: CURRENCY_FMT
    },
    { header: "Status", key: "source", width: 22 },
    { header: "Transferred At", key: "transferredAt", width: 15, numFmt: "@" }
  ];
  monthlySheet.columns = monthlyCols.map(({ header, key, width }) => ({
    header,
    key,
    width
  }));
  styleSheetHeader(monthlySheet);
  applyColumnFormats(monthlySheet, monthlyCols);

  reportData.monthlyRows.forEach((row, idx) => {
    monthlySheet.addRow({ srNo: idx + 1, ...row });
  });

  if (reportData.monthlyRows.length > 0) {
    const totalRow = monthlySheet.addRow({
      salaryMonth: "TOTAL",
      employeeName: `${reportData.monthlyRows.length} Record(s)`,
      presentDays: sumField(reportData.monthlyRows, "presentDays"),
      workedHours: sumField(reportData.monthlyRows, "workedHours"),
      regularHours: sumField(reportData.monthlyRows, "regularHours"),
      overtimeHours: sumField(reportData.monthlyRows, "overtimeHours"),
      regularPay: sumField(reportData.monthlyRows, "regularPay"),
      overtimePay: sumField(reportData.monthlyRows, "overtimePay"),
      allowancesAmount: sumField(reportData.monthlyRows, "allowancesAmount"),
      pfAmount: sumField(reportData.monthlyRows, "pfAmount"),
      deductionsAmount: sumField(reportData.monthlyRows, "deductionsAmount"),
      netSalary: sumField(reportData.monthlyRows, "netSalary")
    });
    styleTotalRow(totalRow);
  }

  return workbook.xlsx.writeBuffer();
}

module.exports = {
  generateFullSalaryExcelReport,
  generateMonthlySalaryExcelReport
};
