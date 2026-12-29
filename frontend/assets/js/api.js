const PG_API = {
  baseUrl: window.PG_API_BASE_URL || 'http://localhost:3000/api/v1',
  tokenKey: 'pg_api_token',
  userKey: 'pg_api_user',
  roles: ['customer', 'admin', 'officer'],

  getToken() {
    return sessionStorage.getItem(this.tokenKey) || localStorage.getItem(this.tokenKey);
  },

  getUser() {
    try {
      const savedUser = sessionStorage.getItem(this.userKey) || localStorage.getItem(this.userKey);
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  },

  isExpired(token) {
    try {
      const parts = String(token).split('.');
      if (parts.length !== 3) return true;

      const encodedPayload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payloadText = atob(encodedPayload.padEnd(Math.ceil(encodedPayload.length / 4) * 4, '='));
      const payload = JSON.parse(payloadText);
      return !Number.isFinite(payload.exp) || payload.exp * 1000 <= Date.now();
    } catch {
      return true;
    }
  },

  setSession(token, user, rememberMe = true) {
    if (typeof token !== 'string' || !token || !user || !user.id ||
        !this.roles.includes(user.role) || !user.email) {
      throw new Error('The server returned an invalid session.');
    }

    this.clearSession();
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem(this.tokenKey, token);
    storage.setItem(this.userKey, JSON.stringify(user));
  },

  clearSession() {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    sessionStorage.removeItem(this.tokenKey);
    sessionStorage.removeItem(this.userKey);
  },

  dashboardPath(role) {
    if (role === 'customer') return 'customer-dashboard.html';
    if (role === 'admin' || role === 'officer') return 'admin-dashboard.html';
    return null;
  },

  redirectToLogin() {
    window.location.replace('auth.html?mode=login');
  },

  async requireRoles(allowedRoles) {
    const token = this.getToken();
    if (!token || this.isExpired(token)) {
      this.clearSession();
      this.redirectToLogin();
      return null;
    }

    let verifiedUser;
    try {
      const response = await this.request('/auth/me');
      const savedUser = this.getUser();
      const claims = response.user;
      if (!savedUser || !claims || savedUser.id !== claims.sub ||
          savedUser.email !== claims.email || savedUser.role !== claims.role) {
        this.clearSession();
        this.redirectToLogin();
        return null;
      }
      verifiedUser = savedUser;
    } catch (error) {
      if (error.status === 401) {
        this.clearSession();
        this.redirectToLogin();
        return null;
      }
      throw error;
    }

    if (!allowedRoles.includes(verifiedUser.role)) {
      const destination = this.dashboardPath(verifiedUser.role);
      if (destination) {
        window.location.replace(destination);
      } else {
        this.clearSession();
        this.redirectToLogin();
      }
      return null;
    }
    return verifiedUser;
  },

  logout() {
    this.clearSession();
    this.redirectToLogin();
  },

  async request(path, options = {}) {
    const token = this.getToken();
    if (token && this.isExpired(token)) {
      this.clearSession();
    }

    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    const activeToken = this.getToken();
    if (activeToken) headers.Authorization = `Bearer ${activeToken}`;

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutId = controller
      ? window.setTimeout(() => controller.abort(), 15000)
      : null;
    let response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...options,
        headers,
        ...(controller ? { signal: options.signal || controller.signal } : {})
      });
    } catch (error) {
      if (error && error.name === 'AbortError') {
        throw new Error('The PowerGrid server took too long to respond. Please try again.');
      }
      throw new Error('Unable to reach the PowerGrid server.');
    } finally {
      if (timeoutId !== null && typeof clearTimeout === 'function') clearTimeout(timeoutId);
    }

    const body = await response.json().catch(() => ({}));
    if (response.status === 401) {
      this.clearSession();
    }
    if (!response.ok) {
      const error = new Error(body.error?.message || 'The request could not be completed.');
      error.status = response.status;
      throw error;
    }
    return body;
  }
};

localStorage.removeItem('pg_session_v1');
localStorage.removeItem('pg_users_v1');
