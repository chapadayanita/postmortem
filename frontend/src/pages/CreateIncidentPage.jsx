import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createIncident } from '../api/incidents';
import IncidentForm from '../components/IncidentForm';
import { useToast } from '../components/Toast';

function CreateIncidentPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  async function handleCreate(payload) {
    setSubmitting(true);
    try {
      const data = await createIncident(payload);
      showToast('Incident logged successfully');
      navigate(`/incidents/${data.incident._id}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <Link to="/incidents" className="breadcrumb">
        ← Back to Incidents
      </Link>
      <div className="page-header">
        <div>
          <h1 className="page-title">Log New Incident</h1>
          <p className="page-subtitle">
            Record an active outage or a resolved incident for postmortem review.
          </p>
        </div>
      </div>

      <IncidentForm
        submitLabel="Create Incident"
        onSubmit={handleCreate}
        onCancel={() => navigate('/incidents')}
        submitting={submitting}
      />
    </div>
  );
}

export default CreateIncidentPage;
