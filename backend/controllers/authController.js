const crypto = require('crypto');
const User = require('../models/User');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { signToken } = require('../middleware/auth');
const { logActivity } = require('../services/activityService');
const { sendPasswordResetEmail, isSmtpConfigured } = require('../services/emailService');

const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return next(new AppError('Name must be at least 2 characters.', 400, 'VALIDATION_ERROR'));
    }
    if (!email || typeof email !== 'string' || email.trim().length > 254 || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      return next(new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR'));
    }
    if (!password || typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return next(new AppError('Password must be between 8 and 128 characters.', 400, 'VALIDATION_ERROR'));
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return next(new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS'));
    }

    const passwordHash = await User.hashPassword(password);
    const userCount = await User.countDocuments();

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: userCount === 0 ? 'admin' : 'user',
      lastLoginAt: new Date(),
    });

    const token = signToken(user._id);
    await logActivity({
      req,
      userId: user._id,
      action: 'USER_REGISTERED',
      targetType: 'user',
      targetId: user._id,
      targetName: user.email,
      details: 'Account created',
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return next(new AppError('Email and password are required.', 400, 'VALIDATION_ERROR'));
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select(
      '+passwordHash'
    );
    if (!user) {
      return next(new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS'));
    }

    const match = await user.comparePassword(String(password));
    if (!match) {
      return next(new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS'));
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user._id);
    await logActivity({
      req,
      userId: user._id,
      action: 'USER_LOGIN',
      targetType: 'user',
      targetId: user._id,
      targetName: user.email,
      details: 'Signed in',
    });

    res.json({
      success: true,
      message: 'Signed in successfully.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    if (req.user) {
      await logActivity({
        req,
        action: 'USER_LOGOUT',
        targetType: 'user',
        targetId: req.user._id,
        targetName: req.user.email,
        details: 'Signed out',
      });
    }
    res.json({ success: true, message: 'Signed out successfully.' });
  } catch (err) {
    next(err);
  }
};

const getMe = async (req, res) => {
  res.json({
    success: true,
    user: req.user.toSafeJSON(),
  });
};

const updateProfile = async (req, res, next) => {
  try {
    const { name, bio, avatar, preferences } = req.body || {};
    const user = req.user;

    if (typeof name === 'string') {
      const trimmed = name.trim();
      if (trimmed.length < 2 || trimmed.length > 80) {
        return next(new AppError('Name must be between 2 and 80 characters.', 400, 'VALIDATION_ERROR'));
      }
      user.name = trimmed;
    }

    if (typeof bio === 'string') {
      user.bio = bio.trim().slice(0, 300);
    }

    if (typeof avatar === 'string') {
      const trimmedAvatar = avatar.trim().slice(0, 500);
      if (trimmedAvatar && !/^https?:\/\/\S+$/i.test(trimmedAvatar)) {
        return next(
          new AppError('Avatar URL must start with http:// or https://.', 400, 'VALIDATION_ERROR')
        );
      }
      user.avatar = trimmedAvatar;
    }

    if (preferences && typeof preferences === 'object') {
      if (['light', 'dark', 'system'].includes(preferences.theme)) {
        user.preferences.theme = preferences.theme;
      }
      if (['grid', 'list'].includes(preferences.defaultView)) {
        user.preferences.defaultView = preferences.defaultView;
      }
      if (['short', 'medium', 'detailed'].includes(preferences.aiSummaryLength)) {
        user.preferences.aiSummaryLength = preferences.aiSummaryLength;
      }
    }

    await user.save();
    await logActivity({
      req,
      action: 'PROFILE_UPDATED',
      targetType: 'user',
      targetId: user._id,
      targetName: user.email,
      details: 'Updated profile or preferences',
    });

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return next(
        new AppError('Current password and new password are required.', 400, 'VALIDATION_ERROR')
      );
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
      return next(
        new AppError('New password must be between 8 and 128 characters.', 400, 'VALIDATION_ERROR')
      );
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const isMatch = await user.comparePassword(String(currentPassword));
    if (!isMatch) {
      return next(new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD'));
    }

    user.passwordHash = await User.hashPassword(String(newPassword));
    await user.save();

    await logActivity({
      req,
      action: 'PASSWORD_CHANGED',
      targetType: 'user',
      targetId: user._id,
      targetName: user.email,
      details: 'Password updated',
    });

    res.json({ success: true, message: 'Password changed successfully.' });
  } catch (err) {
    next(err);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body || {};
    if (!email || typeof email !== 'string') {
      return next(new AppError('Please provide your email address.', 400, 'VALIDATION_ERROR'));
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    // Always return success message to prevent email enumeration
    const genericMsg =
      'If an account exists with that email, a password reset link has been generated.';

    if (!user) {
      return res.json({ success: true, message: genericMsg });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    const resetUrl = `${env.clientUrl}/login?resetToken=${rawToken}`;
    const emailResult = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
    });

    res.json({
      success: true,
      message: genericMsg,
      ...(!env.isProd && !isSmtpConfigured()
        ? {
            devResetNote:
              'SMTP is not configured in this environment. Use the token below to complete reset.',
            devResetToken: rawToken,
          }
        : {}),
      deliveryMode: emailResult.mode,
    });
  } catch (err) {
    next(err);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body || {};
    if (!token || typeof token !== 'string' || !newPassword || typeof newPassword !== 'string') {
      return next(
        new AppError('Reset token and new password are required.', 400, 'VALIDATION_ERROR')
      );
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return next(
        new AppError('New password must be between 8 and 128 characters.', 400, 'VALIDATION_ERROR')
      );
    }

    const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');
    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

    if (!user) {
      return next(
        new AppError('Password reset token is invalid or expired.', 400, 'INVALID_RESET_TOKEN')
      );
    }

    user.passwordHash = await User.hashPassword(String(newPassword));
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    await user.save();

    await logActivity({
      req,
      userId: user._id,
      action: 'PASSWORD_CHANGED',
      targetType: 'user',
      targetId: user._id,
      targetName: user.email,
      details: 'Password reset via token',
    });

    res.json({
      success: true,
      message: 'Password reset successfully. You can now sign in.',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  login,
  logout,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
};
