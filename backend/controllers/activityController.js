const ActivityLog = require('../models/ActivityLog');

const listActivities = async (req, res, next) => {
  try {
    const { action, targetType, page = 1, limit = 30 } = req.query;
    const filter = { user: req.user._id };

    if (typeof action === 'string' && action.trim() && action !== 'all') {
      filter.action = action.trim();
    }
    if (typeof targetType === 'string' && targetType.trim() && targetType !== 'all') {
      filter.targetType = targetType.trim();
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));
    const skip = (pageNum - 1) * limitNum;

    const [activities, total] = await Promise.all([
      ActivityLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      ActivityLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      activities,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { listActivities };
