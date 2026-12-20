import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  addActionItem,
  addTimelineEntry,
  deleteIncident,
  fetchIncidentById,
  toggleActionItem,
  updateIncident,
} from '../api/incidents';
import { SeverityBadge, StatusBadge } from '../components/Badge';
import Modal from '../components/Modal';
import { useToast } from '../components/Toast';
import { downloadPostmortemMarkdown } from '../utils/exportMarkdown';
import {
  formatDateTime,
  formatDurationMinutes,
  getIncidentDurationMinutes,
  toLocalDateTimeInput,
} from '../utils/formatters';

function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Postmortem inline editor state
  const [rootCause, setRootCause] = useState('');
  const [lessonsLearned, setLessonsLearned] = useState('');
  const [savingPostmortem, setSavingPostmortem] = useState(false);
  const [postmortemError, setPostmortemError] = useState('');

  // Timeline form state
  const [timelineMessage, setTimelineMessage] = useState('');
  const [timelineTime, setTimelineTime] = useState('');
  const [addingTimeline, setAddingTimeline] = useState(false);

  // Action item form state
  const [actionTask, setActionTask] = useState('');
  const [actionOwner, setActionOwner] = useState('');
  const [addingAction, setAddingAction] = useState(false);

  // Delete confirmation
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchIncidentById(id);
        if (!active) return;
        setIncident(data.incident);
        setRootCause(data.incident.rootCause || '');
        setLessonsLearned(data.incident.lessonsLearned || '');
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Incident not found.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  async function handleSavePostmortem(markResolved = false) {
    setPostmortemError('');

    if (markResolved && !rootCause.trim()) {
      setPostmortemError('Please document a root cause before marking this incident Resolved.');
      return;
    }

    setSavingPostmortem(true);
    try {
      const payload = {
        rootCause: rootCause.trim(),
        lessonsLearned: lessonsLearned.trim(),
      };

      if (markResolved) {
        const now = new Date();
        const start = new Date(incident.startedAt);
        if (Number.isNaN(start.getTime())) {
          setPostmortemError('Cannot resolve incident because its start time is invalid.');
          return;
        }
        const existingResolved = incident.resolvedAt ? new Date(incident.resolvedAt) : null;
        const resolvedDate =
          existingResolved && !Number.isNaN(existingResolved.getTime()) && existingResolved > start
            ? existingResolved
            : now > start
              ? now
              : new Date(start.getTime() + 60000);

        payload.status = 'Resolved';
        payload.resolvedAt = resolvedDate.toISOString();
      }

      const data = await updateIncident(incident._id, payload);
      setIncident(data.incident);
      setRootCause(data.incident.rootCause || '');
      setLessonsLearned(data.incident.lessonsLearned || '');
      showToast(markResolved ? 'Incident marked as Resolved' : 'Postmortem saved');
    } catch (err) {
      setPostmortemError(err.message || 'Failed to update postmortem.');
    } finally {
      setSavingPostmortem(false);
    }
  }

  async function handleAddTimeline(e) {
    e.preventDefault();
    if (!timelineMessage.trim()) return;

    setAddingTimeline(true);
    try {
      const payload = {
        message: timelineMessage.trim(),
        time: timelineTime ? new Date(timelineTime).toISOString() : new Date().toISOString(),
      };
      const data = await addTimelineEntry(incident._id, payload);
      setIncident(data.incident);
      setTimelineMessage('');
      setTimelineTime('');
      showToast('Timeline update added');
    } catch (err) {
      showToast(err.message || 'Could not add timeline update', 'error');
    } finally {
      setAddingTimeline(false);
    }
  }

  async function handleAddAction(e) {
    e.preventDefault();
    if (!actionTask.trim() || !actionOwner.trim()) return;

    setAddingAction(true);
    try {
      const data = await addActionItem(incident._id, {
        task: actionTask.trim(),
        owner: actionOwner.trim(),
      });
      setIncident(data.incident);
      setActionTask('');
      setActionOwner('');
      showToast('Action item added');
    } catch (err) {
      showToast(err.message || 'Could not add action item', 'error');
    } finally {
      setAddingAction(false);
    }
  }

  async function handleToggleAction(item) {
    try {
      const data = await toggleActionItem(incident._id, item._id, {
        done: !item.done,
      });
      setIncident(data.incident);
    } catch (err) {
      showToast(err.message || 'Could not update action item', 'error');
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteIncident(incident._id);
      showToast('Incident deleted');
      navigate('/incidents');
    } catch (err) {
      showToast(err.message || 'Failed to delete incident', 'error');
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  }

  if (loading) {
    return <div className="loading-state">Loading incident details...</div>;
  }

  if (error || !incident) {
    return (
      <div>
        <Link to="/incidents" className="breadcrumb">
          ← Back to Incidents
        </Link>
        <div className="card">
          <div className="alert alert-error" style={{ marginBottom: 16 }}>
            {error || 'Incident not found.'}
          </div>
          <Link to="/incidents" className="btn btn-secondary">
            Return to Incident List
          </Link>
        </div>
      </div>
    );
  }

  const durationMinutes = getIncidentDurationMinutes(incident.startedAt, incident.resolvedAt);
  const actions = incident.actionItems || [];
  const doneCount = actions.filter((a) => a.done).length;
  const actionPct = actions.length > 0 ? Math.round((doneCount / actions.length) * 100) : 0;

  return (
    <div>
      <Link to="/incidents" className="breadcrumb">
        ← Back to Incidents
      </Link>

      <div className="page-header">
        <div style={{ minWidth: 0 }}>
          <div className="detail-title-row">
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
            <span className="service-pill">{incident.service}</span>
          </div>
          <h1 className="page-title">{incident.title}</h1>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              downloadPostmortemMarkdown(incident);
              showToast('Postmortem exported as Markdown');
            }}
          >
            Export Markdown
          </button>
          <Link to={`/incidents/${incident._id}/edit`} className="btn btn-secondary">
            Edit
          </Link>
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => setConfirmDeleteOpen(true)}
          >
            Delete
          </button>
        </div>
      </div>

      <div className="detail-grid">
        <div className="stack">
          {/* Postmortem Section */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Postmortem Analysis</h2>
                <p className="card-subtitle">
                  Root cause is required before resolving an incident.
                </p>
              </div>
            </div>

            {postmortemError && <div className="alert alert-error">{postmortemError}</div>}

            <div className="stack" style={{ gap: 14 }}>
              <div className="form-field">
                <label className="form-label" htmlFor="pm-root-cause">
                  Root Cause
                </label>
                <textarea
                  id="pm-root-cause"
                  className="textarea"
                  placeholder="Explain the underlying cause of the incident..."
                  value={rootCause}
                  onChange={(e) => {
                    setPostmortemError('');
                    setRootCause(e.target.value);
                  }}
                  maxLength={4000}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="pm-lessons">
                  Lessons Learned
                </label>
                <textarea
                  id="pm-lessons"
                  className="textarea"
                  placeholder="What safeguards, alerts, or runbook improvements are needed?"
                  value={lessonsLearned}
                  onChange={(e) => setLessonsLearned(e.target.value)}
                  maxLength={4000}
                />
              </div>

              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={savingPostmortem}
                  onClick={() => handleSavePostmortem(false)}
                >
                  {savingPostmortem ? 'Saving...' : 'Save Postmortem'}
                </button>
                {incident.status === 'Investigating' && (
                  <button
                    type="button"
                    className="btn btn-success"
                    disabled={savingPostmortem}
                    onClick={() => handleSavePostmortem(true)}
                  >
                    Mark as Resolved
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Timeline Section */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Incident Timeline</h2>
                <p className="card-subtitle">
                  Chronological log of detection, mitigation, and recovery steps.
                </p>
              </div>
              <span className="service-pill">{incident.timeline?.length || 0} entries</span>
            </div>

            {incident.timeline && incident.timeline.length > 0 ? (
              <div className="timeline">
                {incident.timeline.map((entry) => (
                  <div key={entry._id} className="timeline-item">
                    <div className="timeline-dot" />
                    <div>
                      <div className="timeline-time">{formatDateTime(entry.time)}</div>
                      <div className="timeline-msg">{entry.message}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state" style={{ padding: '16px 0 20px' }}>
                <p style={{ marginBottom: 0 }}>
                  No timeline updates yet. Add the first event below.
                </p>
              </div>
            )}

            <form className="inline-add-form" onSubmit={handleAddTimeline}>
              <input
                className="input"
                type="text"
                placeholder='e.g. "Rolled back deploy to v2.13.4"'
                value={timelineMessage}
                onChange={(e) => setTimelineMessage(e.target.value)}
                required
              />
              <div className="inline-row">
                <input
                  className="input"
                  type="datetime-local"
                  aria-label="Event timestamp (optional)"
                  value={timelineTime}
                  placeholder={toLocalDateTimeInput(new Date())}
                  onChange={(e) => setTimelineTime(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={addingTimeline || !timelineMessage.trim()}
                >
                  {addingTimeline ? 'Adding...' : 'Add Update'}
                </button>
              </div>
              <span className="form-hint">Leave timestamp blank to use the current time.</span>
            </form>
          </section>
        </div>

        {/* Right Rail */}
        <div className="stack">
          <section className="card">
            <div className="card-header" style={{ marginBottom: 12 }}>
              <h2 className="card-title">Details</h2>
            </div>
            <div className="meta-list">
              <div className="meta-row">
                <span className="meta-key">Started</span>
                <span className="meta-val">{formatDateTime(incident.startedAt)}</span>
              </div>
              <div className="meta-row">
                <span className="meta-key">Resolved</span>
                <span className="meta-val">
                  {incident.resolvedAt ? formatDateTime(incident.resolvedAt) : 'Ongoing'}
                </span>
              </div>
              <div className="meta-row">
                <span className="meta-key">Duration</span>
                <span className="meta-val">{formatDurationMinutes(durationMinutes)}</span>
              </div>
              <div className="meta-row">
                <span className="meta-key">Last Updated</span>
                <span className="meta-val">{formatDateTime(incident.updatedAt)}</span>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-header" style={{ marginBottom: 10 }}>
              <div>
                <h2 className="card-title">Action Items</h2>
                <p className="card-subtitle">
                  {actions.length > 0
                    ? `${doneCount} of ${actions.length} completed`
                    : 'Track follow-up fixes'}
                </p>
              </div>
            </div>

            {actions.length > 0 && (
              <div className="progress-track" aria-label="Action item completion">
                <div className="progress-fill" style={{ width: `${actionPct}%` }} />
              </div>
            )}

            {actions.length > 0 ? (
              <div className="action-list">
                {actions.map((item) => (
                  <label
                    key={item._id}
                    className={`action-item ${item.done ? 'done' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(item.done)}
                      onChange={() => handleToggleAction(item)}
                    />
                    <div className="action-text">
                      <div className="action-task">{item.task}</div>
                      <div className="action-owner">Owner: {item.owner}</div>
                    </div>
                  </label>
                ))}
              </div>
            ) : (
              <p style={{ color: '#64748b', fontSize: 13, marginTop: 0 }}>
                No follow-up tasks yet.
              </p>
            )}

            <form className="inline-add-form" onSubmit={handleAddAction}>
              <input
                className="input"
                type="text"
                placeholder="Follow-up task..."
                value={actionTask}
                onChange={(e) => setActionTask(e.target.value)}
                required
              />
              <div className="inline-row">
                <input
                  className="input"
                  type="text"
                  placeholder="Owner name"
                  value={actionOwner}
                  onChange={(e) => setActionOwner(e.target.value)}
                  required
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={addingAction || !actionTask.trim() || !actionOwner.trim()}
                >
                  {addingAction ? 'Adding...' : 'Add'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>

      <Modal
        open={confirmDeleteOpen}
        title="Delete incident?"
        message={`This will permanently remove "${incident.title}", including its timeline and action items.`}
        confirmLabel="Delete Incident"
        danger
        busy={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

export default IncidentDetailPage;
