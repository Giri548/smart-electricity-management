const PG_API = {
  baseUrl: window.PG_API_BASE_URL || 'http://localhost:3000/api/v1',
  tokenKey: 'pg_api_token',
  userKey: 'pg_api_user',

  getToken() {
    return localStorage.getItem(this.tokenKey);
  },

  getUser() {
    try {
      return JSON.parse(localStorage.getItem(this.userKey));
    } catch {
      return null;
    }
  },

  isExpired(token) {
    try {
      const payload = JSON.parse(atob(String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return !payload.exp || payload.exp * 1000 <= Date.now();
    } catch {
      return true;
    }
  },

  setSession(token, user) {
    localStorage.setItem(this.tokenKey, token);
    localStorage.setItem(this.userKey, JSON.stringify(user));
  },

  clearSession() {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
  },

  async request(path, options = {}) {
    const token = this.getToken();
    if (token && this.isExpired(token)) {
      this.clearSession();
    }

    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    const activeToken = this.getToken();
    if (activeToken) headers.Authorization = `Bearer ${activeToken}`;

    let response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, { ...options, headers });
    } catch {
      throw new Error('Unable to reach the PowerGrid server.');
    }

    const body = await response.json().catch(() => ({}));
    if (response.status === 401) {
      this.clearSession();
    }
    if (!response.ok) {
      throw new Error(body.error?.message || 'The request could not be completed.');
    }
    return body;
  },

  requireRoles(allowedRoles) {
    const token = this.getToken();
    const user = this.getUser();
    if (!token || this.isExpired(token) || !user || !allowedRoles.includes(user.role)) {
      this.clearSession();
      window.location.href = 'auth.html?mode=login';
      return null;
    }
    return user;
  }
};
