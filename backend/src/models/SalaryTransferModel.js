const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "salary_transfers",
  fields: [
    "employee_id",
    "salary_month",
    "department_name",
    "per_hour_charge",
    "present_days",
    "worked_hours",
    "overtime_hours",
    "regular_pay",
    "overtime_pay",
    "allowances_amount",
    "pf_amount",
    "deductions_amount",
    "net_salary",
    "status",
    "transferred_by",
    "transferred_at"
  ]
});
