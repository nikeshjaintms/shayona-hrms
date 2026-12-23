const express = require("express");
const { ACTIONS, SUBJECTS } = require("../ability/abilityConstants");
const userController = require("../controllers/userController");
const {
  attachAbility,
  authorize
} = require("../middlewares/abilityMiddleware");
const { requireAuth } = require("../middlewares/authMiddleware");
const { AppError } = require("../utils/AppError");
const { asyncHandler } = require("../utils/asyncHandler");
const {
  validatePositiveIntParam
} = require("../middlewares/validateMiddleware");
const {
  validateAssignRolesBody,
  validateResetPasswordBody,
  validateUserCreate,
  validateUserUpdate
} = require("../utils/validators/userValidator");

const router = express.Router();

const canReadUser = authorize(ACTIONS.READ, SUBJECTS.USER);
const canCreateUser = authorize(ACTIONS.CREATE, SUBJECTS.USER);
const canUpdateUser = authorize(ACTIONS.UPDATE, SUBJECTS.USER);
const canDeleteUser = authorize(ACTIONS.DELETE, SUBJECTS.USER);
const canAssignUser = authorize(ACTIONS.ASSIGN, SUBJECTS.USER);

const canReadUserRoles = asyncHandler(async (req, res, next) => {
  if (
    req.ability?.can(ACTIONS.READ, SUBJECTS.USER) ||
    req.ability?.can(ACTIONS.CREATE, SUBJECTS.USER) ||
    req.ability?.can(ACTIONS.UPDATE, SUBJECTS.USER) ||
    req.ability?.can(ACTIONS.ASSIGN, SUBJECTS.USER)
  ) {
    return next();
  }
  throw new AppError("You do not have permission to perform this action", 403);
});

router.use(requireAuth);

// Role choices for the Users form & filter (available to any user with User access)
router.get(
  "/roles",
  attachAbility,
  canReadUserRoles,
  userController.listAssignableRoles
);

router.get("/", canReadUser, userController.list);
router.get(
  "/:id",
  canReadUser,
  validatePositiveIntParam("id"),
  userController.getById
);
router.post("/", canCreateUser, validateUserCreate, userController.create);
router.put(
  "/:id",
  canUpdateUser,
  validatePositiveIntParam("id"),
  validateUserUpdate,
  userController.update
);
router.put(
  "/:id/password",
  canUpdateUser,
  validatePositiveIntParam("id"),
  validateResetPasswordBody,
  userController.resetPassword
);
router.put(
  "/:id/roles",
  canAssignUser,
  validatePositiveIntParam("id"),
  validateAssignRolesBody,
  userController.assignRoles
);
router.delete(
  "/:id",
  canDeleteUser,
  validatePositiveIntParam("id"),
  userController.remove
);

module.exports = router;
