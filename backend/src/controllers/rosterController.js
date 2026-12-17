const rosterService = require("../services/rosterService");
const { asyncHandler } = require("../utils/asyncHandler");
const { parsePagination } = require("../utils/pagination");
const { sendSuccess } = require("../utils/response");

const list = asyncHandler(async (req, res) => {
  const { limit, offset } = parsePagination(req.query);
  const rosters = await rosterService.listRosters({
    year: req.query.year,
    month: req.query.month,
    startDate: req.query.startDate,
    endDate: req.query.endDate,
    department: req.query.department || "",
    employeeId: req.query.employeeId || "",
    limit,
    offset
  });
  return sendSuccess(res, { rosters });
});

const calendar = asyncHandler(async (req, res) => {
  const rosters = await rosterService.listRosterCalendar({
    year: req.query.year,
    month: req.query.month,
    department: req.query.department || "",
    employeeId: req.query.employeeId || ""
  });
  return sendSuccess(res, { rosters });
});

const matrix = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await rosterService.listRosterMatrix({
    year: req.query.year,
    month: req.query.month,
    search: req.query.search || "",
    department: req.query.department || "",
    employeeId: req.query.employeeId || "",
    limit,
    offset,
    page
  });
  return sendSuccess(res, result);
});

const upsert = asyncHandler(async (req, res) => {
  const rosters = await rosterService.upsertShiftDates(req.validatedRoster);
  return sendSuccess(
    res,
    {
      message: `Saved shift assignment for ${rosters.length} day(s)`,
      rosters
    },
    201
  );
});

const remove = asyncHandler(async (req, res) => {
  const deleted = await rosterService.deleteRosterEntry({
    id: req.params.id,
    employeeId: req.query.employeeId,
    date: req.query.date
  });
  return sendSuccess(res, {
    message: "Shift override removed; reverted to default schedule",
    roster: deleted
  });
});

module.exports = {
  list,
  calendar,
  matrix,
  upsert,
  remove
};
