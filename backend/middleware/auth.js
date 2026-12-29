const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const AppError = require('../utils/AppError');

const protect = async (req, res, next) => {
  try {
    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }

    if (!token) {
      return next(new AppError('Authentication required. Please sign in.', 401, 'AUTH_REQUIRED'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch (err) {
      const msg =
        err.name === 'TokenExpiredError'
          ? 'Session expired. Please sign in again.'
          : 'Invalid authentication token.';
      return next(new AppError(msg, 401, 'INVALID_TOKEN'));
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return next(new AppError('User account no longer exists.', 401, 'USER_NOT_FOUND'));
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(
      new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN')
    );
  }
  next();
};

const signToken = (userId) => {
  return jwt.sign({ id: userId }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
};

module.exports = { protect, requireRole, signToken };
