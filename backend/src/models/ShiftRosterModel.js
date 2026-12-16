const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "shift_rosters",
  fields: [
    "employee_id",
    "roster_date",
    "shift_key",
    "shift_type",
    "shift1",
    "note"
  ]
});
