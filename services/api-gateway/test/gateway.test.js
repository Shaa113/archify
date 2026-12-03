import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';

const JWT_SECRET = 'gateway_test_jwt_secret_123456';
const INTERNAL_KEY = 'gateway_test_internal_key_123456';

let capturedHeaders = null;
let capturedUrl = null;
let mockMode = 'ok';
let mockDownstreamServer;
let gatewayServer;
let gatewayBaseUrl;
let mockPort;

await new Promise((resolve) => {
  mockDownstreamServer = http.createServer((req, res) => {
    capturedHeaders = req.headers;
    capturedUrl = req.url;
    if (mockMode === 'hang') {
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ status: 'success', url: req.url }));
  });
  mockDownstreamServer.listen(0, '127.0.0.1', resolve);
});

mockPort = mockDownstreamServer.address().port;

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = JWT_SECRET;
process.env.INTERNAL_API_KEY = INTERNAL_KEY;
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.IDENTITY_SERVICE_URL = `http://127.0.0.1:${mockPort}`;
process.env.ARCHITECTURE_SERVICE_URL = `http://127.0.0.1:${mockPort}`;
process.env.SIMULATION_SERVICE_URL = `http://127.0.0.1:${mockPort}`;

const { app } = await import('../src/app.js');
const { forwardRequest } = await import('../src/proxy/forwardRequest.js');

before(async () => {
  await new Promise((resolve) => {
    gatewayServer = app.listen(0, '127.0.0.1', resolve);
  });
  gatewayBaseUrl = `http://127.0.0.1:${gatewayServer.address().port}`;
});

beforeEach(() => {
  capturedHeaders = null;
  capturedUrl = null;
  mockMode = 'ok';
});

after(async () => {
  await new Promise((resolve) => gatewayServer.close(resolve));
  await new Promise((resolve) => mockDownstreamServer.close(resolve));
});

test('strips spoofed X-User-Id, injects verified userId and x-internal-key', async () => {
  const token = jwt.sign({ userId: 'user-verified-123', jti: 'jti-valid-1' }, JWT_SECRET, { expiresIn: '1h' });
  const res = await fetch(`${gatewayBaseUrl}/api/architectures`, {
    headers: {
      Cookie: `archify_session=${token}`,
      'X-User-Id': 'attacker-spoofed-id'
    }
  });
  assert.equal(res.status, 200);
  assert.equal(capturedUrl, '/api/architectures');
  assert.equal(capturedHeaders['x-user-id'], 'user-verified-123');
  assert.equal(capturedHeaders['x-internal-key'], INTERNAL_KEY);
});

test('ip-check reports Express proxy-resolved IP and forwarding headers', async () => {
  const res = await fetch(`${gatewayBaseUrl}/api/ip-check`, {
    headers: {
      'X-Forwarded-For': '198.51.100.10, 10.0.0.2'
    }
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.xff, '198.51.100.10, 10.0.0.2');
  assert.equal(Array.isArray(body.ips), true);
  assert.ok(typeof body.ip === 'string');
});

test('returns 401 when token is missing, invalid, missing jti, or expired on protected routes', async () => {
  const missing = await fetch(`${gatewayBaseUrl}/api/architectures`);
  assert.equal(missing.status, 401);

  const invalid = await fetch(`${gatewayBaseUrl}/api/architectures`, {
    headers: { Cookie: 'archify_session=not-a-jwt' }
  });
  assert.equal(invalid.status, 401);

  const noJtiToken = jwt.sign({ userId: 'u1' }, JWT_SECRET, { expiresIn: '1h' });
  const noJti = await fetch(`${gatewayBaseUrl}/api/architectures`, {
    headers: { Cookie: `archify_session=${noJtiToken}` }
  });
  assert.equal(noJti.status, 401);

  const expiredToken = jwt.sign({ userId: 'u1', jti: 'jti-exp-1' }, JWT_SECRET, { expiresIn: -10 });
  const expired = await fetch(`${gatewayBaseUrl}/api/architectures`, {
    headers: { Cookie: `archify_session=${expiredToken}` }
  });
  assert.equal(expired.status, 401);
});

test('allows public paths without a token while still stripping spoofed X-User-Id', async () => {
  const res = await fetch(`${gatewayBaseUrl}/api/auth/session`, {
    headers: { 'X-User-Id': 'spoofed-public-id' }
  });
  assert.equal(res.status, 200);
  assert.equal(capturedHeaders['x-user-id'], undefined);
  assert.equal(capturedHeaders['x-internal-key'], INTERNAL_KEY);
});

test('returns 503 when downstream is unreachable and 504 on downstream timeout', async () => {
  // Timeout check using forwardRequest with short timeout
  const timeoutApp = (await import('express')).default();
  timeoutApp.get('/slow', (req, res) => {
    req.id = 'req-timeout-test';
    return forwardRequest(req, res, `http://127.0.0.1:${mockPort}`, 50);
  });
  const timeoutServer = await new Promise((resolve) => {
    const srv = timeoutApp.listen(0, '127.0.0.1', () => resolve(srv));
  });
  try {
    mockMode = 'hang';
    const timeoutRes = await fetch(`http://127.0.0.1:${timeoutServer.address().port}/slow`);
    assert.equal(timeoutRes.status, 504);
    const timeoutBody = await timeoutRes.json();
    assert.equal(timeoutBody.code, 'GATEWAY_TIMEOUT');
  } finally {
    await new Promise((resolve) => timeoutServer.close(resolve));
  }

  // Unreachable downstream check
  const downServer = http.createServer();
  await new Promise((resolve) => downServer.listen(0, '127.0.0.1', resolve));
  const closedPort = downServer.address().port;
  await new Promise((resolve) => downServer.close(resolve));

  const unreachableApp = (await import('express')).default();
  unreachableApp.get('/down', (req, res) => {
    req.id = 'req-down-test';
    return forwardRequest(req, res, `http://127.0.0.1:${closedPort}`, 500);
  });
  const unreachableServer = await new Promise((resolve) => {
    const srv = unreachableApp.listen(0, '127.0.0.1', () => resolve(srv));
  });
  try {
    const downRes = await fetch(`http://127.0.0.1:${unreachableServer.address().port}/down`);
    assert.equal(downRes.status, 503);
    const downBody = await downRes.json();
    assert.equal(downBody.code, 'SERVICE_UNAVAILABLE');
  } finally {
    await new Promise((resolve) => unreachableServer.close(resolve));
  }
});
