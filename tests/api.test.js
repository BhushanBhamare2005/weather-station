const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const app = require('../app');

let server;
let baseUrl;
let tempDir;

before(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'weather-station-'));
  process.env.REPORTS_FILE = path.join(tempDir, 'reports.json');
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await fs.rm(tempDir, { recursive: true, force: true });
  delete process.env.REPORTS_FILE;
});

function validReport(overrides = {}) {
  return {
    stationName: 'North Ridge', stationId: 'WX-014', city: 'Reykjavik', temperature: 8.5,
    humidity: 72, windSpeed: 14, pressure: 1008, rainfall: 1.2, condition: 'Cloudy',
    observationDate: '2026-12-05T10:00:00.000Z', notes: 'Routine observation', ...overrides
  };
}

test('creates a report, reads it, updates it, and deletes it', async () => {
  const createdResponse = await fetch(`${baseUrl}/api/reports`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(validReport()) });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  assert.ok(created.id);
  assert.equal((await (await fetch(`${baseUrl}/api/reports/${created.id}`)).json()).stationId, 'WX-014');

  const updatedResponse = await fetch(`${baseUrl}/api/reports/${created.id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(validReport({ temperature: 10 })) });
  assert.equal(updatedResponse.status, 200);
  assert.equal((await updatedResponse.json()).temperature, 10);

  const list = await (await fetch(`${baseUrl}/api/reports`)).json();
  assert.equal(list.count, 1);
  assert.equal((await fetch(`${baseUrl}/api/weather/history?city=Reyk`)).status, 200);

  assert.equal((await fetch(`${baseUrl}/api/reports/${created.id}`, { method: 'DELETE' })).status, 204);
  assert.equal((await fetch(`${baseUrl}/api/reports/${created.id}`)).status, 404);
});

test('rejects missing fields and out-of-range values with useful validation errors', async () => {
  for (const payload of [{}, validReport({ humidity: 101 }), validReport({ temperature: 99 }), validReport({ stationId: '' })]) {
    const response = await fetch(`${baseUrl}/api/reports`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    assert.equal(response.status, 400);
    assert.ok((await response.json()).details.length > 0);
  }
});

test('serves the dashboard and returns a JSON 404 for unknown routes', async () => {
  assert.equal((await fetch(`${baseUrl}/dashboard`)).status, 200);
  const response = await fetch(`${baseUrl}/api/no-such-route`);
  assert.equal(response.status, 404);
  assert.match((await response.json()).error, /Route not found/);
});

test('returns clearly identified demo weather when the upstream API is unavailable', async (t) => {
  const originalFetch = global.fetch;
  t.mock.method(global, 'fetch', async (url, options) => {
    if (String(url).includes('open-meteo.com')) throw new Error('offline');
    return originalFetch(url, options);
  });
  const response = await fetch(`${baseUrl}/api/weather/current?city=Somewhere`);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.source, 'demo');
  assert.match(result.notice, /demo conditions/);
});