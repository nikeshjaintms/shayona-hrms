const abilityService = require("../services/abilityService");
const { AppError } = require("../utils/AppError");
const { asyncHandler } = require("../utils/asyncHandler");

const attachAbility = asyncHandler(async (req, _res, next) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const { ability, roles, permissions } =
    await abilityService.getUserAbilityPayload(req.user);
  req.ability = ability;
  req.assignedRoles = roles;
  req.permissions = permissions;
  next();
});

function authorize(action, subject, field) {
  return asyncHandler(async (req, _res, next) => {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    if (!req.ability) {
      const { ability, roles, permissions } =
        await abilityService.getUserAbilityPayload(req.user);
      req.ability = ability;
      req.assignedRoles = roles;
      req.permissions = permissions;
    }

    const resolvedSubject =
      typeof subject === "function" ? subject(req) : subject;
    const isAllowed =
      field !== undefined
        ? req.ability.can(action, resolvedSubject, field)
        : req.ability.can(action, resolvedSubject);

    if (!isAllowed) {
      throw new AppError(
        "You do not have permission to perform this action",
        403
      );
    }

    next();
  });
}

module.exports = {
  attachAbility,
  authorize
};
