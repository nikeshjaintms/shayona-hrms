const salaryService = require("../services/salaryService");
const salarySlipService = require("../services/salarySlipService");
const salaryReportService = require("../services/salaryReportService");
const bonusIncrementService = require("../services/bonusIncrementService");
const {
  generateSalarySlipPdf,
  generateMonthlySalarySlipsPdf
} = require("../utils/salarySlipPdf");
const {
  generateFullSalaryExcelReport,
  generateMonthlySalaryExcelReport
} = require("../utils/salaryFullReportExcel");
const { AppError } = require("../utils/AppError");
const { asyncHandler } = require("../utils/asyncHandler");
const { parsePagination } = require("../utils/pagination");
const { sendSuccess } = require("../utils/response");

const list = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await salaryService.listSalaries({
    search: req.query.search || "",
    department: req.query.department || "",
    status: req.query.status || "",
    salaryMonth: req.query.salaryMonth || "",
    year: req.query.year || "",
    month: req.query.month || "",
    limit,
    offset,
    page
  });
  return sendSuccess(res, result);
});

const getById = asyncHandler(async (req, res) => {
  const salary = await salaryService.getSalaryByIdOrFail(req.params.id);
  return sendSuccess(res, { salary });
});

const create = asyncHandler(async (req, res) => {
  const salary = await salaryService.createSalary(req.validatedSalary);
  return sendSuccess(
    res,
    { message: "Salary structure created successfully", salary },
    201
  );
});

const update = asyncHandler(async (req, res) => {
  const salary = await salaryService.updateSalary(
    req.params.id,
    req.validatedSalary
  );
  return sendSuccess(res, {
    message: "Salary structure updated successfully",
    salary
  });
});

const remove = asyncHandler(async (req, res) => {
  const salary = await salaryService.deleteSalary(req.params.id);
  return sendSuccess(res, {
    message: "Salary structure deleted successfully",
    salary
  });
});

const calculate = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await salaryService.calculateSalarySummary({
    mode: req.query.mode || "monthly",
    date: req.query.date || "",
    month: req.query.month || "",
    department: req.query.department || "",
    search: req.query.search || "",
    limit,
    offset,
    page
  });
  return sendSuccess(res, result);
});

const listTransfers = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await salaryService.listSalaryTransfers({
    month: req.query.month || "",
    fromMonth: req.query.fromMonth || "",
    toMonth: req.query.toMonth || "",
    department: req.query.department || "",
    search: req.query.search || "",
    limit,
    offset,
    page
  });
  return sendSuccess(res, result);
});

const transferMonth = asyncHandler(async (req, res) => {
  const result = await salaryService.transferMonthlySalaries({
    month: req.body?.month || "",
    fromMonth: req.body?.fromMonth || "",
    toMonth: req.body?.toMonth || "",
    department: req.body?.department || "",
    transferredBy: req.user?.id || null
  });
  return sendSuccess(res, result, result.transferredCount > 0 ? 201 : 200);
});

const removeTransfer = asyncHandler(async (req, res) => {
  await salaryService.deleteSalaryTransfer(req.params.id);
  return sendSuccess(res, { message: "Salary transfer removed successfully" });
});

const listBonuses = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await bonusIncrementService.listBonuses({
    year: req.query.year || "",
    department: req.query.department || "",
    search: req.query.search || "",
    limit,
    offset,
    page
  });
  return sendSuccess(res, result);
});

const getBonusHistory = asyncHandler(async (req, res) => {
  const result = await bonusIncrementService.getBonusHistory({
    employeeId: req.query.employeeId,
    year: req.query.year
  });
  return sendSuccess(res, result);
});

const createBonus = asyncHandler(async (req, res) => {
  const bonus = await bonusIncrementService.createBonus(
    req.body,
    req.user?.id || null
  );
  return sendSuccess(res, { message: "Bonus saved successfully", bonus }, 201);
});

const removeBonus = asyncHandler(async (req, res) => {
  await bonusIncrementService.deleteBonus(req.params.id);
  return sendSuccess(res, { message: "Bonus deleted successfully" });
});

const listIncrements = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await bonusIncrementService.listIncrements({
    effectiveMonth: req.query.effectiveMonth || "",
    department: req.query.department || "",
    search: req.query.search || "",
    limit,
    offset,
    page
  });
  return sendSuccess(res, result);
});

