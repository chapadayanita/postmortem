const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createApp } = require('../src/app');
const Incident = require('../src/models/Incident');

let mongoServer;
let app;

function getMemoryServerOptions() {
  const localBinDir = path.join(__dirname, '../node_modules/mongodb-memory-server/mongodb-binaries');
  if (fs.existsSync(localBinDir) && fs.readdirSync(localBinDir).length > 0) {
    return { binary: { downloadDir: localBinDir } };
  }
  return {};
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create(getMemoryServerOptions());
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
});

afterEach(async () => {
  await Incident.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('PostMortem API', () => {
  test('GET /api/health returns service ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('POST /api/incidents creates a valid incident', async () => {
    const payload = {
      title: 'API gateway timeout spike',
      service: 'api-gateway',
      severity: 'SEV1',
      status: 'Investigating',
      startedAt: '2026-12-18T10:00:00.000Z',
    };

    const res = await request(app).post('/api/incidents').send(payload);

    expect(res.status).toBe(201);
    expect(res.body.incident).toBeDefined();
    expect(res.body.incident._id).toBeTruthy();
    expect(res.body.incident.title).toBe(payload.title);
    expect(res.body.incident.severity).toBe('SEV1');
    expect(res.body.incident.timeline).toEqual([]);
    expect(res.body.incident.actionItems).toEqual([]);
  });

  test('POST /api/incidents rejects invalid severity and missing required fields', async () => {
    const badSeverity = await request(app).post('/api/incidents').send({
      title: 'Cache miss burst',
      service: 'redis-cluster',
      severity: 'SEV99',
      startedAt: '2026-12-18T10:00:00.000Z',
    });
    expect(badSeverity.status).toBe(400);
    expect(badSeverity.body.error).toMatch(/SEV1|SEV2|SEV3/i);

    const missingStart = await request(app).post('/api/incidents').send({
      title: 'Missing start time',
      service: 'billing-api',
      severity: 'SEV2',
    });
    expect(missingStart.status).toBe(400);
    expect(missingStart.body.error).toMatch(/startedAt/i);
  });

  test('rejects resolvedAt earlier than or equal to startedAt', async () => {
    const res = await request(app).post('/api/incidents').send({
      title: 'Bad timestamps',
      service: 'orders-api',
      severity: 'SEV2',
      status: 'Resolved',
      startedAt: '2026-12-18T12:00:00.000Z',
      resolvedAt: '2026-12-18T11:30:00.000Z',
      rootCause: 'Config typo',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/after start time/i);
  });

  test('rejects marking an incident Resolved without a rootCause', async () => {
    const created = await request(app).post('/api/incidents').send({
      title: 'Database failover',
      service: 'postgres-primary',
      severity: 'SEV1',
      status: 'Investigating',
      startedAt: '2026-12-18T08:00:00.000Z',
    });

    const id = created.body.incident._id;

    const updateRes = await request(app).put(`/api/incidents/${id}`).send({
      status: 'Resolved',
      resolvedAt: '2026-12-18T08:45:00.000Z',
      rootCause: '   ',
    });

    expect(updateRes.status).toBe(400);
    expect(updateRes.body.error).toMatch(/root cause/i);
  });

  test('rejects setting resolvedAt while status is Investigating', async () => {
    const res = await request(app).post('/api/incidents').send({
      title: 'Ongoing queue latency',
      service: 'worker-pool',
      severity: 'SEV2',
      status: 'Investigating',
      startedAt: '2026-12-18T10:00:00.000Z',
      resolvedAt: '2026-12-18T10:30:00.000Z',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/empty while status is Investigating/i);
  });

  test('GET /api/incidents filters by severity, status, service, and search safely', async () => {
    await Incident.insertMany([
      {
        title: 'Checkout 500 errors',
        service: 'payments-api',
        severity: 'SEV1',
        status: 'Investigating',
        startedAt: '2026-12-18T09:00:00.000Z',
      },
      {
        title: 'Slow webhook delivery',
        service: 'notifications',
        severity: 'SEV3',
        status: 'Resolved',
        startedAt: '2026-12-18T07:00:00.000Z',
        resolvedAt: '2026-12-18T07:30:00.000Z',
        rootCause: 'Queue concurrency capped too low',
      },
    ]);

    const sevRes = await request(app).get('/api/incidents?severity=SEV1&status=Investigating');
    expect(sevRes.status).toBe(200);
    expect(sevRes.body.incidents).toHaveLength(1);
    expect(sevRes.body.incidents[0].service).toBe('payments-api');

    const regexSafeRes = await request(app).get('/api/incidents?search=500%20[errors');
    expect(regexSafeRes.status).toBe(200);
    expect(regexSafeRes.body.incidents).toHaveLength(0);
  });

  test('POST /api/incidents/:id/timeline appends and sorts timeline entries', async () => {
    const created = await request(app).post('/api/incidents').send({
      title: 'Deploy regression',
      service: 'web-app',
      severity: 'SEV2',
      startedAt: '2026-12-18T10:00:00.000Z',
    });
    const id = created.body.incident._id;

    await request(app).post(`/api/incidents/${id}/timeline`).send({
      message: 'Rolled back release',
      time: '2026-12-18T10:25:00.000Z',
    });

    const res = await request(app).post(`/api/incidents/${id}/timeline`).send({
      message: 'Alert fired in Slack',
      time: '2026-12-18T10:05:00.000Z',
    });

    expect(res.status).toBe(201);
    expect(res.body.incident.timeline).toHaveLength(2);
    expect(res.body.incident.timeline[0].message).toBe('Alert fired in Slack');
    expect(res.body.incident.timeline[1].message).toBe('Rolled back release');
  });

  test('POST and PATCH action items add and toggle completion status', async () => {
    const created = await request(app).post('/api/incidents').send({
      title: 'Disk space alert on worker-03',
      service: 'worker-pool',
      severity: 'SEV3',
      startedAt: '2026-12-18T10:00:00.000Z',
    });
    const id = created.body.incident._id;

    const addRes = await request(app).post(`/api/incidents/${id}/actions`).send({
      task: 'Enable log rotation on /var/log/worker',
      owner: 'Dayanita',
    });

    expect(addRes.status).toBe(201);
    expect(addRes.body.actionItem.done).toBe(false);
    const actionId = addRes.body.actionItem._id;

    const patchRes = await request(app)
      .patch(`/api/incidents/${id}/actions/${actionId}`)
      .send({ done: true });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.actionItem.done).toBe(true);
  });

  test('DELETE /api/incidents/:id deletes incident and handles bad/missing IDs', async () => {
    const badId = await request(app).get('/api/incidents/not-a-valid-id');
    expect(badId.status).toBe(400);

    const created = await request(app).post('/api/incidents').send({
      title: 'Temp incident',
      service: 'sandbox',
      severity: 'SEV3',
      startedAt: '2026-12-18T10:00:00.000Z',
    });
    const id = created.body.incident._id;

    const delRes = await request(app).delete(`/api/incidents/${id}`);
    expect(delRes.status).toBe(200);

    const getAfterDel = await request(app).get(`/api/incidents/${id}`);
    expect(getAfterDel.status).toBe(404);
  });

  test('GET /api/stats returns correct aggregation counts and MTTR', async () => {
    await Incident.insertMany([
      {
        title: 'Outage A',
        service: 'payments-api',
        severity: 'SEV1',
        status: 'Resolved',
        startedAt: '2026-12-18T10:00:00.000Z',
        resolvedAt: '2026-12-18T10:30:00.000Z', // 30 min
        rootCause: 'Bad deploy',
        actionItems: [
          { task: 'Add canary', owner: 'A', done: false },
          { task: 'Add test', owner: 'B', done: true },
        ],
      },
      {
        title: 'Outage B',
        service: 'auth-service',
        severity: 'SEV2',
        status: 'Resolved',
        startedAt: '2026-12-18T12:00:00.000Z',
        resolvedAt: '2026-12-18T13:30:00.000Z', // 90 min
        rootCause: 'Cache expiry',
        actionItems: [{ task: 'Add jitter', owner: 'C', done: false }],
      },
      {
        title: 'Outage C',
        service: 'payments-api',
        severity: 'SEV1',
        status: 'Investigating',
        startedAt: '2026-12-18T14:00:00.000Z',
      },
    ]);

    const res = await request(app).get('/api/stats');

    expect(res.status).toBe(200);
    expect(res.body.totalIncidents).toBe(3);
    expect(res.body.investigatingCount).toBe(1);
    expect(res.body.resolvedCount).toBe(2);
    expect(res.body.mttrMinutes).toBe(60); // (30 + 90) / 2
    expect(res.body.bySeverity).toEqual({ SEV1: 2, SEV2: 1, SEV3: 0 });
    expect(res.body.totalActionItems).toBe(3);
    expect(res.body.openActionItems).toBe(2);
    expect(res.body.byService[0]).toEqual({
      service: 'payments-api',
      count: 2,
      openCount: 1,
    });
  });
});
