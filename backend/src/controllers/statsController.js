const Incident = require('../models/Incident');

async function getStats(_req, res, next) {
  try {
    const [result] = await Incident.aggregate([
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalIncidents: { $sum: 1 },
                investigatingCount: {
                  $sum: {
                    $cond: [{ $eq: ['$status', 'Investigating'] }, 1, 0],
                  },
                },
                resolvedCount: {
                  $sum: {
                    $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0],
                  },
                },
              },
            },
          ],
          mttr: [
            {
              $match: {
                status: 'Resolved',
                startedAt: { $type: 'date' },
                resolvedAt: { $type: 'date' },
              },
            },
            {
              $project: {
                durationMinutes: {
                  $divide: [{ $subtract: ['$resolvedAt', '$startedAt'] }, 60000],
                },
              },
            },
            {
              $group: {
                _id: null,
                avgMinutes: { $avg: '$durationMinutes' },
              },
            },
          ],
          bySeverity: [
            {
              $group: {
                _id: '$severity',
                count: { $sum: 1 },
              },
            },
          ],
          byService: [
            {
              $group: {
                _id: '$service',
                count: { $sum: 1 },
                openCount: {
                  $sum: {
                    $cond: [{ $eq: ['$status', 'Investigating'] }, 1, 0],
                  },
                },
              },
            },
            { $sort: { count: -1, _id: 1 } },
            { $limit: 6 },
          ],
          actionItems: [
            { $unwind: '$actionItems' },
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                open: {
                  $sum: {
                    $cond: [{ $eq: ['$actionItems.done', false] }, 1, 0],
                  },
                },
              },
            },
          ],
        },
      },
    ]);

    const summary = result?.summary?.[0] || {
      totalIncidents: 0,
      investigatingCount: 0,
      resolvedCount: 0,
    };

    const rawMttr = result?.mttr?.[0]?.avgMinutes;
    const mttrMinutes = typeof rawMttr === 'number' ? Math.round(rawMttr * 10) / 10 : null;

    const bySeverity = { SEV1: 0, SEV2: 0, SEV3: 0 };
    for (const row of result?.bySeverity || []) {
      if (row._id in bySeverity) {
        bySeverity[row._id] = row.count;
      }
    }

    const byService = (result?.byService || []).map((row) => ({
      service: row._id,
      count: row.count,
      openCount: row.openCount,
    }));

    const actionStats = result?.actionItems?.[0] || { total: 0, open: 0 };

    res.json({
      totalIncidents: summary.totalIncidents,
      investigatingCount: summary.investigatingCount,
      resolvedCount: summary.resolvedCount,
      mttrMinutes,
      bySeverity,
      byService,
      totalActionItems: actionStats.total,
      openActionItems: actionStats.open,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getStats };