const getIncrementHistory = asyncHandler(async (req, res) => {
  const result = await bonusIncrementService.getIncrementHistory({
    employeeId: req.query.employeeId
  });
  return sendSuccess(res, result);
});

const createIncrement = asyncHandler(async (req, res) => {
  const increment = await bonusIncrementService.createIncrement(
    req.body,
    req.user?.id || null
  );
  return sendSuccess(
    res,
    { message: "Increment saved successfully", increment },
    201
  );
});

const removeIncrement = asyncHandler(async (req, res) => {
  await bonusIncrementService.deleteIncrement(req.params.id);
  return sendSuccess(res, { message: "Increment deleted successfully" });
});

const getSalarySlip = asyncHandler(async (req, res) => {
  const slip = await salarySlipService.getSalarySlipData({
    employeeId: req.query.employeeId,
    month: req.query.month
  });
  return sendSuccess(res, { slip });
});

const downloadSalarySlipPdf = asyncHandler(async (req, res) => {
  const slip = await salarySlipService.getSalarySlipData({
    employeeId: req.query.employeeId,
    month: req.query.month
  });
  const pdfBuffer = await generateSalarySlipPdf(slip);
  const safeCode = String(
    slip.employee.employeeCode || slip.employee.id
  ).replace(/[^A-Za-z0-9_-]/g, "");
  const fileName = `Salary-Slip-${safeCode}-${slip.salaryMonth}.pdf`;
  return res
    .status(200)
    .type("application/pdf")
    .attachment(fileName)
    .send(pdfBuffer);
});

const downloadMonthlySalarySlipsPdf = asyncHandler(async (req, res) => {
  const { slips, rangeLabel } =
    await salarySlipService.getMonthlySalarySlipsData({
      month: req.query.month || "",
      fromMonth: req.query.fromMonth || "",
      toMonth: req.query.toMonth || "",
      department: req.query.department || "",
      search: req.query.search || "",
      source: req.query.source || "auto"
    });
  const pdfBuffer = await generateMonthlySalarySlipsPdf(slips);
  return res
    .status(200)
    .type("application/pdf")
    .attachment(`Salary-Slips-${rangeLabel}.pdf`)
    .send(pdfBuffer);
});

const sendSalaryExcelReport = async (
  req,
  res,
  { generate, filenamePrefix, requireMonthlyRows = false }
) => {
  const reportData = await salaryReportService.getFullSalaryExcelReportData({
    month: req.query.month || "",
    fromMonth: req.query.fromMonth || "",
    toMonth: req.query.toMonth || "",
    year: req.query.year || "",
    department: req.query.department || "",
    search: req.query.search || ""
  });
  if (requireMonthlyRows && reportData.monthlyRows.length === 0) {
    throw new AppError(
      `No monthly salary records found for ${reportData.rangeLabel}`,
      404
    );
  }
  const workbookBuffer = await generate(reportData);
  return res
    .status(200)
    .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    .attachment(`${filenamePrefix}-${reportData.rangeLabel}.xlsx`)
    .send(workbookBuffer);
};

const downloadFullSalaryExcelReport = asyncHandler(async (req, res) =>
  sendSalaryExcelReport(req, res, {
    generate: generateFullSalaryExcelReport,
    filenamePrefix: "All-Employees-Full-Report"
  })
);

const downloadMonthlySalaryExcelReport = asyncHandler(async (req, res) =>
  sendSalaryExcelReport(req, res, {
    generate: generateMonthlySalaryExcelReport,
    filenamePrefix: "Monthly-Salary-Report",
    requireMonthlyRows: true
  })
);

module.exports = {
  list,
  calculate,
  listTransfers,
  transferMonth,
  removeTransfer,
  listBonuses,
  getBonusHistory,
  createBonus,
  removeBonus,
  listIncrements,
  getIncrementHistory,
  createIncrement,
  removeIncrement,
  getSalarySlip,
  downloadSalarySlipPdf,
  downloadMonthlySalarySlipsPdf,
  downloadFullSalaryExcelReport,
  downloadMonthlySalaryExcelReport,
  getById,
  create,
  update,
  remove
};
