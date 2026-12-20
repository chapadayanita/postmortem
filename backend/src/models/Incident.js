const mongoose = require('mongoose');
const { SEVERITIES, STATUSES } = require('../utils/validators');

const timelineEntrySchema = new mongoose.Schema(
  {
    message: {
      type: String,
      required: [true, 'Timeline message is required'],
      trim: true,
      maxlength: [500, 'Timeline message must be at most 500 characters'],
    },
    time: {
      type: Date,
      required: [true, 'Timeline timestamp is required'],
      default: Date.now,
    },
  },
  { _id: true }
);

const actionItemSchema = new mongoose.Schema(
  {
    task: {
      type: String,
      required: [true, 'Action item task is required'],
      trim: true,
      maxlength: [300, 'Action item task must be at most 300 characters'],
    },
    owner: {
      type: String,
      required: [true, 'Action item owner is required'],
      trim: true,
      maxlength: [100, 'Action item owner must be at most 100 characters'],
    },
    done: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [160, 'Title must be at most 160 characters'],
    },
    service: {
      type: String,
      required: [true, 'Affected service is required'],
      trim: true,
      maxlength: [80, 'Service name must be at most 80 characters'],
      index: true,
    },
    severity: {
      type: String,
      required: [true, 'Severity is required'],
      enum: {
        values: SEVERITIES,
        message: 'Severity must be one of SEV1, SEV2, or SEV3',
      },
      index: true,
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: STATUSES,
        message: 'Status must be either Investigating or Resolved',
      },
      default: 'Investigating',
      index: true,
    },
    startedAt: {
      type: Date,
      required: [true, 'Start time is required'],
      index: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    rootCause: {
      type: String,
      trim: true,
      default: '',
      maxlength: [4000, 'Root cause must be at most 4000 characters'],
    },
    lessonsLearned: {
      type: String,
      trim: true,
      default: '',
      maxlength: [4000, 'Lessons learned must be at most 4000 characters'],
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
    actionItems: {
      type: [actionItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

incidentSchema.pre('validate', function validateIncident(next) {
  if (this.resolvedAt && this.startedAt && this.resolvedAt.getTime() <= this.startedAt.getTime()) {
    this.invalidate('resolvedAt', 'Resolved time must be after start time');
  }

  if (this.status === 'Investigating' && this.resolvedAt) {
    this.invalidate('resolvedAt', 'Resolved time must be empty while status is Investigating');
  }

  if (this.status === 'Resolved') {
    if (!this.rootCause || !this.rootCause.trim()) {
      this.invalidate('rootCause', 'Root cause is required before marking an incident as Resolved');
    }
    if (!this.resolvedAt) {
      this.invalidate('resolvedAt', 'Resolved time is required when status is Resolved');
    }
  }

  next();
});

const Incident = mongoose.model('Incident', incidentSchema);

module.exports = Incident;
