import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchIncidentById, updateIncident } from '../api/incidents';
import IncidentForm from '../components/IncidentForm';
import { useToast } from '../components/Toast';

function EditIncidentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await fetchIncidentById(id);
        if (!active) return;
        setIncident(data.incident);
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Unable to load incident.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  async function handleUpdate(payload) {
    setSubmitting(true);
    try {
      await updateIncident(id, payload);
      showToast('Incident updated');
      navigate(`/incidents/${id}`);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="loading-state">Loading incident...</div>;
  }

  if (error || !incident) {
    return (
      <div>
        <Link to="/incidents" className="breadcrumb">
          ← Back to Incidents
        </Link>
        <div className="card">
          <div className="alert alert-error" style={{ marginBottom: 0 }}>
            {error || 'Incident not found.'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Link to={`/incidents/${id}`} className="breadcrumb">
        ← Back to Incident
      </Link>
      <div className="page-header">
        <div>
          <h1 className="page-title">Edit Incident</h1>
          <p className="page-subtitle">Update metadata, timestamps, or postmortem fields.</p>
        </div>
      </div>

      <IncidentForm
        initialValues={incident}
        submitLabel="Save Changes"
        onSubmit={handleUpdate}
        onCancel={() => navigate(`/incidents/${id}`)}
        submitting={submitting}
      />
    </div>
  );
}

export default EditIncidentPage;
