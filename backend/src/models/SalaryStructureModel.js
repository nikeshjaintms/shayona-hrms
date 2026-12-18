const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "salary_structures",
  fields: [
    "employee_id",
    "salary_month",
    "effective_date",
    "salary_type",
    "basic_salary",
    "per_day_salary",
    "per_hour_charge",
    "working_days_per_month",
    "working_hours_per_day",
    "hra",
    "allowances",
    "deductions",
    "medical_option",
    "medical_amount",
    "pf_amount",
    "status"
  ]
});
