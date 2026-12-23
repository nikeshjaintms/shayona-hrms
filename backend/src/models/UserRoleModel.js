const BaseModel = require("./BaseModel");

module.exports = new BaseModel({
  tableName: "user_roles",
  fields: ["user_id", "role_id"]
});
