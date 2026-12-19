const sampleIncidents = [
  {
    title: 'Payment API 502 spike after v2.14 deploy',
    service: 'payments-api',
    severity: 'SEV1',
    status: 'Resolved',
    startedAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
    resolvedAt: new Date(Date.now() - 47 * 60 * 60 * 1000 - 15 * 60 * 1000),
    rootCause:
      'A missing connection pool timeout in the v2.14 release exhausted PostgreSQL connections during peak checkout traffic, causing nginx upstream 502 errors.',
    lessonsLearned:
      'Load-test connection pool settings before production rollouts and add automated canary rollback triggers when 5xx rate exceeds 1% for 2 minutes.',
    timeline: [
      {
        message: 'PagerDuty alert triggered: payments-api 5xx error rate crossed 8%.',
        time: new Date(Date.now() - 48 * 60 * 60 * 1000),
      },
      {
        message: 'Identified saturated DB connection pool in Grafana dashboard.',
        time: new Date(Date.now() - 47 * 60 * 60 * 1000 - 42 * 60 * 1000),
      },
      {
        message: 'Rolled back payments-api deployment to v2.13.4.',
        time: new Date(Date.now() - 47 * 60 * 60 * 1000 - 28 * 60 * 1000),
      },
      {
        message: 'Error rate returned below 0.1% and checkout latency normalized.',
        time: new Date(Date.now() - 47 * 60 * 60 * 1000 - 15 * 60 * 1000),
      },
    ],
    actionItems: [
      {
        task: 'Add explicit acquireTimeoutMillis and max pool limits to DB config',
        owner: 'Ananya',
        done: true,
      },
      {
        task: 'Configure canary auto-rollback on 5xx threshold > 1%',
        owner: 'Rohan',
        done: false,
      },
    ],
  },
  {
    title: 'Elevated latency on auth token verification',
    service: 'auth-service',
    severity: 'SEV2',
    status: 'Resolved',
    startedAt: new Date(Date.now() - 26 * 60 * 60 * 1000),
    resolvedAt: new Date(Date.now() - 25 * 60 * 60 * 1000 - 20 * 60 * 1000),
    rootCause:
      'JWKS public key cache TTL expired simultaneously across all auth pods, triggering a thundering herd of outbound requests to the identity provider.',
    lessonsLearned:
      'Add jitter to cache TTLs and serve stale keys while refreshing asynchronously in the background.',
    timeline: [
      {
        message: 'p99 auth verification latency climbed from 35ms to 940ms.',
        time: new Date(Date.now() - 26 * 60 * 60 * 1000),
      },
      {
        message: 'Increased pod replicas from 6 to 12 to relieve CPU pressure.',
        time: new Date(Date.now() - 25 * 60 * 60 * 1000 - 40 * 60 * 1000),
      },
      {
        message: 'Hotfix deployed with 15% TTL jitter; p99 dropped back to 40ms.',
        time: new Date(Date.now() - 25 * 60 * 60 * 1000 - 20 * 60 * 1000),
      },
    ],
    actionItems: [
      {
        task: 'Implement stale-while-revalidate for JWKS key caching',
        owner: 'Dayanita',
        done: true,
      },
      {
        task: 'Add alert on outbound identity provider request rate',
        owner: 'Vikram',
        done: false,
      },
    ],
  },
  {
    title: 'Notification worker queue backlog',
    service: 'notification-worker',
    severity: 'SEV3',
    status: 'Investigating',
    startedAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
    resolvedAt: null,
    rootCause: '',
    lessonsLearned: '',
    timeline: [
      {
        message: 'Email dispatch queue depth passed 15,000 pending jobs.',
        time: new Date(Date.now() - 3 * 60 * 60 * 1000),
      },
      {
        message: 'Noticed SMTP relay throttling responses (421) in worker logs.',
        time: new Date(Date.now() - 2 * 60 * 60 * 1000 - 10 * 60 * 1000),
      },
    ],
    actionItems: [
      {
        task: 'Verify SMTP provider rate-limit quota increase',
        owner: 'Priya',
        done: false,
      },
    ],
  },
  {
    title: 'Staging ingress TLS certificate expired early',
    service: 'edge-gateway',
    severity: 'SEV2',
    status: 'Resolved',
    startedAt: new Date(Date.now() - 72 * 60 * 60 * 1000),
    resolvedAt: new Date(Date.now() - 71 * 60 * 60 * 1000 - 30 * 60 * 1000),
    rootCause:
      'cert-manager DNS-01 webhook lost IAM credentials after a secret rotation, preventing automatic certificate renewal for staging.example.internal.',
    lessonsLearned:
      'Monitor certificate expiry across staging as well as production with a 14-day warning threshold.',
    timeline: [
      {
        message: 'QA team reported browser TLS expiry warnings on staging API.',
        time: new Date(Date.now() - 72 * 60 * 60 * 1000),
      },
      {
        message: 'Rotated cert-manager IAM secret and forced certificate renewal.',
        time: new Date(Date.now() - 71 * 60 * 60 * 1000 - 30 * 60 * 1000),
      },
    ],
    actionItems: [
      {
        task: 'Add Prometheus alert for cert expiry < 14 days on all clusters',
        owner: 'Karan',
        done: true,
      },
    ],
  },
  {
    title: 'Redis cache eviction spike on product catalog',
    service: 'catalog-cache',
    severity: 'SEV1',
    status: 'Investigating',
    startedAt: new Date(Date.now() - 55 * 60 * 1000),
    resolvedAt: null,
    rootCause: '',
    lessonsLearned: '',
    timeline: [
      {
        message: 'Cache hit ratio dropped from 94% to 61%; read DB CPU at 82%.',
        time: new Date(Date.now() - 55 * 60 * 1000),
      },
      {
        message: 'Memory usage hit 98% on primary Redis shard following batch import.',
        time: new Date(Date.now() - 32 * 60 * 1000),
      },
    ],
    actionItems: [
      {
        task: 'Audit key TTLs written by the nightly catalog sync job',
        owner: 'Dayanita',
        done: false,
      },
    ],
  },
];

async function runSeed() {
  require('dotenv').config();
  const mongoose = require('mongoose');
  const { connectDB } = require('./config/db');
  const Incident = require('./models/Incident');

  try {
    await connectDB();
    await Incident.deleteMany({});
    const inserted = await Incident.insertMany(sampleIncidents);
    console.log(`Seeded ${inserted.length} incidents.`);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

module.exports = { sampleIncidents };

if (require.main === module) {
  runSeed();
}
