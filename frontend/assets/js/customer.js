/* =========================================================
   PowerGrid - Customer Dashboard Logic
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  pgInitSidebar();

  const session = window.PG_API ? PG_API.requireRoles(['customer']) : pgGetSession();
  if (!session) return;
  const customers = pgGet(PG_KEYS.CUSTOMERS);
  const currentCustomer = (session && session.customerId)
    ? (customers.find(c => c.id === session.customerId) || customers[0])
    : customers[0];

  if (currentCustomer) {
    document.getElementById('custNameDisplay').textContent = currentCustomer.name;
    document.getElementById('custMeterDisplay').textContent = currentCustomer.meterNo;
    document.getElementById('topbarMeter').textContent = currentCustomer.meterNo;
    const initials = currentCustomer.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
    document.getElementById('custAvatar').textContent = initials;
  }

  function getMyBills() {
    const bills = pgGet(PG_KEYS.BILLS);
    const mine = bills.filter(b => b.customerId === currentCustomer.id);
    return mine.length ? mine : bills.slice(0, 3);
  }

  function renderBills() {
    const bills = getMyBills();
    const recentBody = document.getElementById('custRecentBillsBody');
    const allBody = document.getElementById('custAllBillsBody');

    const latest = bills[0];
    if (latest) {
      document.getElementById('kpiCurrUnits').textContent = `${latest.units} kWh`;
      document.getElementById('kpiCurrBill').textContent = pgFormatCurrency(latest.amount);
      document.getElementById('kpiPayStatus').innerHTML = pgStatusBadge(latest.status);
    }

    recentBody.innerHTML = bills.slice(0, 4).map(b => `
      <tr>
        <td class="fw-semibold text-navy">${b.id}</td>
        <td>${b.month}</td>
        <td>${b.units} kWh</td>
        <td class="fw-semibold">${pgFormatCurrency(b.amount)}</td>
        <td>${pgStatusBadge(b.status)}</td>
        <td>
          ${b.status !== 'Paid'
            ? `<button class="btn btn-sm btn-primary py-0 px-2" onclick="payCustomerBill('${b.id}')">Pay</button>`
            : `<button class="btn btn-sm btn-outline-secondary py-0 px-2" onclick="pgDownloadInvoice('${b.id}')"><i class="bi bi-download"></i></button>`}
        </td>
      </tr>
    `).join('');

    allBody.innerHTML = bills.map(b => `
      <tr>
        <td class="fw-semibold text-navy">${b.id}</td>
        <td>${b.month}</td>
        <td>${b.units} kWh</td>
        <td class="fw-semibold">${pgFormatCurrency(b.amount)}</td>
        <td>${b.dueDate}</td>
        <td>${pgStatusBadge(b.status)}</td>
        <td>
          <div class="d-flex gap-1">
            ${b.status !== 'Paid'
              ? `<button class="btn btn-sm btn-primary" onclick="payCustomerBill('${b.id}')">Pay Now</button>`
              : ''}
            <button class="btn btn-sm btn-outline-secondary" onclick="pgDownloadInvoice('${b.id}')">
              <i class="bi bi-download me-1"></i>Invoice
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  window.payCustomerBill = function (billId) {
    const bills = pgGet(PG_KEYS.BILLS);
    const idx = bills.findIndex(b => b.id === billId);
    if (idx !== -1) {
      bills[idx].status = 'Paid';
      bills[idx].paidDate = new Date().toISOString().split('T')[0];
      pgSet(PG_KEYS.BILLS, bills);
      pgAddActivity(`${currentCustomer.name} paid invoice ${billId} (${pgFormatCurrency(bills[idx].amount)})`, 'bi-receipt', 'success');
      renderBills();
      pgToast(`Payment successful for ${billId}!`, 'success');
    }
  };

  function renderOutages() {
    const outages = pgGet(PG_KEYS.OUTAGES);
    const feed = document.getElementById('custOutageFeed');
    const tbody = document.getElementById('custOutageTableBody');

    feed.innerHTML = outages.slice(0, 3).map(o => `
      <div class="p-3 rounded-3 border bg-light">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <strong class="small text-navy">${o.area}</strong>
          ${pgStatusBadge(o.status)}
        </div>
        <div class="small text-muted mb-1">${o.reason}</div>
        <div class="small fw-medium text-pg-blue"><i class="bi bi-clock me-1"></i>ETA: ${o.eta}</div>
      </div>
    `).join('');

    tbody.innerHTML = outages.map(o => `
      <tr>
        <td class="fw-semibold text-navy">${o.id}</td>
        <td>${o.area}</td>
        <td>${o.reason}</td>
        <td>${o.eta}</td>
        <td>${pgStatusBadge(o.status)}</td>
      </tr>
    `).join('');
  }

  document.getElementById('custReportOutageForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const area = document.getElementById('custOutageArea').value;
    const reason = document.getElementById('custOutageReason').value.trim();
    if (!reason) return;

    const outages = pgGet(PG_KEYS.OUTAGES);
    const newId = 'OUT-' + (301 + outages.length);
    outages.unshift({
      id: newId,
      area,
      affected: Math.floor(20 + Math.random() * 140),
      reportedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      reason,
      eta: 'Pending Assessment',
      status: 'Reported',
      reportedBy: currentCustomer.name
    });
    pgSet(PG_KEYS.OUTAGES, outages);
    pgAddActivity(`Outage ${newId} reported by ${currentCustomer.name} in ${area}`, 'bi-exclamation-triangle', 'warning');
    e.target.reset();
    renderOutages();
    pgToast(`Outage report ${newId} submitted.`, 'warning');
  });

  // Charts
  new Chart(document.getElementById('custMonthlyChart'), {
    type: 'bar',
    data: {
      labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      datasets: [{
        label: 'Consumption (kWh)',
        data: [380, 445, 410, 465, 392, 428],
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

  new Chart(document.getElementById('custApplianceChart'), {
    type: 'doughnut',
    data: {
      labels: ['HVAC / Cooling', 'Lighting', 'Water Heater', 'Appliances', 'EV Charger'],
      datasets: [{
        data: [38, 16, 18, 16, 12],
        backgroundColor: ['#0b192c', '#2563eb', '#0ea5e9', '#38bdf8', '#94a3b8'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, padding: 12 } } }
    }
  });

  renderBills();
  renderOutages();
});
