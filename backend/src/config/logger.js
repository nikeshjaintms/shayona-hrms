const crypto = require("crypto");
const pino = require("pino");
const pinoHttp = require("pino-http");
const { env } = require("./env");

const logger = pino({
  level: env.isTest ? "silent" : env.logLevel,
  redact: {
    paths: [
      "req.body.currentPassword",
      "req.body.newPassword",
      "*.currentPassword",
      "*.newPassword",
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
      "req.body.password",
      "req.body.token",
      "*.password",
      "*.passwordHash",
      "*.token",
      "*.cookie"
    ],
    censor: "[REDACTED]"
  }
});

const requestLogger = pinoHttp({
  logger,
  genReqId(req, res) {
    const existing = req.headers["x-request-id"];
    const requestId =
      typeof existing === "string" && existing.trim()
        ? existing.trim().slice(0, 128)
        : crypto.randomUUID();
    res.setHeader("X-Request-Id", requestId);
    return requestId;
  },
  serializers: {
    req(req) {
      return {
        id: req.id,
        method: req.method,
        url: req.url,
        remoteAddress: req.remoteAddress
      };
    },
    res(res) {
      return {
        statusCode: res.statusCode
      };
    }
  }
});

module.exports = { logger, requestLogger };
