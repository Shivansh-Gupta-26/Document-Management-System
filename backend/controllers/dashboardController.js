const Document = require('../models/Document');
const Folder = require('../models/Folder');
const SharedDocument = require('../models/SharedDocument');
const ActivityLog = require('../models/ActivityLog');
const { getAiStatus } = require('../services/aiService');
const { getActiveProvider } = require('../services/storageService');

const getDashboardStats = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [
      totalDocuments,
      totalFolders,
      favoriteCount,
      trashCount,
      sharedWithMeCount,
      storageAgg,
      typeDistribution,
      recentDocuments,
      recentlyModified,
      favoriteDocuments,
      recentActivities,
      duplicateAgg,
    ] = await Promise.all([
      Document.countDocuments({ owner: userId, isDeleted: false }),
      Folder.countDocuments({ owner: userId, isDeleted: false }),
      Document.countDocuments({ owner: userId, isDeleted: false, isFavorite: true }),
      Document.countDocuments({ owner: userId, isDeleted: true }),
      SharedDocument.countDocuments({
        sharedWith: userId,
        isLinkShare: false,
        revokedAt: null,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      }),
      Document.aggregate([
        { $match: { owner: userId, isDeleted: false } },
        { $group: { _id: null, totalSize: { $sum: '$size' } } },
      ]),
      Document.aggregate([
        { $match: { owner: userId, isDeleted: false } },
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 },
            size: { $sum: '$size' },
          },
        },
        { $sort: { count: -1 } },
      ]),
      Document.find({ owner: userId, isDeleted: false })
        .sort({ createdAt: -1 })
        .limit(6)
        .populate('folder', 'name color')
        .lean(),
      Document.find({ owner: userId, isDeleted: false })
        .sort({ lastModifiedAt: -1 })
        .limit(6)
        .populate('folder', 'name color')
        .lean(),
      Document.find({ owner: userId, isDeleted: false, isFavorite: true })
        .sort({ updatedAt: -1 })
        .limit(6)
        .populate('folder', 'name color')
        .lean(),
      ActivityLog.find({ user: userId })
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      Document.aggregate([
        { $match: { owner: userId, isDeleted: false } },
        { $group: { _id: '$sha256Hash', count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
        { $count: 'groups' },
      ]),
    ]);

    const storageUsed = storageAgg[0]?.totalSize || 0;
    const storageQuota = req.user.storageQuota;
    const duplicateGroups = duplicateAgg[0]?.groups || 0;

    res.json({
      success: true,
      stats: {
        totalDocuments,
        totalFolders,
        favoriteCount,
        trashCount,
        sharedWithMeCount,
        duplicateGroups,
        storageUsed,
        storageQuota,
        storagePercent:
          storageQuota > 0
            ? Math.min(100, Number(((storageUsed / storageQuota) * 100).toFixed(1)))
            : 0,
      },
      typeDistribution: typeDistribution.map((item) => ({
        category: item._id || 'other',
        count: item.count,
        size: item.size,
      })),
      recentDocuments,
      recentlyModified,
      favoriteDocuments,
      recentActivities,
      system: {
        storageProvider: getActiveProvider(),
        ai: getAiStatus(),
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getDashboardStats };
