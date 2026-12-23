const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");

const { env } = require("./config/env");
const { pingDatabase } = require("./config/db");
const { requestLogger } = require("./config/logger");
const { BRAND_THEME } = require("./config/theme");
const { errorHandler } = require("./middlewares/errorHandler");
const { apiLimiter } = require("./middlewares/rateLimitMiddleware");
const { AppError } = require("./utils/AppError");
const { UPLOADS_ROOT, ensureUploadDirs } = require("./utils/fileStorage");
const { ensureLockerDir } = require("./utils/lockerStorage");
const { sendSuccess } = require("./utils/response");
const authRoutes = require("./routes/authRoutes");
const employeeRoutes = require("./routes/employeeRoutes");
const rosterRoutes = require("./routes/rosterRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const contractorRoutes = require("./routes/contractorRoutes");
const departmentRoutes = require("./routes/departmentRoutes");
const designationRoutes = require("./routes/designationRoutes");
const salaryRoutes = require("./routes/salaryRoutes");
const lockerRoutes = require("./routes/lockerRoutes");
const rbacRoutes = require("./routes/rbacRoutes");
const userRoutes = require("./routes/userRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const app = express();
if (env.isProd) {
  app.set("trust proxy", 1);
}
ensureUploadDirs();
ensureLockerDir();
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
  })
);
app.use(requestLogger);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new AppError("Origin not allowed by CORS", 403));
    },
    credentials: true
  })
);
app.use(express.json({ limit: "5mb" }));
app.use(cookieParser());
app.use(
  "/uploads",
  express.static(UPLOADS_ROOT, { index: false, dotfiles: "deny" })
);
app.use("/api", apiLimiter);

app.get("/", (_req, res) => {
  return sendSuccess(res, {
    message: "Shayona Glass Decor HRMS Node.js API is running"
  });
});

app.get("/api/health", async (_req, res) => {
  const connected = await pingDatabase();
  const payload = {
    service: "Shayona Glass Decor HRMS API",
    status: connected ? "connected" : "disconnected",
    database: connected ? "mysql" : "disconnected",
    timestamp: new Date().toISOString(),
    version: BRAND_THEME.version
  };

  if (!connected) {
    return res.status(503).json({
      success: false,
      ...payload
    });
  }

  return sendSuccess(res, payload);
});

app.get("/api/theme", (_req, res) => {
  return sendSuccess(res, { theme: BRAND_THEME });
});

app.use("/api/auth", authRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/rosters", rosterRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/contractors", contractorRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/designations", designationRoutes);
app.use("/api/salary", salaryRoutes);
app.use("/api/locker", lockerRoutes);
app.use("/api/rbac", rbacRoutes);
app.use("/api/users", userRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use(errorHandler);

module.exports = { app };
