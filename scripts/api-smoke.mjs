const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');

const cookieJar = new Map();

function storeCookies(res) {
  const setCookies = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [];
  for (const header of setCookies) {
    const [pair] = header.split(';');
    const eqIndex = pair.indexOf('=');
    if (eqIndex === -1) continue;
    const name = pair.slice(0, eqIndex).trim();
    const value = pair.slice(eqIndex + 1).trim();
    if (!value) {
      cookieJar.delete(name);
    } else {
      cookieJar.set(name, value);
    }
  }
}

function cookieHeader() {
  if (cookieJar.size === 0) return '';
  return [...cookieJar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

async function call(method, path, body) {
  const headers = {};
  const cookie = cookieHeader();
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  storeCookies(res);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

let failures = 0;
function check(label, condition, status, detail = '') {
  if (condition) {
    console.log(`PASS [${status}] ${label}`);
  } else {
    failures += 1;
    console.error(`FAIL [${status}] ${label}${detail ? ` -> ${detail}` : ''}`);
  }
}

const uniqueEmail = `smoke_${Date.now()}@example.com`;
const password = 'Password123!';

console.log(`Running Archify API smoke test against ${BASE_URL}`);

const reg = await call('POST', '/api/auth/register', {
  name: 'Smoke Tester',
  email: uniqueEmail,
  password
});
check('Register unique user', reg.status === 201 && cookieJar.has('archify_session'), reg.status, JSON.stringify(reg.json));

const session = await call('GET', '/api/auth/session');
check('Check /api/auth/session', session.status === 200 && session.json?.authenticated === true, session.status);

const created = await call('POST', '/api/architectures', {
  name: 'Smoke Test Architecture',
  description: 'Client -> LB -> App -> Redis -> DB',
  nodes: [
    { id: 'c1', position: { x: 0, y: 100 }, data: { label: 'Client', type: 'client' } },
    { id: 'lb1', position: { x: 180, y: 100 }, data: { label: 'LB', type: 'loadBalancer' } },
    { id: 'app1', position: { x: 360, y: 100 }, data: { label: 'App', type: 'appServer' } },
    { id: 'r1', position: { x: 540, y: 20 }, data: { label: 'Redis', type: 'redis' } },
    { id: 'db1', position: { x: 540, y: 180 }, data: { label: 'DB', type: 'database' } }
  ],
  edges: [
    { id: 'e1', source: 'c1', target: 'lb1' },
    { id: 'e2', source: 'lb1', target: 'app1' },
    { id: 'e3', source: 'app1', target: 'r1' },
    { id: 'e4', source: 'app1', target: 'db1' }
  ]
});
const archId = created.json?.architecture?._id;
check('Create valid architecture', created.status === 201 && Boolean(archId), created.status, JSON.stringify(created.json));

const validated = await call('POST', `/api/architectures/${archId}/validate`);
check('Validate architecture', validated.status === 200 && validated.json?.valid === true, validated.status, JSON.stringify(validated.json));

const sim = await call('POST', '/api/simulations', {
  architectureId: archId,
  incomingRps: 2000,
  durationSeconds: 60,
  serverCapacityRps: 1000,
  serverInstances: 2,
  databaseCapacityQps: 1500,
  cacheHitRatePercent: 80,
  queriesPerRequest: 1
});
check('Run simulation', sim.status === 201 && sim.json?.run?.results?.throughputRps === 2000, sim.status, JSON.stringify(sim.json));

const runs = await call('GET', `/api/simulations?architectureId=${archId}`);
check('List simulation runs', runs.status === 200 && runs.json?.runs?.length === 1, runs.status);

const analyzed = await call('POST', `/api/architectures/${archId}/analyze`);
check('Run analyzer', analyzed.status === 201 && Array.isArray(analyzed.json?.findings) && analyzed.json.findings.length > 0, analyzed.status, JSON.stringify(analyzed.json));

const history = await call('GET', `/api/architectures/${archId}/analysis/history`);
check('Read analysis history', history.status === 200 && Array.isArray(history.json) && history.json.length === 1, history.status);

const summary = await call('GET', '/api/dashboard/summary');
check('Read dashboard summary', summary.status === 200 && summary.json?.summary?.architectureCount >= 1, summary.status);

const prefs = await call('PATCH', '/api/auth/preferences', { theme: 'dark', defaultSimulationRps: 3000 });
check('Patch preferences', prefs.status === 200 && prefs.json?.preferences?.theme === 'dark', prefs.status);

// Logout-then-reuse check
const savedCookieBeforeLogout = cookieHeader;
const logoutRes = await call('POST', '/api/auth/logout');
check('Logout', logoutRes.status === 200, logoutRes.status);

cookieHeader = savedCookieBeforeLogout;
const reuseAfterLogout = await call('GET', '/api/architectures');
check('Confirm old cookie rejected after logout', reuseAfterLogout.status === 401, reuseAfterLogout.status);

const sessionAfterLogout = await call('GET', '/api/auth/session');
check('Confirm /api/auth/session reports unauthenticated after logout', sessionAfterLogout.status === 200 && sessionAfterLogout.json?.authenticated === false, sessionAfterLogout.status);

// Log back in to continue cleanup
const relogin = await call('POST', '/api/auth/login', { email: uniqueEmail, password });
check('Log back in after logout', relogin.status === 200, relogin.status);

const delArch = await call('DELETE', `/api/architectures/${archId}`);
check('Delete architecture', delArch.status === 200, delArch.status);

const runsAfterDel = await call('GET', `/api/simulations?architectureId=${archId}`);
check('Confirm simulation runs cascade-deleted', runsAfterDel.status === 200 && runsAfterDel.json?.runs?.length === 0, runsAfterDel.status);

const cookieBeforeDelete = cookieHeader;
const delAcct = await call('DELETE', '/api/auth/account', { password });
check('Delete account', delAcct.status === 200, delAcct.status);

cookieHeader = cookieBeforeDelete;
const reuseAfterDelete = await call('GET', '/api/architectures');
check('Confirm old cookie rejected after account deletion', reuseAfterDelete.status === 401, reuseAfterDelete.status);

const loginAfterDel = await call('POST', '/api/auth/login', { email: uniqueEmail, password });
check('Confirm login fails after account deletion', loginAfterDel.status === 401, loginAfterDel.status);

if (failures > 0) {
  console.error(`\nSmoke test finished with ${failures} failure(s).`);
  process.exit(1);
}
console.log('\nAll 19 smoke checks PASSED.');
