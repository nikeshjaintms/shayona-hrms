const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "salary_increments",
  fields: [
    "employee_id",
    "effective_month",
    "increment_date",
    "previous_rate",
    "increment_amount",
    "new_rate",
    "remarks",
    "created_by"
  ]
});
