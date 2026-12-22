const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "users",
  fields: [
    "name",
    "email",
    "password_hash",
    "role",
    "department",
    "employee_id",
    "is_active",
    "token_version",
    "last_login_at"
  ],
  booleanFields: ["is_active"]
});
