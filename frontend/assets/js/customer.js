/* =========================================================
   PowerGrid - Customer Dashboard Logic
   ========================================================= */

document.addEventListener('DOMContentLoaded', async () => {
  const session = await pgAuthenticateDashboard(['customer']);
  if (!session) return;
  pgInitSidebar();

  const elements = {
    notice: document.getElementById('customerDataNotice'),
    noticeMessage: document.getElementById('customerDataMessage'),
    retry: document.getElementById('customerDataRetry'),
    name: document.getElementById('custNameDisplay'),
    avatar: document.getElementById('custAvatar'),
    meter: document.getElementById('custMeterDisplay'),
    topbarMeter: document.getElementById('topbarMeter'),
    status: document.getElementById('custStatusBadge'),
    profile: document.getElementById('custProfileDetails'),
    meterDetails: document.getElementById('custMeterDetails'),
    consumptionKpi: document.getElementById('kpiCurrUnits'),
    billKpi: document.getElementById('kpiCurrBill'),
    billNote: document.getElementById('kpiBillNote'),
    meterKpi: document.getElementById('kpiPrevUnits'),
    meterNote: document.getElementById('kpiMeterNote'),
    paymentKpi: document.getElementById('kpiPayStatus'),
    paymentNote: document.getElementById('kpiPaymentNote'),
    recentBills: document.getElementById('custRecentBillsBody'),
    allBills: document.getElementById('custAllBillsBody'),
    payments: document.getElementById('custPaymentsBody'),
    outageFeed: document.getElementById('custOutageFeed'),
    outages: document.getElementById('custOutageTableBody'),
    outageForm: document.getElementById('custReportOutageForm'),
    outageArea: document.getElementById('custOutageArea'),
    outageReason: document.getElementById('custOutageReason'),
    outageFormMessage: document.getElementById('custOutageFormMessage'),
    monthlyChart: document.getElementById('custMonthlyChart'),
    monthlyChartEmpty: document.getElementById('custMonthlyChartEmpty')
  };

  const data = {
    customer: null,
    meters: [],
    consumption: [],
    bills: [],
    payments: [],
    outages: [],
    monthlyChart: null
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

  function formatDate(value) {
    if (!value) return '—';
    const raw = String(value);
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return raw;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime())
      ? raw
      : new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
  }

  function formatUnits(value) {
    const units = Number(value);
    return Number.isFinite(units)
      ? `${units.toLocaleString('en-US', { maximumFractionDigits: 2 })} kWh`
      : '—';
  }

  function setNotice(message, type, canRetry) {
    elements.notice.className = `alert alert-${type} d-flex justify-content-between align-items-center gap-3`;
    elements.noticeMessage.textContent = message;
    elements.retry.classList.toggle('d-none', !canRetry);
  }

  function emptyRow(columns, message) {
    return `<tr><td colspan="${columns}" class="text-center text-muted py-4">${escapeHtml(message)}</td></tr>`;
  }

  function renderProfile() {
    const customer = data.customer;
    const customerName = customer.name || 'Customer';
    const initials = customerName.trim().split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();
    const firstMeter = data.meters[0];

    elements.name.textContent = customerName;
    elements.avatar.textContent = initials || '—';
    elements.meter.textContent = firstMeter ? firstMeter.meter_number : 'No meter assigned';
    elements.topbarMeter.textContent = firstMeter ? firstMeter.meter_number : 'No meter assigned';
    elements.status.textContent = customer.status || 'Status unavailable';
    elements.status.classList.remove('d-none');
    elements.profile.innerHTML = [
      `<span class="me-3"><strong>Customer:</strong> ${escapeHtml(customer.public_code || customer.id || '—')}</span>`,
      `<span class="me-3"><strong>Email:</strong> ${escapeHtml(customer.email || '—')}</span>`,
      `<span class="me-3"><strong>Phone:</strong> ${escapeHtml(customer.phone || '—')}</span>`,
      `<span class="me-3"><strong>Area:</strong> ${escapeHtml(customer.area || '—')}</span>`,
      `<span><strong>Address:</strong> ${escapeHtml(customer.address || '—')}</span>`
    ].join('');
    elements.meterDetails.innerHTML = data.meters.length
      ? data.meters.map(meter =>
        `<div><strong>${escapeHtml(meter.meter_number || 'Meter')}</strong> ${statusBadge(meter.status)}</div>`
      ).join('')
      : '<span>No meter records are assigned to this account.</span>';
  }

  function renderMetrics() {
    const validConsumption = data.consumption
      .map(record => Number(record.units_kwh))
      .filter(units => Number.isFinite(units));
    const latestBill = data.bills[0];
    const latestPayment = data.payments[0];

    elements.consumptionKpi.textContent = validConsumption.length
      ? formatUnits(validConsumption.reduce((total, units) => total + units, 0))
      : 'No records';
    elements.billKpi.textContent = latestBill && Number.isFinite(Number(latestBill.amount))
      ? pgFormatCurrency(latestBill.amount)
      : 'No records';
    elements.billNote.textContent = latestBill
      ? `Due: ${formatDate(latestBill.due_date)}`
      : 'No bill records';
    elements.meterKpi.textContent = String(data.meters.length);
    elements.meterNote.textContent = data.meters.length
      ? `${data.meters.length} meter record${data.meters.length === 1 ? '' : 's'}`
      : 'No meter records';
    elements.paymentKpi.innerHTML = latestPayment ? statusBadge(latestPayment.status) : 'No records';
    elements.paymentNote.textContent = latestPayment
      ? `Latest record: ${formatDate(latestPayment.recorded_at)}`
      : 'No payment status records';
  }

  function renderConsumptionChart() {
    if (data.monthlyChart) {
      data.monthlyChart.destroy();
      data.monthlyChart = null;
    }

    const totalsByMonth = new Map();
    data.consumption.forEach(record => {
      const month = String(record.period_start || '').slice(0, 7);
      const units = Number(record.units_kwh);
      if (/^\d{4}-\d{2}$/.test(month) && Number.isFinite(units)) {
        totalsByMonth.set(month, (totalsByMonth.get(month) || 0) + units);
      }
    });
    const months = Array.from(totalsByMonth.keys()).sort().slice(-6);

    if (!months.length) {
      elements.monthlyChart.classList.add('d-none');
      elements.monthlyChartEmpty.classList.remove('d-none');
      elements.monthlyChartEmpty.textContent = 'No electricity consumption records are available.';
      return;
    }
    if (typeof window.Chart !== 'function') {
      elements.monthlyChart.classList.add('d-none');
      elements.monthlyChartEmpty.classList.remove('d-none');
      elements.monthlyChartEmpty.textContent = 'The consumption chart could not be loaded.';
      return;
    }

    elements.monthlyChart.classList.remove('d-none');
    elements.monthlyChartEmpty.classList.add('d-none');
    data.monthlyChart = new window.Chart(elements.monthlyChart, {
      type: 'bar',
      data: {
        labels: months.map(month => {
          const [year, number] = month.split('-').map(Number);
          return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' })
            .format(new Date(year, number - 1, 1));
        }),
        datasets: [{
          label: 'Consumption (kWh)',
          data: months.map(month => Number(totalsByMonth.get(month).toFixed(2))),
          backgroundColor: '#2563eb',
          borderRadius: 8,
          maxBarThickness: 42
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, grid: { color: '#f1f5f9' } },
          x: { grid: { display: false } }
        }
      }
    });
  }

  function billRows(bills, includeDueDate) {
    const columnCount = includeDueDate ? 7 : 6;
    if (!bills.length) return emptyRow(columnCount, 'No bill records are available.');
    return bills.map(bill => `
      <tr>
        <td class="fw-semibold text-navy">${escapeHtml(bill.public_code || bill.id)}</td>
        <td>${escapeHtml(bill.billing_month || '—')}</td>
        <td>${escapeHtml(formatUnits(bill.units))}</td>
        <td class="fw-semibold">${escapeHtml(Number.isFinite(Number(bill.amount)) ? pgFormatCurrency(bill.amount) : '—')}</td>
        ${includeDueDate ? `<td>${escapeHtml(formatDate(bill.due_date))}</td>` : ''}
        <td>${statusBadge(bill.status)}</td>
        <td>
          <button type="button" class="btn btn-sm btn-outline-secondary" data-bill-id="${escapeHtml(bill.id)}">
            <i class="bi bi-download me-1"></i>Bill details
          </button>
        </td>
      </tr>
    `).join('');
  }

  function renderBills() {
    elements.recentBills.innerHTML = billRows(data.bills.slice(0, 4), false);
    elements.allBills.innerHTML = billRows(data.bills, true);
  }

  function renderPayments() {
    elements.payments.innerHTML = data.payments.length
      ? data.payments.map(payment => `
        <tr>
          <td class="fw-semibold text-navy">${escapeHtml(payment.id)}</td>
          <td>${escapeHtml(payment.bill_code || payment.bill_id || '—')}</td>
          <td>${statusBadge(payment.status)}</td>
          <td>${escapeHtml(formatDate(payment.recorded_at))}</td>
        </tr>
      `).join('')
      : emptyRow(4, 'No payment status records are available.');
  }

  function renderOutages() {
    elements.outageFeed.innerHTML = data.outages.length
      ? data.outages.slice(0, 3).map(outage => `
        <div class="p-3 rounded-3 border bg-light">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <strong class="small text-navy">${escapeHtml(outage.area)}</strong>
            ${statusBadge(outage.status)}
          </div>
          <div class="small text-muted mb-1">${escapeHtml(outage.reason)}</div>
          <div class="small fw-medium text-pg-blue">
            <i class="bi bi-clock me-1"></i>ETA: ${escapeHtml(outage.eta || 'Pending Assessment')}
          </div>
        </div>
      `).join('')
      : '<div class="text-muted small">No outage reports are available.</div>';

    elements.outages.innerHTML = data.outages.length
      ? data.outages.map(outage => `
        <tr>
          <td class="fw-semibold text-navy">${escapeHtml(outage.public_code || outage.id)}</td>
          <td>${escapeHtml(outage.area)}</td>
          <td>${escapeHtml(outage.reason)}</td>
          <td>${escapeHtml(outage.eta || 'Pending Assessment')}</td>
          <td>${statusBadge(outage.status)}</td>
        </tr>
      `).join('')
      : emptyRow(5, 'No outage reports are available.');
  }

  function renderDashboard() {
    renderProfile();
    renderMetrics();
    renderConsumptionChart();
    renderBills();
    renderPayments();
    renderOutages();
  }

  async function loadCustomerData() {
    elements.retry.disabled = true;
    setNotice('Loading your account data...', 'info', false);
    try {
      if (!session.customerId) {
        setNotice('No customer profile is associated with this account. Contact support for assistance.', 'warning', false);
        return;
      }

      const customerPath = `/customers/${encodeURIComponent(session.customerId)}`;
      const [profileResponse, metersResponse, consumptionResponse, billsResponse, paymentsResponse, outagesResponse] =
        await Promise.all([
          PG_API.request(customerPath),
          PG_API.request('/meters'),
          PG_API.request('/consumption'),
          PG_API.request('/bills'),
          PG_API.request('/payments'),
          PG_API.request('/outages')
        ]);

      if (!profileResponse.customer ||
          !Array.isArray(metersResponse.meters) ||
          !Array.isArray(consumptionResponse.consumption) ||
          !Array.isArray(billsResponse.bills) ||
          !Array.isArray(paymentsResponse.payments) ||
          !Array.isArray(outagesResponse.outages)) {
        throw new Error('The server returned an invalid customer dashboard response.');
      }

      data.customer = profileResponse.customer;
      data.meters = metersResponse.meters;
      data.consumption = consumptionResponse.consumption;
      data.bills = billsResponse.bills;
      data.payments = paymentsResponse.payments;
      data.outages = outagesResponse.outages;
      renderDashboard();
      elements.notice.classList.add('d-none');
    } catch (error) {
      if (error.status === 401) {
        PG_API.redirectToLogin();
        return;
      }
      setNotice(`${error.message} Your account data could not be loaded.`, 'danger', true);
    } finally {
      elements.retry.disabled = false;
    }
  }

  function downloadBillDetails(billId) {
    const bill = data.bills.find(record => record.id === billId);
    if (!bill) return;

    const content = [
      'PowerGrid bill details',
      'Payment is not processed by this portal.',
      `Invoice: ${bill.public_code || bill.id}`,
      `Billing month: ${bill.billing_month || '—'}`,
      `Units: ${formatUnits(bill.units)}`,
      `Amount: ${Number.isFinite(Number(bill.amount)) ? pgFormatCurrency(bill.amount) : '—'}`,
      `Due date: ${formatDate(bill.due_date)}`,
      `Status: ${bill.status || '—'}`
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const fileName = String(bill.public_code || bill.id).replace(/[^a-z0-9_-]/gi, '_');
    link.href = url;
    link.download = `${fileName}-details.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    pgToast('Bill details downloaded.', 'info');
  }

  [elements.recentBills, elements.allBills].forEach(tbody => {
    tbody.addEventListener('click', event => {
      const button = event.target.closest('[data-bill-id]');
      if (button) downloadBillDetails(button.dataset.billId);
    });
  });

  elements.retry.addEventListener('click', loadCustomerData);
  elements.outageForm.addEventListener('submit', async event => {
    event.preventDefault();
    const submitButton = elements.outageForm.querySelector('button[type="submit"]');
    const area = elements.outageArea.value.trim();
    const reason = elements.outageReason.value.trim();
    elements.outageFormMessage.classList.add('d-none');
    submitButton.disabled = true;

    try {
      await PG_API.request('/outages', {
        method: 'POST',
        body: JSON.stringify({ area, reason })
      });
      elements.outageForm.reset();
      pgToast('Outage report submitted.', 'success');
      await loadCustomerData();
    } catch (error) {
      if (error.status === 401) {
        PG_API.redirectToLogin();
        return;
      }
      elements.outageFormMessage.textContent = error.message;
      elements.outageFormMessage.classList.remove('d-none');
    } finally {
      submitButton.disabled = false;
    }
  });

  await loadCustomerData();
});
