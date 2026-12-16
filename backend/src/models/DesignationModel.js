const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "designations",
  fields: ["designation_code", "designation_name", "status"]
});
