const ACTIONS = Object.freeze({
  MANAGE: "manage",
  CREATE: "create",
  READ: "read",
  UPDATE: "update",
  DELETE: "delete",
  IMPORT: "import",
  EXPORT: "export",
  ASSIGN: "assign",
  VERIFY: "verify"
});

const SUBJECTS = Object.freeze({
  ALL: "all",
  EMPLOYEE: "Employee",
  DEPARTMENT: "Department",
  DESIGNATION: "Designation",
  CONTRACTOR: "Contractor",
  ROSTER: "Roster",
  ATTENDANCE: "Attendance",
  SALARY: "Salary",
  LOCKER: "Locker",
  ROLE: "Role",
  PERMISSION: "Permission",
  USER: "User",
  PROFILE: "Profile"
});

const ACTION_LIST = Object.freeze(Object.values(ACTIONS));
const SUBJECT_LIST = Object.freeze(Object.values(SUBJECTS));

module.exports = {
  ACTIONS,
  SUBJECTS,
  ACTION_LIST,
  SUBJECT_LIST
};
