const fs = require('fs');
const path = require('path');
const vm = require('vm');

const frontendRoot = path.resolve(__dirname, '../../frontend');
const adminSource = fs.readFileSync(path.join(frontendRoot, 'assets/js/admin.js'), 'utf8');
const dashboardHtml = fs.readFileSync(path.join(frontendRoot, 'admin-dashboard.html'), 'utf8');
const elementIds = Array.from(adminSource.matchAll(/byId\('([^']+)'\)/g), match => match[1]);

function makeElement(id) {
  const handlers = {};
  const classes = new Set();
  const submitButton = { disabled: false };
  return {
    id,
    handlers,
    className: '',
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
      toggle: (name, force) => {
        const shouldAdd = force === undefined ? !classes.has(name) : force;
        if (shouldAdd) classes.add(name);
        else classes.delete(name);
        return shouldAdd;
      }
    },
    textContent: '',
    innerHTML: '',
    value: '',
    disabled: false,
    dataset: {},
    addEventListener: (name, handler) => { handlers[name] = handler; },
    querySelector: () => submitButton,
    reset: jest.fn(),
    appendChild: jest.fn(),
    click: jest.fn(),
    remove: jest.fn()
  };
}

function createPayloads() {
  return {
    '/dashboard/summary': {
      summary: { customers: 1, activeCustomers: 1, billedAmount: 42, activeOutages: 1 }
    },
    '/customers': {
      customers: [{
        id: 'customer-1', public_code: 'CUST-1', name: 'Test Customer',
        email: 'customer@example.com', phone: '555-0100', area: 'North',
        customer_type: 'Residential', status: 'Active', address: '1 Test Street'
      }]
    },
    '/meters': {
      meters: [{
        id: 'meter-1', customer_id: 'customer-1', meter_number: 'MTR-1',
        status: 'Active', installed_at: '2025-01-10'
      }]
    },
    '/readings': {
      readings: [{ id: 'reading-1', meter_number: 'MTR-1', customer_code: 'CUST-1', reading_kwh: 15, reading_date: '2025-01-15' }]
    },
    '/consumption': {
      consumption: [
        { id: 'consumption-1', customer_id: 'customer-1', meter_id: 'meter-1', customer_code: 'CUST-1', units_kwh: '15.5', period_start: '2025-01-01', period_end: '2025-01-31' },
        { id: 'consumption-2', customer_id: 'customer-1', meter_id: 'meter-1', customer_code: 'CUST-1', units_kwh: '20', period_start: '2025-02-01', period_end: '2025-02-28' }
      ]
    },
    '/bills': {
      bills: [{
        id: 'bill-1', public_code: 'INV-1', customer_id: 'customer-1',
        customer_name: 'Test Customer', billing_month: '2025-01', units: 15.5,
        amount: 42, due_date: '2025-02-10', paid_date: null, status: 'Pending'
      }]
    },
    '/payments': {
      payments: [{ id: 'payment-1', bill_id: 'bill-1', bill_code: 'INV-1', status: 'Not Paid', recorded_at: null }]
    },
    '/outages': {
      outages: [{ id: 'outage-1', public_code: 'OUT-1', area: 'North', affected_count: 4, reason: 'Line fault', status: 'Reported' }]
    },
    '/assignments': {
      assignments: [{ id: 'assignment-1', outage_id: 'outage-1', outage_code: 'OUT-1', officer_id: 'officer-1', officer_name: 'Field Officer', status: 'Assigned' }]
    },
    '/grid/zones': {
      zones: [{
        id: 'zone-1', name: 'North Zone', load_mw: 10, capacity_mw: 20,
        voltage_kv: 230, frequency_hz: 50, customer_count: 1, status: 'Normal'
      }]
    },
    '/grid/analytics': {
      customerStats: { totalCustomers: 1 },
      billingStats: { paidBills: 0 },
      outageStats: { inProgressOutages: 0 }
    },
    '/activities': { activities: [{ text: 'Customer record updated', created_at: '2025-01-15' }] },
    '/users': {
      users: [
        { id: 'admin-1', name: 'Admin User', email: 'admin@example.com', role: 'admin', is_active: 1 },
        { id: 'officer-1', name: 'Field Officer', email: 'officer@example.com', role: 'officer', is_active: 1 }
      ]
    },
    '/grid/zones/zone-1/telemetry': {
      telemetryType: 'simulated',
      telemetry: [{ load_mw: 10, observed_at: '2025-01-15 12:00:00' }]
    },
    '/customers/customer-1': { customer: { id: 'customer-1', name: 'Test Customer', email: 'customer@example.com', area: 'North', address: '1 Test Street', customer_type: 'Residential', status: 'Active' } },
    '/customers/customer-1/meters': { meters: [] },
    '/customers/customer-1/consumption': { consumption: [] }
  };
}

