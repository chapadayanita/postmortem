const API_BASE = import.meta.env.VITE_API_URL || '';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data.details || null;
    throw err;
  }

  return data;
}

export function fetchStats() {
  return request('/api/stats');
}

export function fetchIncidents(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      query.set(key, String(value).trim());
    }
  });
  const qs = query.toString();
  return request(`/api/incidents${qs ? `?${qs}` : ''}`);
}

export function fetchIncidentById(id) {
  return request(`/api/incidents/${id}`);
}

export function createIncident(payload) {
  return request('/api/incidents', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateIncident(id, payload) {
  return request(`/api/incidents/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteIncident(id) {
  return request(`/api/incidents/${id}`, {
    method: 'DELETE',
  });
}

export function addTimelineEntry(id, payload) {
  return request(`/api/incidents/${id}/timeline`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function addActionItem(id, payload) {
  return request(`/api/incidents/${id}/actions`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function toggleActionItem(id, actionId, payload) {
  return request(`/api/incidents/${id}/actions/${actionId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
