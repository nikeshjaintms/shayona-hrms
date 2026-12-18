const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "salary_bonuses",
  fields: [
    "employee_id",
    "bonus_year",
    "bonus_date",
    "bonus_amount",
    "remarks",
    "created_by"
  ]
});