function createDashboard({ request, role = 'admin', session } = {}) {
  const elements = new Map(elementIds.map(id => [id, makeElement(id)]));
  elements.get('custFormType').value = 'Residential';
  elements.get('custFormStatus').value = 'Active';
  elements.get('custAreaFilter').value = 'All';
  elements.get('billStatusFilter').value = 'All';
  elements.get('staffRoleSelect').value = 'officer';
  elements.get('adminMonthlyChartEmpty').textContent = 'No consumption records are available.';

  const staffNav = makeElement('staffNav');
  const reportButtons = ['daily', 'weekly', 'monthly'].map(period => {
    const button = makeElement(`period-${period}`);
    button.dataset.reportPeriod = period;
    return button;
  });
  const readyHandlers = [];
  const modalInstances = [];
  const Chart = jest.fn(function (canvas, config) {
    this.canvas = canvas;
    this.config = config;
    this.destroy = jest.fn();
  });
  class Modal {
    constructor(element) {
      this.element = element;
      this.show = jest.fn();
      this.hide = jest.fn();
      modalInstances.push(this);
    }
  }

  const apiRequest = request || jest.fn(async route => createPayloads()[route]);
  const context = {
    window: { Chart, bootstrap: { Modal } },
    document: {
      addEventListener: (_event, handler) => readyHandlers.push(handler),
      getElementById: id => elements.get(id),
      querySelector: () => staffNav,
      querySelectorAll: () => reportButtons,
      createElement: () => makeElement('download-link'),
      body: { appendChild: jest.fn() }
    },
    PG_API: { request: apiRequest, redirectToLogin: jest.fn() },
    pgAuthenticateDashboard: jest.fn().mockResolvedValue(session === undefined ? {
      id: 'admin-1', name: 'Admin User', role, employeeId: 'EMP-1'
    } : session),
    pgInitSidebar: jest.fn(),
    pgFormatCurrency: amount => `$${Number(amount).toFixed(2)}`,
    pgToast: jest.fn(),
    Intl,
    Date,
    Map,
    Array,
    String,
    Number,
    Math,
    JSON,
    Promise,
    Error
  };
  vm.runInNewContext(adminSource, context);
  return { context, elements, readyHandlers, apiRequest, Chart, staffNav, reportButtons, modalInstances };
}

async function startDashboard(options) {
  const page = createDashboard(options);
  await page.readyHandlers[0]();
  return page;
}

function tableAction(element, action, id, selector, value, extraDataset = {}) {
  const row = { querySelector: query => query === selector ? { value } : null };
  const button = {
    dataset: { action, id, ...extraDataset },
    disabled: false,
    closest: target => target === 'tr' ? row : null
  };
  return element.handlers.click({
    target: { closest: target => target === '[data-action]' ? button : null }
  });
}

