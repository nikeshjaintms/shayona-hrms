const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "roles",
  fields: ["name", "display_name", "description", "is_active"],
  booleanFields: ["is_active"],
  defaultEmptyFields: ["display_name", "description"]
});
