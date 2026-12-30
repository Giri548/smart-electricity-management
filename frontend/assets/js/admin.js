/* =========================================================
   PowerGrid - Admin & Officer Dashboard Logic
   ========================================================= */

document.addEventListener('DOMContentLoaded', async () => {
  const session = await pgAuthenticateDashboard(['admin', 'officer']);
  if (!session) return;

  const isAdmin = session.role === 'admin';
  pgInitSidebar();

  const byId = id => document.getElementById(id);
  const elements = {
    notice: byId('adminDataNotice'),
    noticeMessage: byId('adminDataMessage'),
    retry: byId('adminDataRetry'),
    kpiTotalCustomers: byId('kpiTotalCustomers'),
    kpiConnBreakdown: byId('kpiConnBreakdown'),
    kpiTotalUnits: byId('kpiTotalUnits'),
    kpiTotalRevenue: byId('kpiTotalRevenue'),
    kpiActiveOutages: byId('kpiActiveOutages'),
    name: byId('adminNameDisplay'),
    avatar: byId('adminAvatar'),
    identity: byId('adminIdDisplay'),
    roleLabel: byId('sidebarRoleLabel'),
    staffNav: document.querySelector('[data-view-target="viewWorkforce"]'),
    staffCreateCard: byId('staffCreateCard'),
    assignmentCreateCard: byId('assignmentCreateCard'),
    customerCreate: byId('btnAddCustomer'),
    customerForm: byId('customerForm'),
    customerFormMessage: byId('customerFormMessage'),
    customerModalTitle: byId('customerModalTitle'),
    customerId: byId('editCustId'),
    customerName: byId('custFormName'),
    customerPhone: byId('custFormPhone'),
    customerEmail: byId('custFormEmail'),
    customerArea: byId('custFormArea'),
    customerType: byId('custFormType'),
    customerStatus: byId('custFormStatus'),
    customerAddress: byId('custFormAddress'),
    customerAddressGroup: byId('customerAddressGroup'),
    customersBody: byId('adminCustomersBody'),
    customerSearch: byId('custSearchInput'),
    customerAreaFilter: byId('custAreaFilter'),
    customerDetailsModal: byId('customerDetailsModal'),
    customerDetailsTitle: byId('customerDetailsTitle'),
    customerDetailsMessage: byId('customerDetailsMessage'),
    customerDetailsRetry: byId('customerDetailsRetry'),
    customerDetailsContent: byId('customerDetailsContent'),
    meterCreateCard: byId('meterCreateCard'),
    meterForm: byId('meterForm'),
    meterFormMessage: byId('meterFormMessage'),
    meterCustomerSelect: byId('meterCustomerSelect'),
    meterNumberInput: byId('meterNumberInput'),
    metersBody: byId('adminMetersBody'),
    readingForm: byId('readingForm'),
    readingFormMessage: byId('readingFormMessage'),
    readingMeterSelect: byId('readingMeterSelect'),
    readingValueInput: byId('readingValueInput'),
    readingDateInput: byId('readingDateInput'),
    readingsBody: byId('adminReadingsBody'),
    consumptionForm: byId('consumptionForm'),
    consumptionFormMessage: byId('consumptionFormMessage'),
    consumptionCustomerSelect: byId('consumptionCustomerSelect'),
    consumptionMeterSelect: byId('consumptionMeterSelect'),
    consumptionStartInput: byId('consumptionStartInput'),
    consumptionEndInput: byId('consumptionEndInput'),
    consumptionUnitsInput: byId('consumptionUnitsInput'),
    consumptionBody: byId('adminConsumptionBody'),
    billCreateCard: byId('billCreateCard'),
    billForm: byId('billForm'),
    billFormMessage: byId('billFormMessage'),
    billCustomerSelect: byId('billCustomerSelect'),
    billMonthInput: byId('billMonthInput'),
    billUnitsInput: byId('billUnitsInput'),
    billRateInput: byId('billRateInput'),
    billAmountInput: byId('billAmountInput'),
    billDueDateInput: byId('billDueDateInput'),
    billFilter: byId('billStatusFilter'),
    billsBody: byId('adminBillsBody'),
    paymentsBody: byId('adminPaymentsBody'),
    outagesBody: byId('adminOutagesBody'),
    outageForm: byId('adminOutageForm'),
    outageFormMessage: byId('adminOutageFormMessage'),
    outageArea: byId('admOutageArea'),
    outageAffected: byId('admOutageAffected'),
    outageReason: byId('admOutageReason'),
    staffForm: byId('staffForm'),
    staffFormMessage: byId('staffFormMessage'),
    staffName: byId('staffNameInput'),
    staffEmail: byId('staffEmailInput'),
    staffRole: byId('staffRoleSelect'),
    staffDepartment: byId('staffDepartmentInput'),
    staffPassword: byId('staffPasswordInput'),
    staffBody: byId('adminStaffBody'),
    assignmentForm: byId('assignmentForm'),
    assignmentFormMessage: byId('assignmentFormMessage'),
    assignmentOutage: byId('assignmentOutageSelect'),
    assignmentOfficer: byId('assignmentOfficerSelect'),
    assignmentsBody: byId('adminAssignmentsBody'),
    activityFeed: byId('adminActivityFeed'),
    zoneCards: byId('monitoringZoneCards'),
    gridAnalytics: byId('gridAnalyticsSummary'),
    telemetryZone: byId('telemetryZoneSelect'),
    telemetryCanvas: byId('liveMonitoringChart'),
    telemetryEmpty: byId('liveMonitoringChartEmpty'),
    telemetryMessage: byId('gridTelemetryMessage'),
    telemetryRetry: byId('gridTelemetryRetry'),
    customerChart: byId('adminMonthlyChart'),
    customerChartEmpty: byId('adminMonthlyChartEmpty'),
    areaChart: byId('adminAreaChart'),
    areaChartEmpty: byId('adminAreaChartEmpty'),
    reportConsumptionChart: byId('reportConsumptionChart'),
    reportConsumptionEmpty: byId('reportConsumptionEmpty'),
    reportRevenueChart: byId('reportRevenueChart'),
    reportRevenueEmpty: byId('reportRevenueEmpty'),
    reportTitle: byId('reportPeriodTitle')
  };

  const data = {
    summary: null,
    customers: [],
    meters: [],
    readings: [],
    consumption: [],
    bills: [],
    payments: [],
    outages: [],
    assignments: [],
    zones: [],
    analytics: null,
    activities: [],
    users: [],
    telemetry: [],
    telemetryZoneId: '',
    telemetryRequestId: 0,
    reportPeriod: 'daily',
    charts: {}
  };

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  }

  function statusBadge(status) {
    const label = String(status || 'Unknown');
    const statusClass = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `<span class="status-pill status-${statusClass}">${escapeHtml(label)}</span>`;
  }

  function formatNumber(value, digits = 2) {
    const number = Number(value);
    return Number.isFinite(number)
      ? number.toLocaleString('en-US', { maximumFractionDigits: digits })
      : '—';
  }

  function formatCurrency(value) {
    return Number.isFinite(Number(value)) ? pgFormatCurrency(value) : '—';
  }

  function formatDate(value) {
    if (!value) return '—';
    const raw = String(value);
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return raw;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (Number.isNaN(date.getTime())) return raw;
    const hasTime = raw.includes('T') || raw.includes(' ');
    return new Intl.DateTimeFormat('en-US', hasTime
      ? { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }
      : { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
  }

  function formatUnits(value) {
    const units = Number(value);
    return Number.isFinite(units) ? `${formatNumber(units)} kWh` : '—';
  }

  function emptyRow(columns, message) {
    return `<tr><td colspan="${columns}" class="text-center text-muted py-4">${escapeHtml(message)}</td></tr>`;
  }

  function setNotice(message, type, canRetry) {
    elements.notice.className = `alert alert-${type} d-flex justify-content-between align-items-center gap-3`;
    elements.noticeMessage.textContent = message;
    elements.retry.classList.toggle('d-none', !canRetry);
  }

  function setFormMessage(element, message, type = 'muted') {
    element.className = `small ${type === 'error' ? 'text-danger' : type === 'success' ? 'text-success' : 'text-muted'}`;
    element.textContent = message;
  }

  function handleUnauthorized(error) {
    if (error && error.status === 401) {
      PG_API.redirectToLogin();
      return true;
    }
    return false;
  }

  function showMutationError(error, feedback) {
    if (handleUnauthorized(error)) return;
    if (feedback) {
      setFormMessage(feedback, error.message, 'error');
      return;
    }
    setNotice(error.message, 'danger', true);
  }

  function asArray(response, key) {
    if (!response || !Array.isArray(response[key])) {
      throw new Error(`The server returned an invalid ${key} response.`);
    }
    return response[key];
  }

  function renderIdentity() {
    const name = session.name || 'Account';
    elements.name.textContent = name;
    elements.avatar.textContent = name.trim().split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase() || '—';
    elements.identity.textContent = isAdmin
      ? `System Admin (${session.employeeId || 'ADM'})`
      : `Electricity Officer (${session.employeeId || 'OFF'})`;
    elements.roleLabel.textContent = isAdmin ? 'Admin Command Center' : 'Officer Field Portal';
    if (!isAdmin) {
      elements.staffNav.classList.add('d-none');
      elements.staffCreateCard.classList.add('d-none');
      elements.assignmentCreateCard.classList.add('d-none');
      elements.customerCreate.classList.add('d-none');
      elements.meterCreateCard.classList.add('d-none');
      elements.billCreateCard.classList.add('d-none');
    }
  }

  function populateSelect(select, rows, placeholder, valueOf, labelOf) {
    select.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>` + rows.map(row =>
      `<option value="${escapeHtml(valueOf(row))}">${escapeHtml(labelOf(row))}</option>`
    ).join('');
    select.disabled = rows.length === 0;
  }

  function metersForCustomer(customerId) {
    return data.meters.filter(meter => meter.customer_id === customerId);
  }

  function populateFormSelects() {
    populateSelect(elements.meterCustomerSelect, data.customers, 'Select customer', customer => customer.id,
      customer => `${customer.name} (${customer.public_code})`);
    populateSelect(elements.readingMeterSelect, data.meters.filter(meter => meter.status === 'Active'),
      'Select active meter', meter => meter.id, meter => meter.meter_number);
    populateSelect(elements.consumptionCustomerSelect, data.customers, 'Select customer', customer => customer.id,
      customer => `${customer.name} (${customer.public_code})`);
    populateSelect(elements.billCustomerSelect, data.customers, 'Select customer', customer => customer.id,
      customer => `${customer.name} (${customer.public_code})`);
    populateSelect(elements.assignmentOutage, data.outages.filter(outage => outage.status !== 'Resolved'),
      'Select unresolved outage', outage => outage.id,
      outage => `${outage.public_code || outage.id} — ${outage.area}`);
    populateSelect(elements.assignmentOfficer, data.users.filter(user => user.role === 'officer' && user.is_active),
      'Select active officer', user => user.id, user => `${user.name} (${user.email})`);
    populateSelect(elements.telemetryZone, data.zones, 'Select grid zone', zone => zone.id, zone => zone.name);
    populateCustomerMeterOptions();

    const areaOptions = Array.from(new Set(data.customers.map(customer => customer.area).filter(Boolean))).sort();
    const selectedArea = elements.customerAreaFilter.value;
    elements.customerAreaFilter.innerHTML = '<option value="All">All Areas</option>' +
      areaOptions.map(area => `<option value="${escapeHtml(area)}">${escapeHtml(area)}</option>`).join('');
    elements.customerAreaFilter.value = areaOptions.includes(selectedArea) ? selectedArea : 'All';
  }

  function populateCustomerMeterOptions() {
    const customerId = elements.consumptionCustomerSelect.value;
    const meters = customerId ? metersForCustomer(customerId) : [];
    populateSelect(elements.consumptionMeterSelect, meters, 'Select customer meter',
      meter => meter.id, meter => `${meter.meter_number} (${meter.status})`);
  }

  function renderOverview() {
    const summary = data.summary;
    elements.kpiTotalCustomers.textContent = formatNumber(summary.customers, 0);
    elements.kpiConnBreakdown.textContent =
      `${formatNumber(summary.activeCustomers, 0)} active of ${formatNumber(summary.customers, 0)}`;

    const recordedUnits = data.consumption.reduce((total, record) => {
      const units = Number(record.units_kwh);
      return Number.isFinite(units) ? total + units : total;
    }, 0);
    elements.kpiTotalUnits.textContent = data.consumption.length ? formatUnits(recordedUnits) : 'No records';
    elements.kpiTotalRevenue.textContent = formatCurrency(summary.billedAmount);
    elements.kpiActiveOutages.textContent = formatNumber(summary.activeOutages, 0);

    const activities = data.activities.slice(0, 8);
    elements.activityFeed.innerHTML = activities.length
      ? activities.map(activity => `
        <div class="d-flex align-items-center justify-content-between p-2 rounded-3 bg-light border">
          <div class="d-flex align-items-center gap-3">
            <span class="badge bg-primary bg-opacity-10 text-primary p-2 rounded-circle"><i class="bi ${escapeHtml(activity.icon || 'bi-activity')}"></i></span>
            <span class="small fw-medium text-navy">${escapeHtml(activity.text)}</span>
          </div>
          <span class="small text-muted text-nowrap ms-2">${escapeHtml(formatDate(activity.created_at))}</span>
        </div>
      `).join('')
      : '<div class="text-muted text-center py-3">No activity history is available.</div>';
  }

  function destroyChart(name) {
    if (data.charts[name]) {
      data.charts[name].destroy();
      data.charts[name] = null;
    }
  }

  function groupedConsumption(period) {
    const values = new Map();
    data.consumption.forEach(record => {
      const rawDate = String(record.period_start || '').slice(0, 10);
      const match = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      const units = Number(record.units_kwh);
      if (!match || !Number.isFinite(units)) return;
      const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
      let key = rawDate;
      if (period === 'weekly') {
        const day = (date.getUTCDay() + 6) % 7;
        date.setUTCDate(date.getUTCDate() - day);
        key = date.toISOString().slice(0, 10);
      } else if (period === 'monthly') {
        key = rawDate.slice(0, 7);
      }
      values.set(key, (values.get(key) || 0) + units);
    });
    return Array.from(values.entries()).sort(([left], [right]) => left.localeCompare(right)).slice(-12);
  }

  function formatConsumptionLabel(key, period) {
    const dateValue = period === 'monthly' ? `${key}-01` : key;
    return formatDate(dateValue);
  }

  function updateConsumptionChart(chartName, canvas, emptyState, period) {
    destroyChart(chartName);
    const grouped = groupedConsumption(period);
    if (!grouped.length) {
      canvas.classList.add('d-none');
      emptyState.classList.remove('d-none');
      emptyState.textContent = 'No consumption records are available.';
      return;
    }
    if (typeof window.Chart !== 'function') {
      canvas.classList.add('d-none');
      emptyState.classList.remove('d-none');
      emptyState.textContent = 'The consumption chart could not be loaded.';
      return;
    }
    canvas.classList.remove('d-none');
    emptyState.classList.add('d-none');
    data.charts[chartName] = new window.Chart(canvas, {
      type: 'bar',
      data: {
        labels: grouped.map(([key]) => formatConsumptionLabel(key, period)),
        datasets: [{
          label: 'Consumption (kWh)',
          data: grouped.map(([, units]) => Number(units.toFixed(2))),
          backgroundColor: '#2563eb',
          borderRadius: 8,
          maxBarThickness: 44
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, grid: { color: '#f1f5f9' } }, x: { grid: { display: false } } }
      }
    });
  }

  function renderConsumptionChart(period = 'monthly') {
    updateConsumptionChart('consumption', elements.customerChart, elements.customerChartEmpty, period);
  }

  function renderReportConsumptionChart(period = 'daily') {
    elements.reportTitle.textContent =
      `${period[0].toUpperCase()}${period.slice(1)} Electricity Consumption (kWh)`;
    updateConsumptionChart('reportConsumption', elements.reportConsumptionChart, elements.reportConsumptionEmpty, period);
  }

  function renderAreaChart() {
    destroyChart('area');
    const zones = data.zones.filter(zone => Number.isFinite(Number(zone.load_mw)));
    if (!zones.length) {
      elements.areaChart.classList.add('d-none');
      elements.areaChartEmpty.classList.remove('d-none');
      elements.areaChartEmpty.textContent = 'No grid zone telemetry is available.';
      return;
    }
    if (typeof window.Chart !== 'function') {
      elements.areaChart.classList.add('d-none');
      elements.areaChartEmpty.classList.remove('d-none');
      elements.areaChartEmpty.textContent = 'The grid chart could not be loaded.';
      return;
    }
    elements.areaChart.classList.remove('d-none');
    elements.areaChartEmpty.classList.add('d-none');
    data.charts.area = new window.Chart(elements.areaChart, {
      type: 'doughnut',
      data: {
        labels: zones.map(zone => zone.name),
        datasets: [{
          data: zones.map(zone => Number(zone.load_mw)),
          backgroundColor: ['#0b192c', '#2563eb', '#0ea5e9', '#38bdf8', '#94a3b8'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, padding: 10 } } }
      }
    });
  }

  function renderRevenueChart() {
    destroyChart('revenue');
    const totals = new Map();
    data.bills.forEach(bill => {
      const month = String(bill.billing_month || '');
      const amount = Number(bill.amount);
      if (month && Number.isFinite(amount)) totals.set(month, (totals.get(month) || 0) + amount);
    });
    const grouped = Array.from(totals.entries()).sort(([left], [right]) => left.localeCompare(right));
    if (!grouped.length) {
      elements.reportRevenueChart.classList.add('d-none');
      elements.reportRevenueEmpty.classList.remove('d-none');
      elements.reportRevenueEmpty.textContent = 'No bill records are available.';
      return;
    }
    if (typeof window.Chart !== 'function') {
      elements.reportRevenueChart.classList.add('d-none');
      elements.reportRevenueEmpty.classList.remove('d-none');
      elements.reportRevenueEmpty.textContent = 'The billing chart could not be loaded.';
      return;
    }
    elements.reportRevenueChart.classList.remove('d-none');
    elements.reportRevenueEmpty.classList.add('d-none');
    data.charts.revenue = new window.Chart(elements.reportRevenueChart, {
      type: 'bar',
      data: {
        labels: grouped.map(([month]) => month),
        datasets: [{
          label: 'Billed Amount ($)',
          data: grouped.map(([, amount]) => Number(amount.toFixed(2))),
          backgroundColor: '#0b192c',
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, grid: { color: '#f1f5f9' } }, x: { grid: { display: false } } }
      }
    });
  }

  function renderZones() {
    elements.zoneCards.innerHTML = data.zones.length
      ? data.zones.map(zone => {
        const load = Number(zone.load_mw);
        const capacity = Number(zone.capacity_mw);
        const percent = Number.isFinite(load) && capacity > 0 ? Math.min(100, Math.round(load / capacity * 100)) : 0;
        const zoneClass = zone.status === 'Critical' ? 'zone-critical' : zone.status === 'Warning' ? 'zone-warning' : '';
        const barColor = zone.status === 'Critical' ? 'bg-danger' : zone.status === 'Warning' ? 'bg-warning' : 'bg-primary';
        return `
          <div class="col-md-6 col-xl-4">
            <div class="pg-card p-3 zone-card ${zoneClass}">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="fw-bold text-navy mb-0">${escapeHtml(zone.name)}</h6>${statusBadge(zone.status)}
              </div>
              <div class="row g-2 small text-muted mb-2">
                <div class="col-4"><div class="text-uppercase">Load</div><strong class="text-navy">${formatNumber(zone.load_mw)} MW</strong></div>
                <div class="col-4"><div class="text-uppercase">Voltage</div><strong class="text-navy">${formatNumber(zone.voltage_kv)} kV</strong></div>
                <div class="col-4"><div class="text-uppercase">Frequency</div><strong class="text-navy">${formatNumber(zone.frequency_hz)} Hz</strong></div>
              </div>
              <div class="d-flex justify-content-between small mb-1">
                <span class="text-muted">Capacity (${formatNumber(zone.capacity_mw)} MW)</span>
                <span class="fw-semibold">${percent}%</span>
              </div>
              <div class="progress" style="height:6px"><div class="progress-bar ${barColor}" style="width:${percent}%"></div></div>
              <div class="small text-muted mt-2">${formatNumber(zone.customer_count, 0)} linked customers · updated ${escapeHtml(formatDate(zone.updated_at))}</div>
            </div>
          </div>`;
      }).join('')
      : '<div class="col-12 text-muted text-center py-4">No grid zones are available.</div>';

    const analytics = data.analytics;
    elements.gridAnalytics.textContent = analytics
      ? `${formatNumber(analytics.customerStats.totalCustomers, 0)} customers · ${formatNumber(analytics.billingStats.paidBills, 0)} paid bill records · ${formatNumber(analytics.outageStats.inProgressOutages, 0)} outages in progress`
      : 'No grid analytics are available.';

    const selectedId = elements.telemetryZone.value;
    if (data.zones.length) {
      elements.telemetryZone.value = data.zones.some(zone => zone.id === selectedId) ? selectedId : data.zones[0].id;
    }
  }

  function renderTelemetry() {
    destroyChart('telemetry');
    const rows = data.telemetry.slice(0, 100).reverse();
    if (!rows.length) {
      elements.telemetryCanvas.classList.add('d-none');
      elements.telemetryEmpty.classList.remove('d-none');
      elements.telemetryEmpty.textContent = 'No telemetry records are available for this zone.';
      return;
    }
    if (typeof window.Chart !== 'function') {
      elements.telemetryCanvas.classList.add('d-none');
      elements.telemetryEmpty.classList.remove('d-none');
      elements.telemetryEmpty.textContent = 'The telemetry chart could not be loaded.';
      return;
    }
    elements.telemetryCanvas.classList.remove('d-none');
    elements.telemetryEmpty.classList.add('d-none');
    data.charts.telemetry = new window.Chart(elements.telemetryCanvas, {
      type: 'line',
      data: {
        labels: rows.map(row => formatDate(row.observed_at)),
        datasets: [{
          label: 'Simulated Load (MW)',
          data: rows.map(row => Number(row.load_mw)),
          borderColor: '#0ea5e9',
          backgroundColor: 'rgba(14, 165, 233, 0.14)',
          fill: true,
          tension: 0.25
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, grid: { color: '#f1f5f9' } }, x: { grid: { display: false } } }
      }
    });
  }

  async function loadZoneTelemetry(zoneId) {
    if (!zoneId) return;
    data.telemetryZoneId = zoneId;
    const requestId = ++data.telemetryRequestId;
    elements.telemetryRetry.disabled = true;
    elements.telemetryRetry.classList.add('d-none');
    elements.telemetryMessage.textContent = 'Loading simulated telemetry records...';
    try {
      const response = await PG_API.request(`/grid/zones/${encodeURIComponent(zoneId)}/telemetry`);
      if (requestId !== data.telemetryRequestId) return;
      data.telemetry = asArray(response, 'telemetry');
      renderTelemetry();
      elements.telemetryMessage.textContent = `Telemetry type: ${response.telemetryType || 'simulated'}; not a physical hardware feed.`;
    } catch (error) {
      if (requestId !== data.telemetryRequestId) return;
      if (handleUnauthorized(error)) return;
      elements.telemetryMessage.textContent = error.message;
      elements.telemetryRetry.classList.remove('d-none');
    } finally {
      elements.telemetryRetry.disabled = false;
    }
  }

  function renderCustomers() {
    const query = elements.customerSearch.value.trim().toLowerCase();
    const area = elements.customerAreaFilter.value;
    const filtered = data.customers.filter(customer => {
      if (area !== 'All' && customer.area !== area) return false;
      const meterText = metersForCustomer(customer.id).map(meter => meter.meter_number).join(' ').toLowerCase();
      const fields = [customer.public_code, customer.name, customer.email, customer.phone, customer.area, meterText];
      return !query || fields.some(value => String(value || '').toLowerCase().includes(query));
    });
    elements.customersBody.innerHTML = filtered.length
      ? filtered.map(customer => {
        const customerMeters = metersForCustomer(customer.id);
        const meterLabel = customerMeters.length
          ? customerMeters.map(meter => meter.meter_number).join(', ')
          : 'No meter';
        const customerUsage = data.consumption
          .filter(record => record.customer_id === customer.id)
          .map(record => Number(record.units_kwh))
          .filter(Number.isFinite);
        const usageLabel = customerUsage.length
          ? formatUnits(customerUsage.reduce((total, units) => total + units, 0))
          : 'No records';
        return `
          <tr>
            <td class="fw-semibold text-navy">${escapeHtml(customer.public_code || customer.id)}</td>
            <td><div class="fw-semibold">${escapeHtml(customer.name)}</div><div class="small text-muted">${escapeHtml(customer.email)}</div></td>
            <td><code>${escapeHtml(meterLabel)}</code></td>
            <td>${escapeHtml(customer.area)}</td>
            <td>${escapeHtml(customer.customer_type)}</td>
            <td>${escapeHtml(usageLabel)}</td>
            <td>${statusBadge(customer.status)}</td>
            <td><div class="d-flex gap-1">
              <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" data-action="customer-details" data-id="${escapeHtml(customer.id)}">Details</button>
              ${isAdmin ? `<button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" data-action="customer-edit" data-id="${escapeHtml(customer.id)}"><i class="bi bi-pencil"></i> Edit</button>` : ''}
            </div></td>
          </tr>`;
      }).join('')
      : emptyRow(8, data.customers.length ? 'No matching customers found.' : 'No customer records are available.');
  }

  function renderMeters() {
    elements.metersBody.innerHTML = data.meters.length
      ? data.meters.map(meter => {
        const customer = data.customers.find(record => record.id === meter.customer_id);
        return `
          <tr>
            <td class="fw-semibold text-navy">${escapeHtml(meter.meter_number)}</td>
            <td>${escapeHtml(customer ? `${customer.name} (${customer.public_code})` : 'Customer unavailable')}</td>
            <td>${escapeHtml(formatDate(meter.installed_at))}</td>
            <td>${statusBadge(meter.status)}</td>
            <td>${isAdmin ? `<div class="d-flex gap-2 align-items-center">
              <select class="form-select form-select-sm" data-meter-status>
                ${['Active', 'Inactive', 'Maintenance'].map(status => `<option${meter.status === status ? ' selected' : ''}>${status}</option>`).join('')}
              </select>
              <button type="button" class="btn btn-sm btn-outline-primary" data-action="meter-status" data-id="${escapeHtml(meter.id)}">Save</button>
            </div>` : '<span class="text-muted small">Read only</span>'}</td>
          </tr>`;
      }).join('')
      : emptyRow(5, 'No meter records are available.');
  }

  function renderReadings() {
    elements.readingsBody.innerHTML = data.readings.length
      ? data.readings.map(reading => `
        <tr>
          <td>${escapeHtml(formatDate(reading.reading_date))}</td>
          <td>${escapeHtml(reading.meter_number)}</td>
          <td>${escapeHtml(reading.customer_code)}</td>
          <td>${escapeHtml(formatUnits(reading.reading_kwh))}</td>
        </tr>
      `).join('')
      : emptyRow(4, 'No meter readings are available.');
  }

  function renderConsumption() {
    elements.consumptionBody.innerHTML = data.consumption.length
      ? data.consumption.map(record => {
        const meter = data.meters.find(row => row.id === record.meter_id);
        return `
          <tr>
            <td>${escapeHtml(formatDate(record.period_start))} – ${escapeHtml(formatDate(record.period_end))}</td>
            <td>${escapeHtml(record.customer_code)}</td>
            <td>${escapeHtml(meter ? meter.meter_number : '—')}</td>
            <td>${escapeHtml(formatUnits(record.units_kwh))}</td>
          </tr>`;
      }).join('')
      : emptyRow(4, 'No electricity consumption records are available.');
  }

  function filteredBills() {
    const filter = elements.billFilter.value;
    return filter === 'All' ? data.bills : data.bills.filter(bill => bill.status === filter);
  }

  function renderBills() {
    const bills = filteredBills();
    elements.billsBody.innerHTML = bills.length
      ? bills.map(bill => `
        <tr>
          <td class="fw-semibold text-navy">${escapeHtml(bill.public_code || bill.id)}</td>
          <td>${escapeHtml(bill.customer_name || '—')}<div class="small text-muted">${escapeHtml(bill.customer_id)}</div></td>
          <td>${escapeHtml(bill.billing_month)}</td>
          <td>${escapeHtml(formatUnits(bill.units))}</td>
          <td class="fw-semibold">${escapeHtml(formatCurrency(bill.amount))}</td>
          <td>${statusBadge(bill.status)}</td>
          <td>${escapeHtml(formatDate(bill.paid_date))}</td>
          <td><div class="d-flex gap-1 align-items-center">
            <select class="form-select form-select-sm" data-bill-status aria-label="Bill status">
              ${['Pending', 'Paid', 'Overdue'].map(status => `<option${bill.status === status ? ' selected' : ''}>${status}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-sm btn-outline-primary" data-action="bill-status" data-id="${escapeHtml(bill.id)}">Save</button>
            <button type="button" class="btn btn-sm btn-outline-secondary" data-action="bill-details" data-id="${escapeHtml(bill.id)}" title="Download bill details"><i class="bi bi-download"></i></button>
          </div></td>
        </tr>
      `).join('')
      : emptyRow(8, data.bills.length ? 'No bills match this status.' : 'No bill records are available.');
  }

  function renderPayments() {
    elements.paymentsBody.innerHTML = data.payments.length
      ? data.payments.map(payment => {
        const bill = data.bills.find(record => record.id === payment.bill_id);
        return `
          <tr>
            <td class="fw-semibold text-navy">${escapeHtml(payment.id)}</td>
            <td>${escapeHtml(payment.bill_code || '—')}</td>
            <td>${escapeHtml(bill ? bill.customer_name : '—')}</td>
            <td>${statusBadge(payment.status)}</td>
            <td>${escapeHtml(formatDate(payment.recorded_at))}</td>
            <td><div class="d-flex gap-1 align-items-center">
              <select class="form-select form-select-sm" data-payment-status aria-label="Payment status">
                ${['Not Paid', 'Recorded', 'Failed'].map(status => `<option${payment.status === status ? ' selected' : ''}>${status}</option>`).join('')}
              </select>
              <button type="button" class="btn btn-sm btn-outline-primary" data-action="payment-status" data-id="${escapeHtml(payment.bill_id)}">Save</button>
            </div></td>
          </tr>`;
      }).join('')
      : emptyRow(6, 'No payment status records are available.');
  }

  function renderOutages() {
    elements.outagesBody.innerHTML = data.outages.length
      ? data.outages.map(outage => `
        <tr>
          <td class="fw-semibold text-navy">${escapeHtml(outage.public_code || outage.id)}</td>
          <td>${escapeHtml(outage.area)}</td>
          <td>${formatNumber(outage.affected_count, 0)}</td>
          <td class="small">${escapeHtml(outage.reason)}</td>
          <td class="small">${escapeHtml(outage.eta || '—')}</td>
          <td>${statusBadge(outage.status)}</td>
          <td><div class="d-flex gap-1 align-items-center">
            <select class="form-select form-select-sm" data-outage-status aria-label="Outage status">
              ${['Reported', 'In Progress', 'Resolved'].map(status => `<option${outage.status === status ? ' selected' : ''}>${status}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-sm btn-outline-primary" data-action="outage-status" data-id="${escapeHtml(outage.id)}">Save</button>
          </div></td>
        </tr>
      `).join('')
      : emptyRow(7, 'No outage records are available.');
  }

  function renderStaff() {
    if (!isAdmin) {
      elements.staffBody.innerHTML = emptyRow(5, 'Staff directory access is restricted to admins.');
      return;
    }
    const staff = data.users.filter(user => user.role === 'admin' || user.role === 'officer');
    elements.staffBody.innerHTML = staff.length
      ? staff.map(user => {
        const active = Boolean(user.is_active);
        const canChange = user.id !== session.id;
        return `
          <tr>
            <td class="fw-semibold">${escapeHtml(user.name)}</td>
            <td>${escapeHtml(user.email)}</td>
            <td>${escapeHtml(user.role === 'officer' ? 'Electricity Officer' : 'Admin')}</td>
            <td>${statusBadge(active ? 'Active' : 'Inactive')}</td>
            <td>${canChange
              ? `<button type="button" class="btn btn-sm btn-outline-${active ? 'danger' : 'success'}" data-action="user-active" data-id="${escapeHtml(user.id)}" data-active="${String(!active)}">${active ? 'Deactivate' : 'Activate'}</button>`
              : '<span class="small text-muted">Current account</span>'}</td>
          </tr>`;
      }).join('')
      : emptyRow(5, 'No staff accounts are available.');
  }

  function renderAssignments() {
    const assignments = data.assignments;
    elements.assignmentsBody.innerHTML = assignments.length
      ? assignments.map(assignment => `
        <tr>
          <td>${escapeHtml(assignment.outage_code || assignment.outage_id)}</td>
          <td>${escapeHtml(assignment.officer_name || assignment.officer_id)}</td>
          <td>${statusBadge(assignment.status)}</td>
          <td>${escapeHtml(formatDate(assignment.assigned_at))}</td>
          <td><div class="d-flex gap-1 align-items-center">
            <select class="form-select form-select-sm" data-assignment-status aria-label="Assignment status">
              ${['Assigned', 'In Progress', 'Completed'].map(status => `<option${assignment.status === status ? ' selected' : ''}>${status}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-sm btn-outline-primary" data-action="assignment-status" data-id="${escapeHtml(assignment.id)}">Save</button>
          </div></td>
        </tr>
      `).join('')
      : emptyRow(5, 'No outage assignments are available.');
  }

  function renderAll() {
    populateFormSelects();
    renderOverview();
    renderConsumptionChart('monthly');
    renderReportConsumptionChart(data.reportPeriod);
    renderAreaChart();
    renderRevenueChart();
    renderZones();
    renderCustomers();
    renderMeters();
    renderReadings();
    renderConsumption();
    renderBills();
    renderPayments();
    renderOutages();
    renderStaff();
    renderAssignments();
  }

  async function loadDashboardData() {
    elements.retry.disabled = true;
    setNotice('Loading operational data...', 'info', false);
    try {
      const endpoints = [
        '/dashboard/summary', '/customers', '/meters', '/readings', '/consumption',
        '/bills', '/payments', '/outages', '/assignments', '/grid/zones',
        '/grid/analytics', '/activities'
      ];
      if (isAdmin) endpoints.push('/users');
      const responses = await Promise.all(endpoints.map(endpoint => PG_API.request(endpoint)));
      let index = 0;
      const summaryResponse = responses[index++];
      if (!summaryResponse || !summaryResponse.summary) throw new Error('The server returned an invalid dashboard summary.');
      data.summary = summaryResponse.summary;
      data.customers = asArray(responses[index++], 'customers');
      data.meters = asArray(responses[index++], 'meters');
      data.readings = asArray(responses[index++], 'readings');
      data.consumption = asArray(responses[index++], 'consumption');
      data.bills = asArray(responses[index++], 'bills');
      data.payments = asArray(responses[index++], 'payments');
      data.outages = asArray(responses[index++], 'outages');
      data.assignments = asArray(responses[index++], 'assignments');
      data.zones = asArray(responses[index++], 'zones');
      const analyticsResponse = responses[index++];
      if (!analyticsResponse || !analyticsResponse.customerStats ||
          !analyticsResponse.billingStats || !analyticsResponse.outageStats) {
        throw new Error('The server returned invalid grid analytics.');
      }
      data.analytics = analyticsResponse;
      data.activities = asArray(responses[index++], 'activities');
      data.users = isAdmin ? asArray(responses[index], 'users') : [];
      renderAll();
      elements.notice.classList.add('d-none');
      if (data.zones.length) loadZoneTelemetry(elements.telemetryZone.value);
    } catch (error) {
      if (handleUnauthorized(error)) return;
      setNotice(`${error.message} Dashboard data could not be loaded.`, 'danger', true);
    } finally {
      elements.retry.disabled = false;
    }
  }

  const customerModal = new window.bootstrap.Modal(byId('customerModal'));
  const customerDetailsModal = new window.bootstrap.Modal(elements.customerDetailsModal);

  function prepareCustomerForm(customer) {
    elements.customerForm.reset();
    elements.customerFormMessage.textContent = '';
    elements.customerId.value = customer ? customer.id : '';
    elements.customerModalTitle.textContent = customer ? `Edit Customer (${customer.public_code || customer.id})` : 'Add Customer';
    elements.customerAddressGroup.classList.toggle('d-none', !customer);
    if (customer) {
      elements.customerName.value = customer.name || '';
      elements.customerPhone.value = customer.phone || '';
      elements.customerEmail.value = customer.email || '';
      elements.customerArea.value = customer.area || '';
      elements.customerType.value = customer.customer_type || 'Residential';
      elements.customerStatus.value = customer.status || 'Active';
      elements.customerAddress.value = customer.address || '';
    }
  }

  async function loadCustomerDetails(customerId) {
    elements.customerDetailsTitle.textContent = 'Customer Details';
    elements.customerDetailsMessage.textContent = 'Loading customer details...';
    elements.customerDetailsRetry.classList.add('d-none');
    elements.customerDetailsContent.innerHTML = '';
    try {
      const encodedId = encodeURIComponent(customerId);
      const [profileResponse, metersResponse, consumptionResponse] = await Promise.all([
        PG_API.request(`/customers/${encodedId}`),
        PG_API.request(`/customers/${encodedId}/meters`),
        PG_API.request(`/customers/${encodedId}/consumption`)
      ]);
      const customer = profileResponse.customer;
      const meters = asArray(metersResponse, 'meters');
      const consumption = asArray(consumptionResponse, 'consumption');
      if (!customer) throw new Error('The server returned an invalid customer profile.');
      elements.customerDetailsTitle.textContent = customer.public_code || customer.name || 'Customer Details';
      elements.customerDetailsMessage.textContent = '';
      elements.customerDetailsContent.innerHTML = `
        <dl class="row">
          <dt class="col-sm-3">Name</dt><dd class="col-sm-9">${escapeHtml(customer.name)}</dd>
          <dt class="col-sm-3">Email</dt><dd class="col-sm-9">${escapeHtml(customer.email)}</dd>
          <dt class="col-sm-3">Phone</dt><dd class="col-sm-9">${escapeHtml(customer.phone)}</dd>
          <dt class="col-sm-3">Area / Address</dt><dd class="col-sm-9">${escapeHtml(customer.area)} · ${escapeHtml(customer.address)}</dd>
          <dt class="col-sm-3">Type / Status</dt><dd class="col-sm-9">${escapeHtml(customer.customer_type)} · ${escapeHtml(customer.status)}</dd>
        </dl>
        <h6 class="fw-bold mt-3">Meters</h6>
        <div class="table-responsive"><table class="table table-sm">
          <thead><tr><th>Meter</th><th>Status</th><th>Installed</th></tr></thead>
          <tbody>${meters.length ? meters.map(meter => `<tr><td>${escapeHtml(meter.meter_number)}</td><td>${statusBadge(meter.status)}</td><td>${escapeHtml(formatDate(meter.installed_at))}</td></tr>`).join('') : emptyRow(3, 'No meters assigned.')}</tbody>
        </table></div>
        <h6 class="fw-bold mt-3">Consumption Periods</h6>
        <div class="table-responsive"><table class="table table-sm">
          <thead><tr><th>Period</th><th>Units</th></tr></thead>
          <tbody>${consumption.length ? consumption.map(record => `<tr><td>${escapeHtml(formatDate(record.period_start))} – ${escapeHtml(formatDate(record.period_end))}</td><td>${escapeHtml(formatUnits(record.units_kwh))}</td></tr>`).join('') : emptyRow(2, 'No consumption records.')}</tbody>
        </table></div>`;
    } catch (error) {
      if (handleUnauthorized(error)) return;
      elements.customerDetailsMessage.textContent = error.message;
      elements.customerDetailsRetry.classList.remove('d-none');
    }
  }

  async function saveStatus(button, endpoint, body, successMessage) {
    button.disabled = true;
    try {
      await PG_API.request(endpoint, { method: 'PATCH', body: JSON.stringify(body) });
      pgToast(successMessage, 'success');
      await loadDashboardData();
    } catch (error) {
      showMutationError(error);
    } finally {
      button.disabled = false;
    }
  }

  function downloadBillDetails(billId) {
    const bill = data.bills.find(record => record.id === billId);
    if (!bill) return;
    const content = [
      'PowerGrid bill details',
      'Payment is not processed by this portal.',
      `Invoice: ${bill.public_code || bill.id}`,
      `Customer: ${bill.customer_name || '—'}`,
      `Billing month: ${bill.billing_month || '—'}`,
      `Units: ${formatUnits(bill.units)}`,
      `Amount: ${formatCurrency(bill.amount)}`,
      `Due date: ${formatDate(bill.due_date)}`,
      `Status: ${bill.status || '—'}`,
      `Paid date: ${formatDate(bill.paid_date)}`
    ].join('\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${String(bill.public_code || bill.id).replace(/[^a-z0-9_-]/gi, '_')}-details.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    pgToast('Bill details downloaded.', 'info');
  }

  async function handleTableAction(event, table) {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    const id = button.dataset.id;
    const row = button.closest('tr');
    if (action === 'customer-details') {
      elements.customerDetailsModal.dataset.customerId = id;
      customerDetailsModal.show();
      await loadCustomerDetails(id);
      return;
    }
    if (action === 'customer-edit' && isAdmin) {
      const customer = data.customers.find(record => record.id === id);
      if (!customer) return;
      prepareCustomerForm(customer);
      customerModal.show();
      return;
    }
    if (action === 'bill-details') {
      downloadBillDetails(id);
      return;
    }
    if (action === 'meter-status' && isAdmin) {
      const select = row.querySelector('[data-meter-status]');
      await saveStatus(button, `/meters/${encodeURIComponent(id)}/status`, { status: select.value }, 'Meter status updated.');
      return;
    }
    if (action === 'bill-status') {
      const select = row.querySelector('[data-bill-status]');
      await saveStatus(button, `/bills/${encodeURIComponent(id)}/status`, { status: select.value }, 'Bill status recorded.');
      return;
    }
    if (action === 'payment-status') {
      const select = row.querySelector('[data-payment-status]');
      await saveStatus(button, `/payments/${encodeURIComponent(id)}/status`, { status: select.value }, 'Payment status recorded; no money was transferred.');
      return;
    }
    if (action === 'outage-status') {
      const select = row.querySelector('[data-outage-status]');
      await saveStatus(button, `/outages/${encodeURIComponent(id)}/status`, { status: select.value }, 'Outage status updated.');
      return;
    }
    if (action === 'assignment-status') {
      const select = row.querySelector('[data-assignment-status]');
      await saveStatus(button, `/assignments/${encodeURIComponent(id)}/status`, { status: select.value }, 'Assignment status updated.');
      return;
    }
    if (action === 'user-active' && isAdmin) {
      await saveStatus(button, `/users/${encodeURIComponent(id)}/active`, { active: button.dataset.active === 'true' }, 'Staff account status updated.');
    }
  }

  async function submitForm(form, button, feedback, submit) {
    button.disabled = true;
    setFormMessage(feedback, '');
    try {
      await submit();
      setFormMessage(feedback, 'Saved successfully.', 'success');
      await loadDashboardData();
    } catch (error) {
      showMutationError(error, feedback);
    } finally {
      button.disabled = false;
    }
  }

  renderIdentity();
  byId('adminMonthlyChartEmpty').textContent = 'No consumption records are available.';
  elements.staffBody.innerHTML = isAdmin
    ? emptyRow(5, 'Loading staff...')
    : emptyRow(5, 'Staff directory access is restricted to admins.');

  elements.retry.addEventListener('click', loadDashboardData);
  elements.customerSearch.addEventListener('input', renderCustomers);
  elements.customerAreaFilter.addEventListener('change', renderCustomers);
  elements.billFilter.addEventListener('change', renderBills);
  elements.consumptionCustomerSelect.addEventListener('change', populateCustomerMeterOptions);
  elements.telemetryZone.addEventListener('change', () => loadZoneTelemetry(elements.telemetryZone.value));
  elements.telemetryRetry.addEventListener('click', () => loadZoneTelemetry(data.telemetryZoneId));
  elements.customerDetailsRetry.addEventListener('click', () => {
    const customerId = elements.customerDetailsModal.dataset.customerId;
    if (customerId) loadCustomerDetails(customerId);
  });

  elements.customersBody.addEventListener('click', event => handleTableAction(event, elements.customersBody));
  elements.metersBody.addEventListener('click', event => handleTableAction(event, elements.metersBody));
  elements.billsBody.addEventListener('click', event => handleTableAction(event, elements.billsBody));
  elements.paymentsBody.addEventListener('click', event => handleTableAction(event, elements.paymentsBody));
  elements.outagesBody.addEventListener('click', event => handleTableAction(event, elements.outagesBody));
  elements.assignmentsBody.addEventListener('click', event => handleTableAction(event, elements.assignmentsBody));
  elements.staffBody.addEventListener('click', event => handleTableAction(event, elements.staffBody));

  elements.customerCreate.addEventListener('click', () => prepareCustomerForm(null));
  elements.customerForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!isAdmin) return;
    const editId = elements.customerId.value;
    const payload = {
      name: elements.customerName.value.trim(),
      email: elements.customerEmail.value.trim(),
      phone: elements.customerPhone.value.trim(),
      area: elements.customerArea.value.trim(),
      status: elements.customerStatus.value
    };
    if (editId) {
      payload.address = elements.customerAddress.value.trim();
      payload.customer_type = elements.customerType.value;
    } else {
      payload.type = elements.customerType.value;
    }
    const button = elements.customerForm.querySelector('button[type="submit"]');
    await submitForm(elements.customerForm, button, elements.customerFormMessage, async () => {
      await PG_API.request(editId ? `/customers/${encodeURIComponent(editId)}` : '/customers', {
        method: editId ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });
      customerModal.hide();
      pgToast(editId ? 'Customer profile updated.' : 'Customer profile created; no login account was created.', 'success');
    });
  });

  elements.meterForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!isAdmin) return;
    const button = elements.meterForm.querySelector('button[type="submit"]');
    await submitForm(elements.meterForm, button, elements.meterFormMessage, async () => {
      await PG_API.request('/meters', {
        method: 'POST',
        body: JSON.stringify({ customerId: elements.meterCustomerSelect.value, meterNumber: elements.meterNumberInput.value.trim() })
      });
      elements.meterForm.reset();
      pgToast('Meter record created. This does not connect physical hardware.', 'success');
    });
  });

  elements.readingForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = elements.readingForm.querySelector('button[type="submit"]');
    await submitForm(elements.readingForm, button, elements.readingFormMessage, async () => {
      await PG_API.request('/readings', {
        method: 'POST',
        body: JSON.stringify({
          meterId: elements.readingMeterSelect.value,
          readingKwh: Number(elements.readingValueInput.value),
          readingDate: elements.readingDateInput.value
        })
      });
      elements.readingForm.reset();
      pgToast('Meter reading stored.', 'success');
    });
  });

  elements.consumptionForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = elements.consumptionForm.querySelector('button[type="submit"]');
    await submitForm(elements.consumptionForm, button, elements.consumptionFormMessage, async () => {
      await PG_API.request('/consumption', {
        method: 'POST',
        body: JSON.stringify({
          customerId: elements.consumptionCustomerSelect.value,
          meterId: elements.consumptionMeterSelect.value,
          periodStart: elements.consumptionStartInput.value,
          periodEnd: elements.consumptionEndInput.value,
          unitsKwh: Number(elements.consumptionUnitsInput.value)
        })
      });
      elements.consumptionForm.reset();
      pgToast('Consumption record stored.', 'success');
    });
  });

  elements.billForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!isAdmin) return;
    const button = elements.billForm.querySelector('button[type="submit"]');
    await submitForm(elements.billForm, button, elements.billFormMessage, async () => {
      await PG_API.request('/bills', {
        method: 'POST',
        body: JSON.stringify({
          customerId: elements.billCustomerSelect.value,
          billingMonth: elements.billMonthInput.value.trim(),
          units: Number(elements.billUnitsInput.value),
          rate: Number(elements.billRateInput.value),
          amount: Number(elements.billAmountInput.value),
          dueDate: elements.billDueDateInput.value
        })
      });
      elements.billForm.reset();
      pgToast('Bill record created; payment was not processed.', 'success');
    });
  });

  elements.outageForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = elements.outageForm.querySelector('button[type="submit"]');
    await submitForm(elements.outageForm, button, elements.outageFormMessage, async () => {
      await PG_API.request('/outages', {
        method: 'POST',
        body: JSON.stringify({
          area: elements.outageArea.value.trim(),
          affectedCount: Number(elements.outageAffected.value),
          reason: elements.outageReason.value.trim()
        })
      });
      elements.outageForm.reset();
      pgToast('Outage report stored; ETA is assigned by the API.', 'success');
    });
  });

  elements.staffForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!isAdmin) return;
    const button = elements.staffForm.querySelector('button[type="submit"]');
    const password = elements.staffPassword.value;
    await submitForm(elements.staffForm, button, elements.staffFormMessage, async () => {
      await PG_API.request('/users', {
        method: 'POST',
        body: JSON.stringify({
          name: elements.staffName.value.trim(),
          email: elements.staffEmail.value.trim(),
          password,
          role: elements.staffRole.value,
          department: elements.staffDepartment.value.trim()
        })
      });
      elements.staffForm.reset();
      pgToast('Staff account created.', 'success');
    });
  });

  elements.assignmentForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!isAdmin) return;
    const button = elements.assignmentForm.querySelector('button[type="submit"]');
    await submitForm(elements.assignmentForm, button, elements.assignmentFormMessage, async () => {
      await PG_API.request('/assignments', {
        method: 'POST',
        body: JSON.stringify({
          outageId: elements.assignmentOutage.value,
          officerId: elements.assignmentOfficer.value
        })
      });
      elements.assignmentForm.reset();
      pgToast('Outage assignment created.', 'success');
    });
  });

  document.querySelectorAll('[data-report-period]').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelectorAll('[data-report-period]').forEach(item => item.classList.remove('active'));
      button.classList.add('active');
      data.reportPeriod = button.dataset.reportPeriod;
      elements.reportTitle.textContent = `${data.reportPeriod[0].toUpperCase()}${data.reportPeriod.slice(1)} Electricity Consumption (kWh)`;
      renderReportConsumptionChart(data.reportPeriod);
    });
  });

  await loadDashboardData();
});
