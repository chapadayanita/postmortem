const mongoose = require('mongoose');
const ApiError = require('./ApiError');

const SEVERITIES = ['SEV1', 'SEV2', 'SEV3'];
const STATUSES = ['Investigating', 'Resolved'];

function assertValidObjectId(id, label = 'incident') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label} ID format`);
  }
}

function parseDate(value, fieldName) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `${fieldName} must be a valid date/time`);
  }
  return date;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validateBusinessRules({ status, startedAt, resolvedAt, rootCause }) {
  const errors = [];

  if (resolvedAt && startedAt && resolvedAt.getTime() <= startedAt.getTime()) {
    errors.push('Resolved time must be after start time');
  }

  if (status === 'Investigating' && resolvedAt) {
    errors.push('Resolved time must be empty while status is Investigating');
  }

  if (status === 'Resolved') {
    if (!rootCause || !String(rootCause).trim()) {
      errors.push('Root cause is required before marking an incident as Resolved');
    }
    if (!resolvedAt) {
      errors.push('Resolved time is required when status is Resolved');
    }
  }

  if (errors.length > 0) {
    throw new ApiError(400, errors[0], errors);
  }
}

module.exports = {
  SEVERITIES,
  STATUSES,
  assertValidObjectId,
  parseDate,
  escapeRegex,
  validateBusinessRules,
};
