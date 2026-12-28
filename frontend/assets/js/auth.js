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

  function switchTab(mode) {
    clearAlert();
    if (mode === 'register') {
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      registerForm.classList.remove('d-none');
      loginForm.classList.add('d-none');
    } else {
      tabLogin.classList.add('active');
      tabRegister.classList.remove('active');
      loginForm.classList.remove('d-none');
      registerForm.classList.add('d-none');
    }
  }

  tabLogin.addEventListener('click', () => switchTab('login'));
  tabRegister.addEventListener('click', () => switchTab('register'));

  // URL parameter support
  const params = new URLSearchParams(window.location.search);
  if (params.get('mode') === 'register') switchTab('register');

  // Auto-fill demo email on role switch
  document.querySelectorAll('input[name="loginRole"]').forEach(radio => {
    radio.addEventListener('change', () => {
      if (radio.value === 'customer') loginEmail.value = 'customer@powergrid.com';
      if (radio.value === 'admin') loginEmail.value = 'admin@powergrid.com';
      if (radio.value === 'officer') loginEmail.value = 'officer@powergrid.com';
      loginPassword.value = 'password123';
      clearAlert();
    });
  });

  document.getElementById('forgotPassLink').addEventListener('click', (e) => {
    e.preventDefault();
    showAlert('Demo Mode: Use password "password123" for all sample accounts.', 'info');
  });

  // Login submit
  loginForm.addEventListener('submit', (e) => {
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
    if (password.length < 6) {
      showAlert('Password must be at least 6 characters long.');
      return;
    }

    const users = pgGet(PG_KEYS.USERS);
    const user = users.find(u => u.email.toLowerCase() === email && u.password === password && u.role === role);

    if (!user) {
      showAlert(`Invalid ${role} credentials. Please check the demo accounts on the left.`);
      return;
    }

    pgSetSession({
      email: user.email,
      name: user.name,
      role: user.role,
      customerId: user.customerId || null,
      employeeId: user.employeeId || null
    });

    showAlert(`Welcome back, ${user.name}! Redirecting...`, 'success');
    setTimeout(() => {
      if (user.role === 'customer') {
        window.location.href = 'customer-dashboard.html';
      } else {
        window.location.href = 'admin-dashboard.html';
      }
    }, 600);
  });

  // Register submit
  registerForm.addEventListener('submit', (e) => {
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
    if (password.length < 6) {
      showAlert('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      showAlert('Passwords do not match.');
      return;
    }

    const users = pgGet(PG_KEYS.USERS);
    if (users.some(u => u.email.toLowerCase() === email)) {
      showAlert('An account with this email already exists.');
      return;
    }

    const customers = pgGet(PG_KEYS.CUSTOMERS);
    const newId = 'CUST-' + (1000 + customers.length + 1);
    const meterNo = 'MTR-' + Math.floor(450000 + Math.random() * 49999);

    customers.push({
      id: newId,
      name,
      email,
      phone,
      meterNo,
      area,
      type,
      status: 'Active',
      monthlyUnits: 0,
      address: `${area}, Smart City`,
      joined: new Date().toISOString().split('T')[0]
    });
    pgSet(PG_KEYS.CUSTOMERS, customers);

    users.push({ email, password, role: 'customer', name, customerId: newId });
    pgSet(PG_KEYS.USERS, users);

    pgAddActivity(`New customer ${name} registered (${area})`, 'bi-person-plus', 'primary');
    pgSetSession({ email, name, role: 'customer', customerId: newId });

    showAlert('Account created successfully! Redirecting to your dashboard...', 'success');
    setTimeout(() => {
      window.location.href = 'customer-dashboard.html';
    }, 700);
  });
});
