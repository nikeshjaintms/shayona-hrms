const dashboardService = require("../services/dashboardService");
const { asyncHandler } = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/response");

const getSummary = asyncHandler(async (req, res) => {
  const summary = await dashboardService.getDashboardSummary({
    user: req.user,
    ability: req.ability,
    days: req.query.days
  });
  return sendSuccess(res, { summary });
});

module.exports = {
  getSummary
};
