const ActivityLog = require('../models/ActivityLog');

const logActivity = async ({
  req,
  userId,
  action,
  targetType = 'document',
  targetId = null,
  targetName = '',
  details = '',
}) => {
  try {
    const uid = userId || req?.user?._id;
    if (!uid) return;

    await ActivityLog.create({
      user: uid,
      action,
      targetType,
      targetId,
      targetName: String(targetName || '').slice(0, 200),
      details: String(details || '').slice(0, 500),
      ipAddress: req?.ip || req?.connection?.remoteAddress || '',
      userAgent: String(req?.headers?.['user-agent'] || '').slice(0, 240),
    });
  } catch (err) {
    // Non-blocking audit logging
    if (process.env.NODE_ENV !== 'test') {
      console.warn('Activity log error:', err.message);
    }
  }
};

module.exports = { logActivity };
