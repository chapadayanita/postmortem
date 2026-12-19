import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchIncidents, fetchStats } from '../api/incidents';
import { SeverityBadge, StatusBadge } from '../components/Badge';
import SeverityBar from '../components/SeverityBar';
import {
  formatDurationMinutes,
  formatShortTime,
  getIncidentDurationMinutes,
} from '../utils/formatters';

function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [statsData, incidentsData] = await Promise.all([
          fetchStats(),
          fetchIncidents(),
        ]);
        if (!active) return;
        setStats(statsData);
        setRecent((incidentsData.incidents || []).slice(0, 6));
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Unable to load dashboard data.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <div className="loading-state">Loading incident overview...</div>;
  }

  if (error) {
    return (
      <div className="card">
        <div className="alert alert-error" style={{ marginBottom: 0 }}>
          {error}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Incident Overview</h1>
          <p className="page-subtitle">
            Track outages, mean time to resolution, and postmortem follow-ups.
          </p>
        </div>
        <div className="header-actions">
          <Link to="/incidents" className="btn btn-secondary">
            View All Incidents
          </Link>
          <Link to="/incidents/new" className="btn btn-primary">
            + Log Incident
          </Link>
        </div>
      </div>

      <section className="kpi-grid" aria-label="Key metrics">
        <div className="kpi-card">
          <div className="kpi-label">Total Incidents</div>
          <div className="kpi-value">{stats.totalIncidents}</div>
          <div className="kpi-meta">
            {stats.bySeverity?.SEV1 || 0} critical (SEV1)
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Investigating</div>
          <div className="kpi-value amber">{stats.investigatingCount}</div>
          <div className="kpi-meta">Active incidents requiring attention</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Resolved</div>
          <div className="kpi-value green">{stats.resolvedCount}</div>
          <div className="kpi-meta">
            {stats.openActionItems} open action item{stats.openActionItems === 1 ? '' : 's'}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">MTTR</div>
          <div className="kpi-value blue">
            {formatDurationMinutes(stats.mttrMinutes)}
          </div>
          <div className="kpi-meta">Average resolution time (resolved)</div>
        </div>
      </section>

      <div className="two-col">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Severity Breakdown</h2>
              <p className="card-subtitle">Aggregated via MongoDB $group pipeline</p>
            </div>
          </div>
          <SeverityBar bySeverity={stats.bySeverity} total={stats.totalIncidents} />
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Most Affected Services</h2>
              <p className="card-subtitle">Click a service to filter incidents</p>
            </div>
          </div>
          {stats.byService && stats.byService.length > 0 ? (
            <div className="service-list">
              {stats.byService.map((row) => (
                <Link
                  key={row.service}
                  to={`/incidents?service=${encodeURIComponent(row.service)}`}
                  className="service-row"
                >
                  <span className="service-pill">{row.service}</span>
                  <div className="service-row-counts">
                    {row.openCount > 0 && (
                      <span style={{ color: '#b45309', fontWeight: 600 }}>
                        {row.openCount} open
                      </span>
                    )}
                    <span>
                      {row.count} total
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: '24px 12px' }}>
              <p style={{ marginBottom: 0 }}>No services recorded yet.</p>
            </div>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Recent Incidents</h2>
            <p className="card-subtitle">Latest reported production events</p>
          </div>
          <Link to="/incidents" className="btn btn-ghost btn-sm">
            See all →
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="empty-state">
            <h3>No incidents logged yet</h3>
            <p>Log your first production incident to start building postmortems.</p>
            <Link to="/incidents/new" className="btn btn-primary">
              + Log First Incident
            </Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Severity</th>
                  <th>Title</th>
                  <th>Service</th>
                  <th>Status</th>
                  <th>Started</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((incident) => {
                  const duration = getIncidentDurationMinutes(
                    incident.startedAt,
                    incident.resolvedAt
                  );
                  return (
                    <tr key={incident._id}>
                      <td>
                        <SeverityBadge severity={incident.severity} />
                      </td>
                      <td>
                        <Link to={`/incidents/${incident._id}`} className="incident-link">
                          {incident.title}
                        </Link>
                      </td>
                      <td>
                        <span className="service-pill">{incident.service}</span>
                      </td>
                      <td>
                        <StatusBadge status={incident.status} />
                      </td>
                      <td className="muted-cell">{formatShortTime(incident.startedAt)}</td>
                      <td className="muted-cell">{formatDurationMinutes(duration)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default DashboardPage;
