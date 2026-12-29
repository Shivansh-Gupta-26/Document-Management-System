const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const skipInTest = () => env.isTest;

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again later.',
    code: 'RATE_LIMITED',
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please wait a few minutes and try again.',
    code: 'AUTH_RATE_LIMITED',
  },
});

const aiLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    message: 'AI request limit reached. Please wait a moment before trying again.',
    code: 'AI_RATE_LIMITED',
  },
});

module.exports = { globalLimiter, authLimiter, aiLimiter };
