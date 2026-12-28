/* =========================================================
   PowerGrid - Admin & Officer Dashboard Logic
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  pgInitSidebar();

  const session = window.PG_API ? PG_API.requireRoles(['admin', 'officer']) : pgGetSession();
  if (!session) return;
  if (session && (session.role === 'admin' || session.role === 'officer')) {
    document.getElementById('adminNameDisplay').textContent = session.name;
    document.getElementById('adminIdDisplay').textContent = session.role === 'officer' ? `Electricity Officer (${session.employeeId || 'OFF'})` : `System Admin (${session.employeeId || 'ADM'})`;
    document.getElementById('sidebarRoleLabel').textContent = session.role === 'officer' ? 'Officer Field Portal' : 'Admin Command Center';
    const initials = session.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
    document.getElementById('adminAvatar').textContent = initials;
  }

  // ---- OVERVIEW KPIs & ACTIVITIES ----
  function renderOverview() {
    const customers = pgGet(PG_KEYS.CUSTOMERS);
    const bills = pgGet(PG_KEYS.BILLS);
    const outages = pgGet(PG_KEYS.OUTAGES);
    const activities = pgGet(PG_KEYS.ACTIVITIES);

    const activeCount = customers.filter(c => c.status === 'Active').length;
    const inactiveCount = customers.length - activeCount;
    const totalUnits = customers.reduce((sum, c) => sum + Number(c.monthlyUnits || 0), 0);
    const totalRev = bills.reduce((sum, b) => sum + Number(b.amount || 0), 0);
    const activeOut = outages.filter(o => o.status !== 'Resolved').length;

    document.getElementById('kpiTotalCustomers').textContent = customers.length;
    document.getElementById('kpiConnBreakdown').textContent = `${activeCount} Active • ${inactiveCount} Inactive`;
    document.getElementById('kpiTotalUnits').textContent = `${totalUnits.toLocaleString()} kWh`;
    document.getElementById('kpiTotalRevenue').textContent = pgFormatCurrency(totalRev);
    document.getElementById('kpiActiveOutages').textContent = activeOut;

    document.getElementById('adminActivityFeed').innerHTML = activities.slice(0, 6).map(a => `
      <div class="d-flex align-items-center justify-content-between p-2 rounded-3 bg-light border">
        <div class="d-flex align-items-center gap-3">
          <span class="badge bg-${a.color} bg-opacity-10 text-${a.color} p-2 rounded-circle">
            <i class="bi ${a.icon}"></i>
          </span>
          <span class="small fw-medium text-navy">${a.text}</span>
        </div>
        <span class="small text-muted text-nowrap ms-2">${a.time}</span>
      </div>
    `).join('');
  }

  // ---- MONITORING ----
  function renderZoneCards(zones) {
    const totalMW = zones.reduce((s, z) => s + z.loadMW, 0).toFixed(1);
    document.getElementById('topbarLiveMW').textContent = `${totalMW} MW`;

    document.getElementById('monitoringZoneCards').innerHTML = zones.map(z => {
      const pct = Math.min(100, Math.round((z.loadMW / z.capacityMW) * 100));
      const zoneCls = z.status === 'Critical' ? 'zone-critical' : z.status === 'Warning' ? 'zone-warning' : '';
      const barColor = z.status === 'Critical' ? 'bg-danger' : z.status === 'Warning' ? 'bg-warning' : 'bg-primary';
      return `
        <div class="col-md-6 col-xl-4">
          <div class="pg-card p-3 zone-card ${zoneCls}">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h6 class="fw-bold text-navy mb-0">${z.name}</h6>
              ${pgStatusBadge(z.status)}
            </div>
            <div class="row g-2 small text-muted mb-2">
              <div class="col-4"><div class="text-uppercase" style="font-size:0.68rem">Load</div><strong class="text-navy">${z.loadMW.toFixed(1)} MW</strong></div>
              <div class="col-4"><div class="text-uppercase" style="font-size:0.68rem">Voltage</div><strong class="text-navy">${z.voltageKV.toFixed(1)} kV</strong></div>
              <div class="col-4"><div class="text-uppercase" style="font-size:0.68rem">Freq</div><strong class="text-navy">${z.frequencyHz.toFixed(2)} Hz</strong></div>
            </div>
            <div class="d-flex justify-content-between small mb-1">
              <span class="text-muted">Capacity (${z.capacityMW} MW)</span>
              <span class="fw-semibold">${pct}%</span>
            </div>
            <div class="progress" style="height:6px">
              <div class="progress-bar ${barColor}" style="width:${pct}%"></div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  const liveLabels = ['-15s', '-12s', '-9s', '-6s', '-3s', 'Now'];
  const liveData = [288.4, 290.1, 292.6, 291.2, 293.0, 293.5];
  const liveChart = new Chart(document.getElementById('liveMonitoringChart'), {
    type: 'line',
    data: {
      labels: liveLabels,
      datasets: [{
        label: 'Grid Load (MW)',
        data: liveData,
        borderColor: '#0ea5e9',
        backgroundColor: 'rgba(14, 165, 233, 0.14)',
        fill: true,
        tension: 0.35,
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { suggestedMin: 270, suggestedMax: 320, grid: { color: '#f1f5f9' } },
        x: { grid: { display: false } }
      }
    }
  });

  // Simulated live telemetry every 3s
  setInterval(() => {
    const zones = pgGet(PG_KEYS.ZONES).map(z => {
      const delta = (Math.random() - 0.48) * 1.4;
      const loadMW = Math.max(15, Math.min(z.capacityMW - 1, z.loadMW + delta));
      const voltageKV = 228 + (Math.random() - 0.5) * 6;
      const frequencyHz = 49.94 + Math.random() * 0.12;
      return { ...z, loadMW, voltageKV, frequencyHz };
    });
    renderZoneCards(zones);
    const total = zones.reduce((s, z) => s + z.loadMW, 0);
    liveData.push(Number(total.toFixed(1)));
    liveData.shift();
    liveChart.update('none');
  }, 3000);

  // ---- BILLING MANAGEMENT ----
  function renderBills() {
    const filter = document.getElementById('billStatusFilter').value;
    let bills = pgGet(PG_KEYS.BILLS);
    if (filter !== 'All') bills = bills.filter(b => b.status === filter);

    document.getElementById('adminBillsBody').innerHTML = bills.map(b => `
      <tr>
        <td class="fw-semibold text-navy">${b.id}</td>
        <td>${b.customerName}<div class="small text-muted">${b.customerId}</div></td>
        <td>${b.month}</td>
        <td>${b.units} kWh</td>
        <td class="fw-semibold">${pgFormatCurrency(b.amount)}</td>
        <td>${pgStatusBadge(b.status)}</td>
        <td>${b.paidDate}</td>
        <td>
          <div class="d-flex gap-1">
            ${b.status !== 'Paid'
              ? `<button class="btn btn-sm btn-success py-0 px-2" onclick="markBillPaid('${b.id}')">Mark Paid</button>`
              : ''}
            <button class="btn btn-sm btn-outline-secondary py-0 px-2" onclick="pgDownloadInvoice('${b.id}')" title="Download Invoice">
              <i class="bi bi-download"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  document.getElementById('billStatusFilter').addEventListener('change', renderBills);

  window.markBillPaid = function (billId) {
    const bills = pgGet(PG_KEYS.BILLS);
    const idx = bills.findIndex(b => b.id === billId);
    if (idx !== -1) {
      bills[idx].status = 'Paid';
      bills[idx].paidDate = new Date().toISOString().split('T')[0];
      pgSet(PG_KEYS.BILLS, bills);
      pgAddActivity(`Invoice ${billId} marked Paid by Admin`, 'bi-check-circle', 'success');
      renderBills();
      renderOverview();
      pgToast(`${billId} marked as Paid.`, 'success');
    }
  };

  // ---- OUTAGE MANAGEMENT ----
  function renderOutages() {
    const outages = pgGet(PG_KEYS.OUTAGES);
    document.getElementById('adminOutagesBody').innerHTML = outages.map(o => `
      <tr>
        <td class="fw-semibold text-navy">${o.id}</td>
        <td>${o.area}</td>
        <td>${o.affected}</td>
        <td class="small">${o.reason}</td>
        <td class="small">${o.eta}</td>
        <td>${pgStatusBadge(o.status)}</td>
        <td>
          ${o.status !== 'Resolved'
            ? `<button class="btn btn-sm btn-outline-success py-0 px-2" onclick="advanceOutage('${o.id}')">
                 ${o.status === 'Reported' ? 'Dispatch' : 'Resolve'}
               </button>`
            : '<span class="small text-muted">Done</span>'}
        </td>
      </tr>
    `).join('');
  }

  window.advanceOutage = function (outId) {
    const outages = pgGet(PG_KEYS.OUTAGES);
    const idx = outages.findIndex(o => o.id === outId);
    if (idx !== -1) {
      if (outages[idx].status === 'Reported') {
        outages[idx].status = 'In Progress';
        pgAddActivity(`Field crew dispatched for outage ${outId}`, 'bi-tools', 'warning');
      } else {
        outages[idx].status = 'Resolved';
        outages[idx].eta = 'Restored';
        pgAddActivity(`Outage ${outId} in ${outages[idx].area} resolved`, 'bi-check-circle', 'success');
      }
      pgSet(PG_KEYS.OUTAGES, outages);
      renderOutages();
      renderOverview();
      pgToast(`Outage ${outId} updated to ${outages[idx].status}.`, 'info');
    }
  };

  document.getElementById('adminOutageForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const outages = pgGet(PG_KEYS.OUTAGES);
    const newId = 'OUT-' + (301 + outages.length);
    const area = document.getElementById('admOutageArea').value;
    outages.unshift({
      id: newId,
      area,
      affected: Number(document.getElementById('admOutageAffected').value),
      reportedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      reason: document.getElementById('admOutageReason').value.trim(),
      eta: document.getElementById('admOutageEta').value.trim(),
      status: 'Reported',
      reportedBy: 'Control Center'
    });
    pgSet(PG_KEYS.OUTAGES, outages);
    pgAddActivity(`New outage ${newId} logged for ${area}`, 'bi-exclamation-triangle', 'warning');
    e.target.reset();
    renderOutages();
    renderOverview();
    pgToast(`Outage ticket ${newId} created.`, 'warning');
  });

  // ---- CUSTOMER MANAGEMENT ----
  function renderCustomers() {
    const query = document.getElementById('custSearchInput').value.trim().toLowerCase();
    const area = document.getElementById('custAreaFilter').value;
    let customers = pgGet(PG_KEYS.CUSTOMERS);

    if (area !== 'All') customers = customers.filter(c => c.area === area);
    if (query) {
      customers = customers.filter(c =>
        c.name.toLowerCase().includes(query) ||
        c.email.toLowerCase().includes(query) ||
        c.meterNo.toLowerCase().includes(query) ||
        c.id.toLowerCase().includes(query)
      );
    }

    document.getElementById('adminCustomersBody').innerHTML = customers.map(c => `
      <tr>
        <td class="fw-semibold text-navy">${c.id}</td>
        <td><div class="fw-semibold">${c.name}</div><div class="small text-muted">${c.email}</div></td>
        <td><code>${c.meterNo}</code></td>
        <td>${c.area}</td>
        <td>${c.type}</td>
        <td>${c.monthlyUnits} kWh</td>
        <td>${pgStatusBadge(c.status)}</td>
        <td>
          <button class="btn btn-sm btn-outline-primary py-0 px-2" onclick="openEditCustomer('${c.id}')">
            <i class="bi bi-pencil"></i> Edit
          </button>
        </td>
      </tr>
    `).join('') || `<tr><td colspan="8" class="text-center text-muted py-4">No matching customers found.</td></tr>`;
  }

  document.getElementById('custSearchInput').addEventListener('input', renderCustomers);
  document.getElementById('custAreaFilter').addEventListener('change', renderCustomers);

  const custModalEl = document.getElementById('customerModal');
  const custModal = new bootstrap.Modal(custModalEl);

  document.getElementById('btnAddCustomer').addEventListener('click', () => {
    document.getElementById('customerModalTitle').textContent = 'Add Customer';
    document.getElementById('customerForm').reset();
    document.getElementById('editCustId').value = '';
  });

  window.openEditCustomer = function (id) {
    const c = pgGet(PG_KEYS.CUSTOMERS).find(x => x.id === id);
    if (!c) return;
    document.getElementById('customerModalTitle').textContent = `Edit Customer (${c.id})`;
    document.getElementById('editCustId').value = c.id;
    document.getElementById('custFormName').value = c.name;
    document.getElementById('custFormPhone').value = c.phone;
    document.getElementById('custFormEmail').value = c.email;
    document.getElementById('custFormArea').value = c.area;
    document.getElementById('custFormType').value = c.type;
    document.getElementById('custFormStatus').value = c.status;
    document.getElementById('custFormUnits').value = c.monthlyUnits;
    custModal.show();
  };

  document.getElementById('customerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const customers = pgGet(PG_KEYS.CUSTOMERS);
    const editId = document.getElementById('editCustId').value;
    const payload = {
      name: document.getElementById('custFormName').value.trim(),
      phone: document.getElementById('custFormPhone').value.trim(),
      email: document.getElementById('custFormEmail').value.trim(),
      area: document.getElementById('custFormArea').value,
      type: document.getElementById('custFormType').value,
      status: document.getElementById('custFormStatus').value,
      monthlyUnits: Number(document.getElementById('custFormUnits').value || 0)
    };

    if (editId) {
      const idx = customers.findIndex(c => c.id === editId);
      if (idx !== -1) customers[idx] = { ...customers[idx], ...payload };
      pgAddActivity(`Updated customer record ${editId} (${payload.name})`, 'bi-pencil-square', 'info');
      pgToast(`Customer ${editId} updated.`, 'success');
    } else {
      const newId = 'CUST-' + (1001 + customers.length);
      customers.push({
        id: newId,
        ...payload,
        meterNo: 'MTR-' + Math.floor(450000 + Math.random() * 49999),
        address: `${payload.area}, Smart City`,
        joined: new Date().toISOString().split('T')[0]
      });
      pgAddActivity(`Added new customer ${payload.name} (${payload.area})`, 'bi-person-plus', 'primary');
      pgToast(`Customer ${newId} added.`, 'success');
    }

    pgSet(PG_KEYS.CUSTOMERS, customers);
    custModal.hide();
    renderCustomers();
    renderOverview();
  });

  // ---- OVERVIEW CHARTS ----
  new Chart(document.getElementById('adminMonthlyChart'), {
    type: 'bar',
    data: {
      labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      datasets: [{
        label: 'Consumption (MWh)',
        data: [6840, 7420, 7110, 7690, 7950, 8634],
        backgroundColor: '#2563eb',
        borderRadius: 8,
        maxBarThickness: 44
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

  new Chart(document.getElementById('adminAreaChart'), {
    type: 'doughnut',
    data: {
      labels: ['North Zone', 'Central Hub', 'East Sector', 'West Industrial', 'South District'],
      datasets: [{
        data: [42.6, 68.2, 51.8, 94.5, 36.4],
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

  // ---- REPORTS & ANALYTICS ----
  const reportDatasets = {
    daily: {
      title: 'Daily Electricity Consumption (MWh)',
      labels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'],
      values: [195, 178, 265, 310, 298, 284]
    },
    weekly: {
      title: 'Weekly Electricity Consumption (MWh)',
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      values: [1820, 1940, 1895, 2010, 2140, 1760, 1680]
    },
    monthly: {
      title: 'Monthly Electricity Consumption (MWh)',
      labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      values: [6840, 7420, 7110, 7690, 7950, 8634]
    }
  };

  const reportChart = new Chart(document.getElementById('reportConsumptionChart'), {
    type: 'line',
    data: {
      labels: reportDatasets.daily.labels,
      datasets: [{
        label: 'MWh',
        data: reportDatasets.daily.values,
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.12)',
        fill: true,
        tension: 0.35
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: false, grid: { color: '#f1f5f9' } }, x: { grid: { display: false } } }
    }
  });

  new Chart(document.getElementById('reportRevenueChart'), {
    type: 'bar',
    data: {
      labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      datasets: [{
        label: 'Revenue ($)',
        data: [1180, 1340, 1265, 1410, 1480, 1566],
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

  document.querySelectorAll('[data-report-period]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-report-period]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const d = reportDatasets[btn.dataset.reportPeriod];
      document.getElementById('reportPeriodTitle').textContent = d.title;
      reportChart.data.labels = d.labels;
      reportChart.data.datasets[0].data = d.values;
      reportChart.update();
    });
  });

  // Initial renders
  renderOverview();
  renderZoneCards(pgGet(PG_KEYS.ZONES));
  renderBills();
  renderOutages();
  renderCustomers();
});
