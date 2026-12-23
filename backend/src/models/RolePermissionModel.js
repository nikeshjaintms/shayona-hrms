const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "role_permissions",
  fields: ["role_id", "permission_id"]
});
