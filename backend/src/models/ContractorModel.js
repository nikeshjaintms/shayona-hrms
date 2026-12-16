const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "contractors",
  fields: [
    "contractor_code",
    "contractor_name",
    "contact_person",
    "mobile",
    "email",
    "gst_no",
    "address",
    "status"
  ]
});
