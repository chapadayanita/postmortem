import { useState } from 'react';
import { toLocalDateTimeInput } from '../utils/formatters';

function IncidentForm({ initialValues, submitLabel, onSubmit, onCancel, submitting }) {
  const [form, setForm] = useState({
    title: initialValues?.title || '',
    service: initialValues?.service || '',
    severity: initialValues?.severity || 'SEV2',
    status: initialValues?.status || 'Investigating',
    startedAt: toLocalDateTimeInput(initialValues?.startedAt || new Date()),
    resolvedAt: toLocalDateTimeInput(initialValues?.resolvedAt || ''),
    rootCause: initialValues?.rootCause || '',
    lessonsLearned: initialValues?.lessonsLearned || '',
  });
  const [error, setError] = useState('');

  function handleChange(field, value) {
    setError('');
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'status' && value === 'Resolved' && !prev.resolvedAt) {
        next.resolvedAt = toLocalDateTimeInput(new Date());
      }
      if (field === 'status' && value === 'Investigating') {
        next.resolvedAt = '';
      }
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (form.title.trim().length < 3) {
      setError('Title must be at least 3 characters.');
      return;
    }
    if (!form.service.trim()) {
      setError('Affected service is required.');
      return;
    }
    if (!form.startedAt) {
      setError('Start time is required.');
      return;
    }

    const startDate = new Date(form.startedAt);
    const resolvedDate = form.resolvedAt ? new Date(form.resolvedAt) : null;

    if (resolvedDate && resolvedDate.getTime() <= startDate.getTime()) {
      setError('Resolved time must be after start time.');
      return;
    }

    if (form.status === 'Investigating' && resolvedDate) {
      setError('Resolved time must be empty while status is Investigating.');
      return;
    }

    if (form.status === 'Resolved') {
      if (!form.rootCause.trim()) {
        setError('Root cause is required before marking an incident as Resolved.');
        return;
      }
      if (!resolvedDate) {
        setError('Resolved time is required when status is Resolved.');
        return;
      }
    }

    try {
      await onSubmit({
        title: form.title.trim(),
        service: form.service.trim(),
        severity: form.severity,
        status: form.status,
        startedAt: startDate.toISOString(),
        resolvedAt: resolvedDate ? resolvedDate.toISOString() : null,
        rootCause: form.rootCause.trim(),
        lessonsLearned: form.lessonsLearned.trim(),
      });
    } catch (err) {
      setError(err.message || 'Failed to save incident.');
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} noValidate>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-grid">
        <div className="form-field full">
          <label className="form-label" htmlFor="title">
            Incident Title <span className="req">*</span>
          </label>
          <input
            id="title"
            className="input"
            type="text"
            placeholder="e.g. Payment API 502 spike after deploy"
            value={form.title}
            onChange={(e) => handleChange('title', e.target.value)}
            maxLength={160}
            required
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="service">
            Affected Service <span className="req">*</span>
          </label>
          <input
            id="service"
            className="input"
            type="text"
            placeholder="e.g. payments-api"
            value={form.service}
            onChange={(e) => handleChange('service', e.target.value)}
            maxLength={80}
            required
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="severity">
            Severity <span className="req">*</span>
          </label>
          <select
            id="severity"
            className="select"
            value={form.severity}
            onChange={(e) => handleChange('severity', e.target.value)}
          >
            <option value="SEV1">SEV1 — Critical outage</option>
            <option value="SEV2">SEV2 — Major degradation</option>
            <option value="SEV3">SEV3 — Minor impact</option>
          </select>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="status">
            Status <span className="req">*</span>
          </label>
          <select
            id="status"
            className="select"
            value={form.status}
            onChange={(e) => handleChange('status', e.target.value)}
          >
            <option value="Investigating">Investigating</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="startedAt">
            Started At <span className="req">*</span>
          </label>
          <input
            id="startedAt"
            className="input"
            type="datetime-local"
            value={form.startedAt}
            onChange={(e) => handleChange('startedAt', e.target.value)}
            required
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="resolvedAt">
            Resolved At {form.status === 'Resolved' && <span className="req">*</span>}
          </label>
          <input
            id="resolvedAt"
            className="input"
            type="datetime-local"
            value={form.resolvedAt}
            onChange={(e) => handleChange('resolvedAt', e.target.value)}
          />
          <span className="form-hint">Must be strictly after the start time.</span>
        </div>

        <div className="form-field full">
          <label className="form-label" htmlFor="rootCause">
            Root Cause {form.status === 'Resolved' && <span className="req">*</span>}
          </label>
          <textarea
            id="rootCause"
            className="textarea"
            placeholder="Describe what triggered the incident and why it happened..."
            value={form.rootCause}
            onChange={(e) => handleChange('rootCause', e.target.value)}
            maxLength={4000}
          />
          {form.status === 'Resolved' && (
            <span className="form-hint">Required before marking an incident as Resolved.</span>
          )}
        </div>

        <div className="form-field full">
          <label className="form-label" htmlFor="lessonsLearned">
            Lessons Learned
          </label>
          <textarea
            id="lessonsLearned"
            className="textarea"
            placeholder="What went well, what didn't, and how will we prevent recurrence?"
            value={form.lessonsLearned}
            onChange={(e) => handleChange('lessonsLearned', e.target.value)}
            maxLength={4000}
          />
        </div>
      </div>

      <div className="form-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}

export default IncidentForm;
