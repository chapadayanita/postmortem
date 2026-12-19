import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fetchIncidents } from '../api/incidents';
import { SeverityBadge, StatusBadge } from '../components/Badge';
import {
  formatDurationMinutes,
  formatShortTime,
  getIncidentDurationMinutes,
} from '../utils/formatters';

function IncidentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [severity, setSeverity] = useState(searchParams.get('severity') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [service, setService] = useState(searchParams.get('service') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');

  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const nextParams = {};
    if (search.trim()) nextParams.search = search.trim();
    if (severity) nextParams.severity = severity;
    if (status) nextParams.status = status;
    if (service.trim()) nextParams.service = service.trim();
    if (sort && sort !== 'newest') nextParams.sort = sort;
    setSearchParams(nextParams, { replace: true });
  }, [search, severity, status, service, sort, setSearchParams]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const data = await fetchIncidents({
          search,
          severity,
          status,
          service,
          sort: sort === 'newest' ? '' : sort,
        });
        if (!active) return;
        setIncidents(data.incidents || []);
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Failed to load incidents.');
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, severity, status, service, sort]);

  const hasFilters = Boolean(search || severity || status || service || sort !== 'newest');

  function clearFilters() {
    setSearch('');
    setSeverity('');
    setStatus('');
    setService('');
    setSort('newest');
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Incidents</h1>
          <p className="page-subtitle">
            Search, filter, and inspect production incidents and postmortems.
          </p>
        </div>
        <Link to="/incidents/new" className="btn btn-primary">
          + Log Incident
        </Link>
      </div>

      <div className="card">
        <div className="filters-bar">
          <input
            className="input"
            type="search"
            placeholder="Search title, service, root cause..."
            aria-label="Search incidents"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="select"
            aria-label="Filter by severity"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          >
            <option value="">All severities</option>
            <option value="SEV1">SEV1</option>
            <option value="SEV2">SEV2</option>
            <option value="SEV3">SEV3</option>
          </select>
          <select
            className="select"
            aria-label="Filter by status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="Investigating">Investigating</option>
            <option value="Resolved">Resolved</option>
          </select>
          <input
            className="input"
            type="text"
            placeholder="Service name..."
            aria-label="Filter by service"
            value={service}
            onChange={(e) => setService(e.target.value)}
          />
          <select
            className="select"
            aria-label="Sort incidents"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="severity">Highest severity</option>
          </select>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={clearFilters}
            disabled={!hasFilters}
          >
            Reset
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="loading-state">Loading incidents...</div>
        ) : incidents.length === 0 ? (
          <div className="empty-state">
            <h3>{hasFilters ? 'No matching incidents' : 'No incidents recorded'}</h3>
            <p>
              {hasFilters
                ? 'Try adjusting or clearing your search filters.'
                : 'Start tracking outages by logging your first incident.'}
            </p>
            {hasFilters ? (
              <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                Clear Filters
              </button>
            ) : (
              <Link to="/incidents/new" className="btn btn-primary">
                + Log Incident
              </Link>
            )}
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
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((incident) => {
                  const duration = getIncidentDurationMinutes(
                    incident.startedAt,
                    incident.resolvedAt
                  );
                  const totalActions = incident.actionItems?.length || 0;
                  const doneActions = (incident.actionItems || []).filter((a) => a.done).length;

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
                      <td className="muted-cell">
                        {totalActions > 0 ? `${doneActions}/${totalActions} done` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default IncidentsPage;