describe('admin dashboard API integration', () => {
  test('references only elements present in the dashboard markup', () => {
    const htmlIds = new Set(Array.from(dashboardHtml.matchAll(/\bid="([^"]+)"/g), match => match[1]));
    expect(elementIds.filter(id => !htmlIds.has(id))).toEqual([]);
  });

  test('loads authenticated admin resources and renders recorded data and honest telemetry labels', async () => {
    const page = await startDashboard();

    expect(page.context.pgAuthenticateDashboard).toHaveBeenCalledWith(['admin', 'officer']);
    expect(page.apiRequest.mock.calls.map(([route]) => route)).toEqual(expect.arrayContaining([
      '/dashboard/summary', '/customers', '/meters', '/readings', '/consumption',
      '/bills', '/payments', '/outages', '/assignments', '/grid/zones',
      '/grid/analytics', '/activities', '/users', '/grid/zones/zone-1/telemetry'
    ]));
    expect(page.elements.get('kpiTotalCustomers').textContent).toBe('1');
    expect(page.elements.get('kpiTotalUnits').textContent).toBe('35.5 kWh');
    expect(page.elements.get('adminCustomersBody').innerHTML).toContain('CUST-1');
    expect(page.elements.get('adminMetersBody').innerHTML).toContain('MTR-1');
    expect(page.elements.get('adminBillsBody').innerHTML).toContain('INV-1');
    expect(page.elements.get('adminPaymentsBody').innerHTML).toContain('Not Paid');
    expect(page.elements.get('gridTelemetryMessage').textContent).toContain('not a physical hardware feed');
    expect(page.Chart).toHaveBeenCalled();
    expect(page.reportButtons[0].handlers.click).toBeDefined();
    expect(dashboardHtml).not.toContain('assets/js/data.js');
    expect(adminSource).not.toMatch(/\b(pgGet|pgSet|PG_KEYS|Math\.random|setInterval)\b/);
    expect(adminSource).not.toMatch(/localStorage|sessionStorage/);
  });

  test('renders empty records without fabricating chart or table data', async () => {
    const payloads = createPayloads();
    for (const response of Object.values(payloads)) {
      for (const key of ['customers', 'meters', 'readings', 'consumption', 'bills', 'payments', 'outages', 'assignments', 'zones', 'activities', 'users', 'telemetry']) {
        if (Array.isArray(response[key])) response[key] = [];
      }
    }
    payloads['/dashboard/summary'].summary = { customers: 0, activeCustomers: 0, billedAmount: 0, activeOutages: 0 };
    payloads['/grid/analytics'] = {
      customerStats: { totalCustomers: 0 }, billingStats: { paidBills: 0 }, outageStats: { inProgressOutages: 0 }
    };
    const request = jest.fn(async route => payloads[route]);
    const page = await startDashboard({ request });

    expect(page.elements.get('kpiTotalUnits').textContent).toBe('No records');
    expect(page.elements.get('adminCustomersBody').innerHTML).toContain('No customer records are available');
    expect(page.elements.get('adminBillsBody').innerHTML).toContain('No bill records are available');
    expect(page.elements.get('adminOutagesBody').innerHTML).toContain('No outage records are available');
    expect(page.elements.get('adminCustomersBody').innerHTML).toContain('colspan="8"');
    expect(page.elements.get('adminMonthlyChartEmpty').classList.contains('d-none')).toBe(false);
  });

  test('customer directory displays only returned consumption records in its usage column', async () => {
    const payloads = createPayloads();
    payloads['/consumption'].consumption = [
      { id: 'consumption-1', customer_id: 'customer-1', units_kwh: '15.5' },
      { id: 'consumption-2', customer_id: 'customer-1', units_kwh: '20' }
    ];
    const request = jest.fn(async route => payloads[route]);
    const page = await startDashboard({ request });
    const row = page.elements.get('adminCustomersBody').innerHTML;

    expect(row).toContain('35.5 kWh');
    expect(row.match(/<td\b/g)).toHaveLength(8);
  });

  test('filters customers and groups report charts by the selected period', async () => {
    const page = await startDashboard();
    page.elements.get('custSearchInput').value = 'MTR-1';
    page.elements.get('custSearchInput').handlers.input();
    expect(page.elements.get('adminCustomersBody').innerHTML).toContain('CUST-1');

    page.elements.get('custSearchInput').value = 'no matching customer';
    page.elements.get('custSearchInput').handlers.input();
    expect(page.elements.get('adminCustomersBody').innerHTML).toContain('No matching customers found.');

    page.reportButtons[1].handlers.click();
    const reportChartCall = page.Chart.mock.calls[page.Chart.mock.calls.length - 1];
    expect(page.elements.get('reportPeriodTitle').textContent).toBe('Weekly Electricity Consumption (kWh)');
    expect(reportChartCall[0]).toBe(page.elements.get('reportConsumptionChart'));
    expect(reportChartCall[1].data.datasets[0].data).toEqual([15.5, 20]);
  });

  test('displays API errors and retries loading operational data', async () => {
    let shouldFail = true;
    const payloads = createPayloads();
    const request = jest.fn(async route => {
      if (route === '/bills' && shouldFail) throw new Error('Billing API unavailable.');
      return payloads[route];
    });
    const page = await startDashboard({ request });

    expect(page.elements.get('adminDataMessage').textContent).toContain('Billing API unavailable.');
    expect(page.elements.get('adminDataRetry').classList.contains('d-none')).toBe(false);
    shouldFail = false;
    await page.elements.get('adminDataRetry').handlers.click();

    expect(page.elements.get('adminDataNotice').classList.contains('d-none')).toBe(true);
  });

  test('does not make API requests when authentication rejects the session', async () => {
    const request = jest.fn();
    const page = await startDashboard({ request, session: null });

    expect(request).not.toHaveBeenCalled();
    expect(page.context.pgInitSidebar).not.toHaveBeenCalled();
  });

  test('does not expose admin-only controls or request staff data for officers', async () => {
    const page = await startDashboard({ role: 'officer' });

    expect(page.apiRequest.mock.calls.map(([route]) => route)).not.toContain('/users');
    expect(page.staffNav.classList.contains('d-none')).toBe(true);
    expect(page.elements.get('staffCreateCard').classList.contains('d-none')).toBe(true);
    expect(page.elements.get('meterCreateCard').classList.contains('d-none')).toBe(true);

    const previousCalls = page.apiRequest.mock.calls.length;
    await page.elements.get('customerForm').handlers.submit({ preventDefault: jest.fn() });
    await page.elements.get('billForm').handlers.submit({ preventDefault: jest.fn() });
    expect(page.apiRequest.mock.calls).toHaveLength(previousCalls);
  });

  test('submits customer, meter, reading, consumption, bill, outage, staff, and assignment records to their APIs', async () => {
    const page = await startDashboard();
    const { elements, apiRequest } = page;
    const preventDefault = jest.fn();

    elements.get('btnAddCustomer').handlers.click();
    elements.get('custFormName').value = 'New Customer';
    elements.get('custFormEmail').value = 'new@example.com';
    elements.get('custFormPhone').value = '555-0101';
    elements.get('custFormArea').value = 'South';
    await elements.get('customerForm').handlers.submit({ preventDefault });
    expect(apiRequest).toHaveBeenCalledWith('/customers', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        name: 'New Customer', email: 'new@example.com', phone: '555-0101',
        area: 'South', status: 'Active', type: 'Residential'
      })
    }));

    elements.get('meterCustomerSelect').value = 'customer-1';
    elements.get('meterNumberInput').value = 'MTR-2';
    await elements.get('meterForm').handlers.submit({ preventDefault });
    expect(apiRequest).toHaveBeenCalledWith('/meters', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ customerId: 'customer-1', meterNumber: 'MTR-2' })
    }));

    elements.get('readingMeterSelect').value = 'meter-1';
    elements.get('readingValueInput').value = '101.25';
    elements.get('readingDateInput').value = '2025-02-01';
    await elements.get('readingForm').handlers.submit({ preventDefault });
    expect(apiRequest).toHaveBeenCalledWith('/readings', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ meterId: 'meter-1', readingKwh: 101.25, readingDate: '2025-02-01' })
    }));

    elements.get('consumptionCustomerSelect').value = 'customer-1';
    elements.get('consumptionMeterSelect').value = 'meter-1';
    elements.get('consumptionStartInput').value = '2025-02-01';
    elements.get('consumptionEndInput').value = '2025-02-28';
    elements.get('consumptionUnitsInput').value = '20';
    await elements.get('consumptionForm').handlers.submit({ preventDefault });
    expect(apiRequest).toHaveBeenCalledWith('/consumption', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        customerId: 'customer-1', meterId: 'meter-1', periodStart: '2025-02-01',
        periodEnd: '2025-02-28', unitsKwh: 20
      })
    }));

    elements.get('billCustomerSelect').value = 'customer-1';
    elements.get('billMonthInput').value = '2025-02';
    elements.get('billUnitsInput').value = '20';
    elements.get('billRateInput').value = '2';
    elements.get('billAmountInput').value = '40';
    elements.get('billDueDateInput').value = '2025-03-10';
    await elements.get('billForm').handlers.submit({ preventDefault });
    expect(apiRequest).toHaveBeenCalledWith('/bills', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        customerId: 'customer-1', billingMonth: '2025-02', units: 20,
        rate: 2, amount: 40, dueDate: '2025-03-10'
      })
    }));

    elements.get('admOutageArea').value = 'South';
    elements.get('admOutageAffected').value = '5';
    elements.get('admOutageReason').value = 'Line fault';
    await elements.get('adminOutageForm').handlers.submit({ preventDefault });
    expect(apiRequest).toHaveBeenCalledWith('/outages', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ area: 'South', affectedCount: 5, reason: 'Line fault' })
    }));

    elements.get('staffNameInput').value = 'New Officer';
    elements.get('staffEmailInput').value = 'staff@example.com';
    elements.get('staffPasswordInput').value = 'a-local-test-password';
    elements.get('staffRoleSelect').value = 'officer';
    elements.get('staffDepartmentInput').value = 'Operations';
    await elements.get('staffForm').handlers.submit({ preventDefault });
    expect(apiRequest).toHaveBeenCalledWith('/users', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        name: 'New Officer', email: 'staff@example.com', password: 'a-local-test-password',
        role: 'officer', department: 'Operations'
      })
    }));

    elements.get('assignmentOutageSelect').value = 'outage-1';
    elements.get('assignmentOfficerSelect').value = 'officer-1';
    await elements.get('assignmentForm').handlers.submit({ preventDefault });
    expect(apiRequest).toHaveBeenCalledWith('/assignments', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ outageId: 'outage-1', officerId: 'officer-1' })
    }));
  });

  test('updates an existing customer profile through the admin API', async () => {
    const page = await startDashboard();
    const { elements, apiRequest } = page;
    await tableAction(elements.get('adminCustomersBody'), 'customer-edit', 'customer-1');

    expect(elements.get('editCustId').value).toBe('customer-1');
    expect(page.modalInstances[0].show).toHaveBeenCalled();
    elements.get('custFormName').value = 'Updated Customer';
    elements.get('custFormPhone').value = '555-0199';
    await elements.get('customerForm').handlers.submit({ preventDefault: jest.fn() });

    expect(apiRequest).toHaveBeenCalledWith('/customers/customer-1', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({
        name: 'Updated Customer', email: 'customer@example.com', phone: '555-0199',
        area: 'North', status: 'Active', address: '1 Test Street', customer_type: 'Residential'
      })
    }));
    expect(page.modalInstances[0].hide).toHaveBeenCalled();
  });

  test('records bill, payment, outage, meter, assignment, and staff status updates through authorized APIs', async () => {
    const page = await startDashboard();
    const { elements, apiRequest } = page;

    await tableAction(elements.get('adminMetersBody'), 'meter-status', 'meter-1', '[data-meter-status]', 'Maintenance');
    await tableAction(elements.get('adminBillsBody'), 'bill-status', 'bill-1', '[data-bill-status]', 'Overdue');
    await tableAction(elements.get('adminPaymentsBody'), 'payment-status', 'bill-1', '[data-payment-status]', 'Recorded');
    await tableAction(elements.get('adminOutagesBody'), 'outage-status', 'outage-1', '[data-outage-status]', 'In Progress');
    await tableAction(elements.get('adminAssignmentsBody'), 'assignment-status', 'assignment-1', '[data-assignment-status]', 'Completed');
    await tableAction(elements.get('adminStaffBody'), 'user-active', 'officer-1', null, null, { active: 'false' });

    expect(apiRequest).toHaveBeenCalledWith('/meters/meter-1/status', {
      method: 'PATCH', body: JSON.stringify({ status: 'Maintenance' })
    });
    expect(apiRequest).toHaveBeenCalledWith('/bills/bill-1/status', {
      method: 'PATCH', body: JSON.stringify({ status: 'Overdue' })
    });
    expect(apiRequest).toHaveBeenCalledWith('/payments/bill-1/status', {
      method: 'PATCH', body: JSON.stringify({ status: 'Recorded' })
    });
    expect(apiRequest).toHaveBeenCalledWith('/outages/outage-1/status', {
      method: 'PATCH', body: JSON.stringify({ status: 'In Progress' })
    });
    expect(apiRequest).toHaveBeenCalledWith('/assignments/assignment-1/status', {
      method: 'PATCH', body: JSON.stringify({ status: 'Completed' })
    });
    expect(apiRequest).toHaveBeenCalledWith('/users/officer-1/active', {
      method: 'PATCH', body: JSON.stringify({ active: false })
    });
  });

  test('renders a customer details view from the customer detail APIs', async () => {
    const page = await startDashboard();
    await tableAction(page.elements.get('adminCustomersBody'), 'customer-details', 'customer-1');

    expect(page.apiRequest).toHaveBeenCalledWith('/customers/customer-1');
    expect(page.apiRequest).toHaveBeenCalledWith('/customers/customer-1/meters');
    expect(page.apiRequest).toHaveBeenCalledWith('/customers/customer-1/consumption');
    expect(page.elements.get('customerDetailsTitle').textContent).toBe('Test Customer');
    expect(page.elements.get('customerDetailsContent').innerHTML).toContain('No consumption records.');
  });
});
