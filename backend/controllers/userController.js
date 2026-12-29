const User = require('../models/User');
const Document = require('../models/Document');

const searchUsers = async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q || q.length < 2) {
      return res.json({ success: true, users: [] });
    }
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');

    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [{ name: regex }, { email: regex }],
    })
      .select('_id name email avatar')
      .limit(10)
      .lean();

    res.json({ success: true, users });
  } catch (err) {
    next(err);
  }
};

// Admin-only overview endpoint
const adminOverview = async (req, res, next) => {
  try {
    const [totalUsers, totalDocuments, storageAgg] = await Promise.all([
      User.countDocuments(),
      Document.countDocuments({ isDeleted: false }),
      Document.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: null, total: { $sum: '$size' } } },
      ]),
    ]);
    res.json({
      success: true,
      overview: {
        totalUsers,
        totalDocuments,
        totalStorageUsed: storageAgg[0]?.total || 0,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { searchUsers, adminOverview };
