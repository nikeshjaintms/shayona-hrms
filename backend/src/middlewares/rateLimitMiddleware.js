const { MemoryStore, rateLimit } = require("express-rate-limit");
const { env } = require("../config/env");

const apiStore = new MemoryStore();
const loginStore = new MemoryStore();

const apiLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  limit: env.rateLimit.apiMax,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  store: apiStore,
  message: {
    success: false,
    message: "Too many requests. Please try again later."
  }
});

const loginLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  limit: env.rateLimit.loginMax,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  store: loginStore,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later."
  }
});

function resetRateLimiters() {
  apiStore.resetAll();
  loginStore.resetAll();
}

function shutdownRateLimiters() {
  apiStore.shutdown();
  loginStore.shutdown();
}

module.exports = {
  apiLimiter,
  loginLimiter,
  resetRateLimiters,
  shutdownRateLimiters
};
