/* =========================================================
   PowerGrid - Authentication & Role Routing
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  const tabLogin = document.getElementById('tabLogin');
  const tabRegister = document.getElementById('tabRegister');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const authAlert = document.getElementById('authAlert');
  const loginEmail = document.getElementById('loginEmail');
  const loginPassword = document.getElementById('loginPassword');

  function showAlert(msg, type = 'danger') {
    authAlert.className = `alert alert-${type} py-2 small`;
    authAlert.textContent = msg;
    authAlert.classList.remove('d-none');
  }

  function clearAlert() {
    authAlert.classList.add('d-none');
  }

  function setFormLoading(form, loading, label) {
    const button = form.querySelector('[type="submit"]');
    if (!button.dataset.idleContent) button.dataset.idleContent = button.innerHTML;
    button.disabled = loading;
    form.setAttribute('aria-busy', String(loading));
    button.innerHTML = loading
      ? `<span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>${label}`
      : button.dataset.idleContent;
  }

  function switchTab(mode) {
    clearAlert();
    if (mode === 'register') {
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      tabRegister.setAttribute('aria-selected', 'true');
      tabRegister.setAttribute('tabindex', '0');
      tabLogin.setAttribute('aria-selected', 'false');
      tabLogin.setAttribute('tabindex', '-1');
      registerForm.classList.remove('d-none');
      loginForm.classList.add('d-none');
    } else {
      tabLogin.classList.add('active');
      tabRegister.classList.remove('active');
      tabLogin.setAttribute('aria-selected', 'true');
      tabLogin.setAttribute('tabindex', '0');
      tabRegister.setAttribute('aria-selected', 'false');
      tabRegister.setAttribute('tabindex', '-1');
      loginForm.classList.remove('d-none');
      registerForm.classList.add('d-none');
    }
  }

  tabLogin.addEventListener('click', () => switchTab('login'));
  tabRegister.addEventListener('click', () => switchTab('register'));
  [tabLogin, tabRegister].forEach((tab, index, tabs) => {
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const nextIndex = event.key === 'Home' ? 0 :
        event.key === 'End' ? tabs.length - 1 :
        (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[nextIndex].focus();
      switchTab(nextIndex === 0 ? 'login' : 'register');
    });
  });

  // URL parameter support
  const params = new URLSearchParams(window.location.search);
  if (params.get('mode') === 'register') switchTab('register');

  document.querySelectorAll('input[name="loginRole"]').forEach(radio => {
    radio.addEventListener('change', clearAlert);
  });

  document.getElementById('forgotPassLink').addEventListener('click', (e) => {
    e.preventDefault();
    showAlert('Password reset is not available yet. Please contact PowerGrid support.', 'info');
  });

  // Login submit
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert();

    const role = document.querySelector('input[name="loginRole"]:checked').value;
    const email = loginEmail.value.trim().toLowerCase();
    const password = loginPassword.value;

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!emailValid) {
      showAlert('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      showAlert('Password must be at least 8 characters long.');
      return;
    }

    setFormLoading(loginForm, true, 'Signing in…');
    try {
      const result = await PG_API.request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, role })
      });
      const destination = PG_API.dashboardPath(result.user?.role);
      if (!destination) throw new Error('The server returned an unsupported account role.');
      PG_API.setSession(result.token, result.user, document.getElementById('rememberMe').checked);
      loginPassword.value = '';
      showAlert(`Welcome back, ${result.user.name}! Redirecting...`, 'success');
      setTimeout(() => {
        window.location.href = destination;
      }, 600);
    } catch (error) {
      showAlert(error.message);
    } finally {
      setFormLoading(loginForm, false);
    }
  });

  // Register submit
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert();

    const name = document.getElementById('regName').value.trim();
    const phone = document.getElementById('regPhone').value.trim();
    const email = document.getElementById('regEmail').value.trim().toLowerCase();
    const area = document.getElementById('regArea').value;
    const type = document.getElementById('regType').value;
    const password = document.getElementById('regPassword').value;
    const confirm = document.getElementById('regConfirm').value;

    if (!name || !phone || !email) {
      showAlert('Please fill in all required fields.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAlert('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      showAlert('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      showAlert('Passwords do not match.');
      return;
    }

    setFormLoading(registerForm, true, 'Creating account…');
    try {
      const result = await PG_API.request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, phone, email, area, type, password })
      });
      const destination = PG_API.dashboardPath(result.user?.role);
      if (destination !== 'customer-dashboard.html') {
        throw new Error('The server returned an unsupported account role.');
      }
      PG_API.setSession(result.token, result.user);
      document.getElementById('regPassword').value = '';
      document.getElementById('regConfirm').value = '';
      showAlert('Account created successfully! Redirecting to your dashboard...', 'success');
      setTimeout(() => {
        window.location.href = destination;
      }, 700);
    } catch (error) {
      showAlert(error.message);
    } finally {
      setFormLoading(registerForm, false);
    }
  });
});
