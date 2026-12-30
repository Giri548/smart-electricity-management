const fs = require('fs');
const path = require('path');
const vm = require('vm');

const frontendRoot = path.resolve(__dirname, '../../frontend');
const customerSource = fs.readFileSync(path.join(frontendRoot, 'assets/js/customer.js'), 'utf8');
const dashboardHtml = fs.readFileSync(path.join(frontendRoot, 'customer-dashboard.html'), 'utf8');

function makeElement(id) {
  const handlers = {};
  const classes = new Set();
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
    querySelector: () => ({ disabled: false }),
    reset: jest.fn(),
    appendChild: jest.fn(),
    click: jest.fn(),
    remove: jest.fn()
  };
}

const emptyDashboardData = {
  '/customers/customer-1': { customer: { id: 'customer-1', name: 'A Customer', status: 'Active' } },
  '/meters': { meters: [] },
  '/consumption': { consumption: [] },
  '/bills': { bills: [] },
  '/payments': { payments: [] },
  '/outages': { outages: [] }
};

function createDashboard({ request, session = { customerId: 'customer-1' }, chart = jest.fn() } = {}) {
  const ids = [
    'customerDataNotice', 'customerDataMessage', 'customerDataRetry', 'custNameDisplay',
    'custAvatar', 'custMeterDisplay', 'topbarMeter', 'custStatusBadge', 'custProfileDetails',
    'custMeterDetails', 'kpiCurrUnits', 'kpiCurrBill', 'kpiBillNote', 'kpiPrevUnits',
    'kpiMeterNote', 'kpiPayStatus', 'kpiPaymentNote', 'custRecentBillsBody',
    'custAllBillsBody', 'custPaymentsBody', 'custOutageFeed', 'custOutageTableBody',
    'custReportOutageForm', 'custOutageArea', 'custOutageReason', 'custOutageFormMessage',
    'custMonthlyChart', 'custMonthlyChartEmpty'
  ];
  const elements = new Map(ids.map(id => [id, makeElement(id)]));
  elements.get('custReportOutageForm').querySelector = () => ({ disabled: false });
  elements.get('custOutageArea').value = 'North Zone';
  elements.get('custOutageReason').value = 'Power interruption';
  const readyHandlers = [];
  const apiRequest = request || jest.fn(async route => emptyDashboardData[route]);
  const context = {
    window: { Chart: chart },
    document: {
      addEventListener: (_event, handler) => readyHandlers.push(handler),
      getElementById: id => elements.get(id),
      createElement: () => makeElement('download-link'),
      body: { appendChild: jest.fn() }
    },
    PG_API: { request: apiRequest, redirectToLogin: jest.fn() },
    pgAuthenticateDashboard: jest.fn().mockResolvedValue(session),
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
  vm.runInNewContext(customerSource, context);
  return { context, elements, readyHandlers, apiRequest };
}

describe('customer dashboard API integration', () => {
  test('loads customer-owned API resources and renders actual records', async () => {
    const chart = jest.fn();
    const payloads = {
      ...emptyDashboardData,
      '/customers/customer-1': {
        customer: {
          id: 'customer-1',
          public_code: 'CUST-1',
          name: '<script>Customer</script>',
          email: 'customer@example.com',
          area: '<script>Customer</script>',
          status: 'Active'
        }
      },
      '/meters': { meters: [{ meter_number: 'MTR-1', status: 'Active' }] },
      '/consumption': {
        consumption: [
          { period_start: '2025-09-01', units_kwh: '12.5' },
          { period_start: '2025-09-15', units_kwh: '3.5' }
        ]
      },
      '/bills': {
        bills: [{
          id: 'bill-1', public_code: 'INV-1', billing_month: 'September 2025',
          units: 16, amount: 10.5, due_date: '2025-10-05', status: 'Pending'
        }]
      },
      '/payments': {
        payments: [{ id: 'payment-1', bill_code: 'INV-1', status: 'Not Paid', recorded_at: null }]
      },
      '/outages': { outages: [] }
    };
    const request = jest.fn(async route => payloads[route]);
    const page = createDashboard({ request, chart });

    await page.readyHandlers[0]();

    expect(request.mock.calls.map(([route]) => route).sort()).toEqual([
      '/bills', '/consumption', '/customers/customer-1', '/meters', '/outages', '/payments'
    ]);
    expect(page.elements.get('custNameDisplay').textContent).toBe('<script>Customer</script>');
    expect(page.elements.get('custProfileDetails').innerHTML).toContain('&lt;script&gt;Customer&lt;/script&gt;');
    expect(page.elements.get('custRecentBillsBody').innerHTML).toContain('INV-1');
    expect(page.elements.get('custPaymentsBody').innerHTML).toContain('Not Paid');
    expect(page.elements.get('kpiCurrUnits').textContent).toBe('16 kWh');
    expect(chart).toHaveBeenCalledWith(
      page.elements.get('custMonthlyChart'),
      expect.objectContaining({ data: expect.objectContaining({ datasets: [expect.objectContaining({ data: [16] })] }) })
    );
    expect(dashboardHtml).not.toContain('assets/js/data.js');
    expect(customerSource).not.toMatch(/\b(pgGet|pgSet|PG_KEYS|payCustomerBill)\b/);
  });

  test('renders explicit empty states instead of fabricated records', async () => {
    const page = createDashboard();

    await page.readyHandlers[0]();

    expect(page.elements.get('kpiCurrUnits').textContent).toBe('No records');
    expect(page.elements.get('kpiCurrBill').textContent).toBe('No records');
    expect(page.elements.get('custAllBillsBody').innerHTML).toContain('No bill records are available');
    expect(page.elements.get('custPaymentsBody').innerHTML).toContain('No payment status records are available');
    expect(page.elements.get('custOutageTableBody').innerHTML).toContain('No outage reports are available');
    expect(page.elements.get('custMonthlyChartEmpty').textContent).toContain('No electricity consumption records');
  });

  test('shows API errors and retries customer data loading', async () => {
    let failRequest = true;
    const request = jest.fn(async route => {
      if (route === '/bills' && failRequest) throw new Error('Billing API unavailable.');
      return emptyDashboardData[route];
    });
    const page = createDashboard({ request });

    await page.readyHandlers[0]();
    expect(page.elements.get('customerDataMessage').textContent).toContain('Billing API unavailable.');
    expect(page.elements.get('customerDataRetry').classList.contains('d-none')).toBe(false);

    failRequest = false;
    await page.elements.get('customerDataRetry').handlers.click();
    expect(page.elements.get('customerDataNotice').classList.contains('d-none')).toBe(true);
  });

  test('does not request dashboard records after authentication rejects the session', async () => {
    const request = jest.fn();
    const page = createDashboard({ request, session: null });

    await page.readyHandlers[0]();

    expect(request).not.toHaveBeenCalled();
    expect(page.context.pgInitSidebar).not.toHaveBeenCalled();
  });

  test('submits customer outage reports to the backend without creating local records', async () => {
    const request = jest.fn(async route => route === '/outages'
      ? { outages: [{ id: 'outage-1', area: 'North Zone', reason: 'Power interruption', status: 'Reported' }] }
      : emptyDashboardData[route]);
    const page = createDashboard({ request });

    await page.readyHandlers[0]();
    await page.elements.get('custReportOutageForm').handlers.submit({ preventDefault: jest.fn() });

    expect(request).toHaveBeenCalledWith('/outages', {
      method: 'POST',
      body: JSON.stringify({ area: 'North Zone', reason: 'Power interruption' })
    });
    expect(page.elements.get('custOutageFormMessage').classList.contains('d-none')).toBe(true);
    expect(page.elements.get('custOutageTableBody').innerHTML).toContain('outage-1');
  });
});
