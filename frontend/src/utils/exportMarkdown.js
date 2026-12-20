import { formatDateTime, formatDurationMinutes, getIncidentDurationMinutes } from './formatters';

function escapeTableCode(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ');
}

export function buildPostmortemMarkdown(incident) {
  const duration = getIncidentDurationMinutes(incident.startedAt, incident.resolvedAt);

  const timelineLines =
    incident.timeline && incident.timeline.length > 0
      ? incident.timeline
          .map((entry) => `- **${formatDateTime(entry.time)}** — ${entry.message}`)
          .join('\n')
      : '_No timeline entries recorded._';

  const actionLines =
    incident.actionItems && incident.actionItems.length > 0
      ? incident.actionItems
          .map((item) => `- [${item.done ? 'x' : ' '}] ${item.task} _(Owner: ${item.owner})_`)
          .join('\n')
      : '_No follow-up action items recorded._';

  return `# Postmortem: ${incident.title}

| Field | Value |
| --- | --- |
| **Service** | \`${escapeTableCode(incident.service)}\` |
| **Severity** | ${incident.severity} |
| **Status** | ${incident.status} |
| **Started At** | ${formatDateTime(incident.startedAt)} |
| **Resolved At** | ${incident.resolvedAt ? formatDateTime(incident.resolvedAt) : 'Ongoing'} |
| **Duration** | ${duration !== null ? formatDurationMinutes(duration) : '—'} |

## Root Cause
${incident.rootCause?.trim() || '_Pending investigation._'}

## Lessons Learned
${incident.lessonsLearned?.trim() || '_Not documented yet._'}

## Incident Timeline
${timelineLines}

## Action Items
${actionLines}
`;
}

export function downloadPostmortemMarkdown(incident) {
  const markdown = buildPostmortemMarkdown(incident);
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const slug = incident.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

  const link = document.createElement('a');
  link.href = url;
  link.download = `postmortem-${slug || 'incident'}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
