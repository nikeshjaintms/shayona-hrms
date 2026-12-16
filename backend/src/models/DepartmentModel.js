const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "departments",
  fields: [
    "department_code",
    "department_name",
    "status",
    "contact_person",
    "mobile",
    "email",
    "gst_no",
    "address"
  ]
});
