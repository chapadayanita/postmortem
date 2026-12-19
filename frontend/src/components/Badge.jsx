export function SeverityBadge({ severity }) {
  const cls = `badge badge-${String(severity || 'SEV3').toLowerCase()}`;
  return <span className={cls}>{severity}</span>;
}

export function StatusBadge({ status }) {
  const isInvestigating = status === 'Investigating';
  return (
    <span className={`badge ${isInvestigating ? 'badge-investigating' : 'badge-resolved'}`}>
      <span className={`status-dot ${isInvestigating ? 'pulsing' : ''}`} />
      {status}
    </span>
  );
}
