const Incident = require('../models/Incident');
const ApiError = require('../utils/ApiError');
const {
  SEVERITIES,
  STATUSES,
  assertValidObjectId,
  parseDate,
  escapeRegex,
  validateBusinessRules,
} = require('../utils/validators');

async function listIncidents(req, res, next) {
  try {
    const { severity, status, service, search, sort } = req.query;
    const filter = {};

    if (severity) {
      if (!SEVERITIES.includes(severity)) {
        throw new ApiError(400, 'Severity filter must be one of SEV1, SEV2, or SEV3');
      }
      filter.severity = severity;
    }

    if (status) {
      if (!STATUSES.includes(status)) {
        throw new ApiError(400, 'Status filter must be either Investigating or Resolved');
      }
      filter.status = status;
    }

    if (service && String(service).trim()) {
      filter.service = { $regex: escapeRegex(String(service).trim()), $options: 'i' };
    }

    if (search && String(search).trim()) {
      const safeSearch = escapeRegex(String(search).trim());
      filter.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { service: { $regex: safeSearch, $options: 'i' } },
        { rootCause: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    let sortOption = { startedAt: -1 };
    if (sort === 'oldest') sortOption = { startedAt: 1 };
    if (sort === 'severity') sortOption = { severity: 1, startedAt: -1 };

    const incidents = await Incident.find(filter).sort(sortOption).lean();
    res.json({ incidents });
  } catch (err) {
    next(err);
  }
}

function formatIncidentResponse(incidentDoc) {
  const obj = typeof incidentDoc.toObject === 'function' ? incidentDoc.toObject() : incidentDoc;
  return {
    ...obj,
    timeline: [...(obj.timeline || [])].sort(
      (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime()
    ),
  };
}

async function getIncidentById(req, res, next) {
  try {
    const { id } = req.params;
    assertValidObjectId(id, 'incident');

    const incident = await Incident.findById(id).lean();
    if (!incident) {
      throw new ApiError(404, 'Incident not found');
    }

    res.json({ incident: formatIncidentResponse(incident) });
  } catch (err) {
    next(err);
  }
}

async function createIncident(req, res, next) {
  try {
    const {
      title,
      service,
      severity,
      status = 'Investigating',
      startedAt,
      resolvedAt = null,
      rootCause = '',
      lessonsLearned = '',
      timeline = [],
      actionItems = [],
    } = req.body || {};

    const parsedStartedAt = parseDate(startedAt, 'startedAt');
    const parsedResolvedAt = parseDate(resolvedAt, 'resolvedAt');

    if (!parsedStartedAt) {
      throw new ApiError(400, 'Start time (startedAt) is required');
    }

    validateBusinessRules({
      status,
      startedAt: parsedStartedAt,
      resolvedAt: parsedResolvedAt,
      rootCause,
    });

    const sanitizedTimeline = Array.isArray(timeline)
      ? timeline.map((entry) => ({
          message: entry.message,
          time: parseDate(entry.time, 'timeline.time') || new Date(),
        }))
      : [];

    const sanitizedActions = Array.isArray(actionItems)
      ? actionItems.map((item) => ({
          task: item.task,
          owner: item.owner,
          done: Boolean(item.done),
        }))
      : [];

    const incident = await Incident.create({
      title,
      service,
      severity,
      status,
      startedAt: parsedStartedAt,
      resolvedAt: parsedResolvedAt,
      rootCause,
      lessonsLearned,
      timeline: sanitizedTimeline,
      actionItems: sanitizedActions,
    });

    res.status(201).json({ incident });
  } catch (err) {
    next(err);
  }
}

async function updateIncident(req, res, next) {
  try {
    const { id } = req.params;
    assertValidObjectId(id, 'incident');

    const incident = await Incident.findById(id);
    if (!incident) {
      throw new ApiError(404, 'Incident not found');
    }

    const body = req.body || {};
    const updatableFields = ['title', 'service', 'severity', 'status', 'rootCause', 'lessonsLearned'];

    for (const field of updatableFields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        incident[field] = body[field];
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, 'startedAt')) {
      const parsedStart = parseDate(body.startedAt, 'startedAt');
      if (!parsedStart) {
        throw new ApiError(400, 'Start time (startedAt) cannot be empty');
      }
      incident.startedAt = parsedStart;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'resolvedAt')) {
      incident.resolvedAt = parseDate(body.resolvedAt, 'resolvedAt');
    }

    validateBusinessRules({
      status: incident.status,
      startedAt: incident.startedAt,
      resolvedAt: incident.resolvedAt,
      rootCause: incident.rootCause,
    });

    await incident.save();
    res.json({ incident: formatIncidentResponse(incident) });
  } catch (err) {
    next(err);
  }
}

async function deleteIncident(req, res, next) {
  try {
    const { id } = req.params;
    assertValidObjectId(id, 'incident');

    const deleted = await Incident.findByIdAndDelete(id);
    if (!deleted) {
      throw new ApiError(404, 'Incident not found');
    }

    res.json({ message: 'Incident deleted successfully', id });
  } catch (err) {
    next(err);
  }
}

async function addTimelineEntry(req, res, next) {
  try {
    const { id } = req.params;
    assertValidObjectId(id, 'incident');

    const { message, time } = req.body || {};
    if (!message || !String(message).trim()) {
      throw new ApiError(400, 'Timeline message is required');
    }

    const entryTime = parseDate(time, 'time') || new Date();

    const incident = await Incident.findById(id);
    if (!incident) {
      throw new ApiError(404, 'Incident not found');
    }

    incident.timeline.push({
      message: String(message).trim(),
      time: entryTime,
    });

    await incident.save();

    const addedEntry = incident.timeline[incident.timeline.length - 1];
    res.status(201).json({ entry: addedEntry, incident: formatIncidentResponse(incident) });
  } catch (err) {
    next(err);
  }
}

async function addActionItem(req, res, next) {
  try {
    const { id } = req.params;
    assertValidObjectId(id, 'incident');

    const { task, owner } = req.body || {};
    if (!task || !String(task).trim()) {
      throw new ApiError(400, 'Action item task is required');
    }
    if (!owner || !String(owner).trim()) {
      throw new ApiError(400, 'Action item owner is required');
    }

    const incident = await Incident.findById(id);
    if (!incident) {
      throw new ApiError(404, 'Incident not found');
    }

    incident.actionItems.push({
      task: String(task).trim(),
      owner: String(owner).trim(),
      done: false,
    });

    await incident.save();

    const addedAction = incident.actionItems[incident.actionItems.length - 1];
    res.status(201).json({ actionItem: addedAction, incident: formatIncidentResponse(incident) });
  } catch (err) {
    next(err);
  }
}

async function toggleActionItem(req, res, next) {
  try {
    const { id, actionId } = req.params;
    assertValidObjectId(id, 'incident');
    assertValidObjectId(actionId, 'action item');

    const incident = await Incident.findById(id);
    if (!incident) {
      throw new ApiError(404, 'Incident not found');
    }

    const actionItem = incident.actionItems.id(actionId);
    if (!actionItem) {
      throw new ApiError(404, 'Action item not found');
    }

    const body = req.body || {};
    if (typeof body.done === 'boolean') {
      actionItem.done = body.done;
    } else {
      actionItem.done = !actionItem.done;
    }

    if (typeof body.task === 'string' && body.task.trim()) {
      actionItem.task = body.task.trim();
    }
    if (typeof body.owner === 'string' && body.owner.trim()) {
      actionItem.owner = body.owner.trim();
    }

    await incident.save();
    res.json({ actionItem, incident: formatIncidentResponse(incident) });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  deleteIncident,
  addTimelineEntry,
  addActionItem,
  toggleActionItem,
};
