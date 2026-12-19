import { SeverityBadge } from './Badge';

const SEVERITY_META = [
  { key: 'SEV1', label: 'Critical outage', cls: 'sev1' },
  { key: 'SEV2', label: 'Major degradation', cls: 'sev2' },
  { key: 'SEV3', label: 'Minor impact', cls: 'sev3' },
];

function SeverityBar({ bySeverity = {}, total = 0 }) {
  return (
    <div>
      {SEVERITY_META.map(({ key, label, cls }) => {
        const count = bySeverity[key] || 0;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;

        return (
          <div key={key} className="sev-bar-row">
            <div className="sev-bar-meta">
              <div className="sev-bar-label">
                <SeverityBadge severity={key} />
                <span>{label}</span>
              </div>
              <strong>
                {count} <span style={{ color: '#64748b', fontWeight: 400 }}>({pct}%)</span>
              </strong>
            </div>
            <div className="sev-bar-track">
              <div className={`sev-bar-fill ${cls}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default SeverityBar;
