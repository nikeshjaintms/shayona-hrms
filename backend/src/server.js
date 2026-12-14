const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { BRAND_THEME } = require("./config/theme");

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || ["http://localhost:5173", "http://127.0.0.1:5173"],
    credentials: true
  })
);
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Shayona Glass Decor HRMS Node.js API is running"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    service: "Shayona Glass Decor HRMS API",
    status: "connected",
    timestamp: new Date().toISOString(),
    version: BRAND_THEME.version
  });
});

app.get("/api/theme", (req, res) => {
  res.json({
    success: true,
    theme: BRAND_THEME
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Shayona HRMS backend running on port ${PORT}`);
});
