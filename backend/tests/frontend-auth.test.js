const fs = require('fs');
const path = require('path');
const vm = require('vm');

const frontendRoot = path.resolve(__dirname, '../../frontend/assets/js');
const apiSource = fs.readFileSync(path.join(frontendRoot, 'api.js'), 'utf8');
const dashboardSource = fs.readFileSync(path.join(frontendRoot, 'dashboard.js'), 'utf8');

class MemoryStorage {
  constructor() {
    this.values = new Map();
  }

  getItem(key) {
    return this.values.has(key) ? this.values.get(key) : null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }

  removeItem(key) {
    this.values.delete(key);
  }
}

function makeToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload))
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `header.${encoded}.signature`;
}

function createApi({ localStorage = new MemoryStorage(), sessionStorage = new MemoryStorage(), fetch } = {}) {
  const location = { replace: jest.fn(), href: '' };
  const context = {
    window: { PG_API_BASE_URL: 'http://localhost:3000/api/v1', location },
    localStorage,
    sessionStorage,
    fetch: fetch || jest.fn(),
    atob: value => Buffer.from(value, 'base64').toString('binary'),
    Date,
    JSON,
    Number,
    Math,
    Error,
    Promise,
    Map,
    document: {
      addEventListener: jest.fn(),
      getElementById: jest.fn()
    }
  };
  vm.runInNewContext(`${apiSource}\nglobalThis.__PG_API__ = PG_API;`, context);
  return { api: context.__PG_API__, location, localStorage, sessionStorage, context };
}

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  };
}

describe('frontend JWT session handling', () => {
  const user = { id: 'user-1', email: 'customer@example.com', role: 'customer', name: 'Customer' };
  const claims = { sub: user.id, email: user.email, role: user.role };

  test('validates a saved JWT against /auth/me after a page refresh', async () => {
    const localStorage = new MemoryStorage();
    const sessionStorage = new MemoryStorage();
    const token = makeToken({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 });
    const firstLoad = createApi({ localStorage, sessionStorage });
    firstLoad.api.setSession(token, user);

    const fetch = jest.fn().mockResolvedValue(jsonResponse(200, { user: claims }));
    const refreshedPage = createApi({ localStorage, sessionStorage, fetch });
    await expect(refreshedPage.api.requireRoles(['customer'])).resolves.toEqual(user);
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:3000/api/v1/auth/me',
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: `Bearer ${token}` }) })
    );
    expect(refreshedPage.location.replace).not.toHaveBeenCalled();
  });

  test('prevents direct dashboard access without a token', async () => {
    const { api, location } = createApi();
    await expect(api.requireRoles(['customer'])).resolves.toBeNull();
    expect(location.replace).toHaveBeenCalledWith('auth.html?mode=login');
  });

  test('clears expired tokens before redirecting to login', async () => {
    const { api, location, localStorage } = createApi();
    api.setSession(makeToken({ ...claims, exp: 1 }), user);

    await expect(api.requireRoles(['customer'])).resolves.toBeNull();
    expect(localStorage.getItem(api.tokenKey)).toBeNull();
    expect(location.replace).toHaveBeenCalledWith('auth.html?mode=login');
  });

  test('clears a server-rejected token and redirects to login', async () => {
    const token = makeToken({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 });
    const fetch = jest.fn().mockResolvedValue(jsonResponse(401, {
      error: { code: 'INVALID_TOKEN', message: 'Invalid token' }
    }));
    const { api, location, localStorage } = createApi({ fetch });
    api.setSession(token, user);

    await expect(api.requireRoles(['customer'])).resolves.toBeNull();
    expect(localStorage.getItem(api.tokenKey)).toBeNull();
    expect(location.replace).toHaveBeenCalledWith('auth.html?mode=login');
  });

  test('rejects saved user details that do not match the verified JWT claims', async () => {
    const token = makeToken({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 });
    const fetch = jest.fn().mockResolvedValue(jsonResponse(200, {
      user: { ...claims, sub: 'different-user' }
    }));
    const { api, location, localStorage } = createApi({ fetch });
    api.setSession(token, user);

    await expect(api.requireRoles(['customer'])).resolves.toBeNull();
    expect(localStorage.getItem(api.tokenKey)).toBeNull();
    expect(location.replace).toHaveBeenCalledWith('auth.html?mode=login');
  });

  test('redirects authenticated users to the dashboard for their role', async () => {
    const token = makeToken({ ...claims, exp: Math.floor(Date.now() / 1000) + 3600 });
    const fetch = jest.fn().mockResolvedValue(jsonResponse(200, { user: claims }));
    const { api, location } = createApi({ fetch });
    api.setSession(token, user);

    await expect(api.requireRoles(['admin', 'officer'])).resolves.toBeNull();
    expect(location.replace).toHaveBeenCalledWith('customer-dashboard.html');
  });

  test('logout clears both browser storage locations', () => {
    const { api, location, localStorage, sessionStorage } = createApi();
    api.setSession('remembered-token', user);
    api.setSession('tab-token', user, false);

    api.logout();

    expect(localStorage.getItem(api.tokenKey)).toBeNull();
    expect(sessionStorage.getItem(api.tokenKey)).toBeNull();
    expect(location.replace).toHaveBeenCalledWith('auth.html?mode=login');
  });

  test('removes old duplicate sessions and plaintext demo-user storage', () => {
    const localStorage = new MemoryStorage();
    localStorage.setItem('pg_session_v1', 'legacy-session');
    localStorage.setItem('pg_users_v1', 'legacy-user-data');

    createApi({ localStorage });

    expect(localStorage.getItem('pg_session_v1')).toBeNull();
    expect(localStorage.getItem('pg_users_v1')).toBeNull();
  });

  test.each([
    ['customer.js', 'customer'],
    ['admin.js', 'admin']
  ])('direct %s access is stopped before dashboard initialization without a session', async (script, role) => {
    const localStorage = new MemoryStorage();
    const sessionStorage = new MemoryStorage();
    const location = { replace: jest.fn(), href: '' };
    const readyHandlers = [];
    const elements = new Map();
    for (const id of ['dashboardAuthGate', 'dashboardAuthMessage', 'dashboardAuthRetry', 'dashboardAuthSignIn', 'dashboardShell']) {
      elements.set(id, {
        classList: { add: jest.fn(), remove: jest.fn() },
        addEventListener: jest.fn(),
        textContent: '',
        disabled: false
      });
    }
    const context = {
      window: { PG_API_BASE_URL: 'http://localhost:3000/api/v1', location },
      localStorage,
      sessionStorage,
      fetch: jest.fn(),
      atob: value => Buffer.from(value, 'base64').toString('binary'),
      Date,
      JSON,
      Number,
      Math,
      Error,
      Promise,
      Map,
      document: {
        addEventListener: (_event, handler) => readyHandlers.push(handler),
        getElementById: id => elements.get(id)
      }
    };
    const dashboardScript = fs.readFileSync(path.join(frontendRoot, script), 'utf8');
    vm.runInNewContext(
      `${apiSource}\n${dashboardSource}\n${dashboardScript}\nglobalThis.__PG_API__ = PG_API;`,
      context
    );

    await readyHandlers[0]();

    expect(location.replace).toHaveBeenCalledWith('auth.html?mode=login');
    expect(elements.get('dashboardShell').classList.remove).not.toHaveBeenCalled();
  });
});
