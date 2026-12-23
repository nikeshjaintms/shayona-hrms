const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "permissions",
  fields: [
    "action",
    "subject",
    "description",
    "conditions",
    "fields",
    "inverted"
  ],
  booleanFields: ["inverted"],
  defaultEmptyFields: ["description"]
});
