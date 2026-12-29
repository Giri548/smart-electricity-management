/* =========================================================
   PowerGrid - Shared Dashboard Utilities
   ========================================================= */

function pgFormatCurrency(val) {
  return '$' + Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function pgInitSidebar() {
  const sidebar = document.getElementById('pgSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const toggleBtn = document.getElementById('sidebarToggle');

  if (toggleBtn && sidebar && backdrop) {
    const closeSidebar = () => {
      sidebar.classList.remove('show');
      backdrop.classList.remove('show');
      toggleBtn.setAttribute('aria-expanded', 'false');
    };
    toggleBtn.addEventListener('click', () => {
      const willOpen = !sidebar.classList.contains('show');
      sidebar.classList.toggle('show');
      backdrop.classList.toggle('show');
      toggleBtn.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) {
        const firstLink = sidebar.querySelector('.pg-sidebar-link');
        if (firstLink) firstLink.focus();
      }
    });
    backdrop.addEventListener('click', closeSidebar);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && sidebar.classList.contains('show')) {
        closeSidebar();
        toggleBtn.focus();
      }
    });
  }

  // View switching
  const links = document.querySelectorAll('[data-view-target]');
  links.forEach(link => {
    link.addEventListener('click', () => {
      const targetId = link.getAttribute('data-view-target');
      document.querySelectorAll('.dashboard-view').forEach(v => v.classList.remove('active'));
      const targetEl = document.getElementById(targetId);
      if (targetEl) targetEl.classList.add('active');

      document.querySelectorAll('.pg-sidebar-link').forEach(l => l.classList.remove('active'));
      link.classList.add('active');

      const pageTitle = document.getElementById('topbarPageTitle');
      if (pageTitle && link.dataset.title) pageTitle.textContent = link.dataset.title;

      if (window.innerWidth < 992 && sidebar && backdrop) {
        sidebar.classList.remove('show');
        backdrop.classList.remove('show');
      }
    });
  });

  // Logout
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      PG_API.logout();
    });
  }
}

async function pgAuthenticateDashboard(allowedRoles) {
  const gate = document.getElementById('dashboardAuthGate');
  const message = document.getElementById('dashboardAuthMessage');
  const retryButton = document.getElementById('dashboardAuthRetry');
  const signInLink = document.getElementById('dashboardAuthSignIn');
  const dashboard = document.getElementById('dashboardShell');

  async function verifySession() {
    retryButton.disabled = true;
    retryButton.classList.add('d-none');
    signInLink.classList.add('d-none');
    message.textContent = 'Verifying your session...';

    try {
      const session = await PG_API.requireRoles(allowedRoles);
      if (!session) return null;
      gate.classList.add('d-none');
      dashboard.classList.remove('d-none');
      return session;
    } catch (error) {
      message.textContent = `${error.message} Please retry or sign in again.`;
      retryButton.classList.remove('d-none');
      signInLink.classList.remove('d-none');
      return null;
    } finally {
      retryButton.disabled = false;
    }
  }

  retryButton.addEventListener('click', verifySession);
  return verifySession();
}

function pgToast(message, type = 'success') {
  let container = document.getElementById('pgToastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'pgToastContainer';
    container.className = 'pg-toast-container';
    document.body.appendChild(container);
  }
  const colorMap = { success: 'bg-success', danger: 'bg-danger', warning: 'bg-warning text-dark', info: 'bg-primary' };
  const toast = document.createElement('div');
  toast.className = `toast align-items-center text-white ${colorMap[type] || 'bg-primary'} border-0 show mb-2 shadow`;
  toast.innerHTML = `
    <div class="d-flex">
      <div class="toast-body fw-medium">${message}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" aria-label="Close"></button>
    </div>`;
  container.appendChild(toast);
  toast.querySelector('.btn-close').addEventListener('click', () => toast.remove());
  setTimeout(() => toast.remove(), 3500);
}
