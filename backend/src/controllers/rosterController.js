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
    limit,
    offset
  });
  return sendSuccess(res, { rosters });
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
  upsert,
  remove
};
