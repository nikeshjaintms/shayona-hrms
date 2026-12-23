const { MemoryStore, rateLimit } = require("express-rate-limit");
const { env } = require("../config/env");

const apiStore = new MemoryStore();
const loginStore = new MemoryStore();
const lockerUnlockStore = new MemoryStore();

const lockerUnlockLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  store: lockerUnlockStore,
  message: {
    success: false,
    message: "Too many unlock attempts. Please try again later."
  }
});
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
  lockerUnlockStore.resetAll();
}

function shutdownRateLimiters() {
  apiStore.shutdown();
  loginStore.shutdown();
  lockerUnlockStore.shutdown();
}

module.exports = {
  apiLimiter,
  loginLimiter,
  lockerUnlockLimiter,
  resetRateLimiters,
  shutdownRateLimiters
};
