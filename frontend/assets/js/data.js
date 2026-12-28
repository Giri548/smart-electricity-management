/* =========================================================
   PowerGrid - Realistic Demo Data & localStorage Layer
   ========================================================= */

const PG_KEYS = {
  CUSTOMERS: 'pg_customers_v1',
  BILLS: 'pg_bills_v1',
  OUTAGES: 'pg_outages_v1',
  ACTIVITIES: 'pg_activities_v1',
  ZONES: 'pg_zones_v1',
  SESSION: 'pg_session_v1',
  USERS: 'pg_users_v1'
};

const PG_DEFAULT_USERS = [
  { email: 'customer@powergrid.com', password: 'password123', role: 'customer', name: 'Aarav Sharma', customerId: 'CUST-1001' },
  { email: 'admin@powergrid.com', password: 'password123', role: 'admin', name: 'Priya Nair', employeeId: 'ADM-01' },
  { email: 'officer@powergrid.com', password: 'password123', role: 'officer', name: 'Vikram Patel', employeeId: 'OFF-14' }
];

const PG_DEFAULT_CUSTOMERS = [
  { id: 'CUST-1001', name: 'Aarav Sharma', email: 'customer@powergrid.com', phone: '+91 98765 43210', meterNo: 'MTR-448901', area: 'North Zone', type: 'Residential', status: 'Active', monthlyUnits: 428, address: '42 Green Park Ave, North Zone', joined: '2023-03-14' },
  { id: 'CUST-1002', name: 'Meera Krishnan', email: 'meera.k@email.com', phone: '+91 98231 55012', meterNo: 'MTR-448902', area: 'Central Hub', type: 'Commercial', status: 'Active', monthlyUnits: 1290, address: '18 MG Business Plaza, Central Hub', joined: '2022-11-02' },
  { id: 'CUST-1003', name: 'Rohan Deshmukh', email: 'rohan.d@email.com', phone: '+91 97654 22109', meterNo: 'MTR-448903', area: 'East Sector', type: 'Residential', status: 'Active', monthlyUnits: 315, address: '9 Sunrise Residency, East Sector', joined: '2024-01-20' },
  { id: 'CUST-1004', name: 'Ananya Verma', email: 'ananya.v@email.com', phone: '+91 99100 33421', meterNo: 'MTR-448904', area: 'West Industrial', type: 'Industrial', status: 'Active', monthlyUnits: 4820, address: 'Plot 7, Tech Industrial Estate', joined: '2021-08-05' },
  { id: 'CUST-1005', name: 'Karthik Reddy', email: 'karthik.r@email.com', phone: '+91 98490 77812', meterNo: 'MTR-448905', area: 'South District', type: 'Residential', status: 'Inactive', monthlyUnits: 0, address: '104 Lakeview Enclave, South District', joined: '2023-06-19' },
  { id: 'CUST-1006', name: 'Sneha Joshi', email: 'sneha.j@email.com', phone: '+91 96543 88120', meterNo: 'MTR-448906', area: 'North Zone', type: 'Commercial', status: 'Active', monthlyUnits: 980, address: '77 Horizon Mall, North Zone', joined: '2022-04-28' },
  { id: 'CUST-1007', name: 'Arjun Menon', email: 'arjun.m@email.com', phone: '+91 95432 11908', meterNo: 'MTR-448907', area: 'Central Hub', type: 'Residential', status: 'Active', monthlyUnits: 512, address: '12 Palm Street, Central Hub', joined: '2024-05-11' },
  { id: 'CUST-1008', name: 'Divya Iyer', email: 'divya.i@email.com', phone: '+91 94440 66231', meterNo: 'MTR-448908', area: 'East Sector', type: 'Residential', status: 'Active', monthlyUnits: 289, address: '55 Maple Heights, East Sector', joined: '2023-09-30' }
];

const PG_DEFAULT_BILLS = [
  { id: 'INV-2026-1201', customerId: 'CUST-1001', customerName: 'Aarav Sharma', month: 'December 2026', units: 428, rate: 0.14, amount: 64.92, dueDate: '2027-01-05', status: 'Pending', paidDate: '-' },
  { id: 'INV-2026-1101', customerId: 'CUST-1001', customerName: 'Aarav Sharma', month: 'November 2026', units: 392, rate: 0.14, amount: 59.88, dueDate: '2026-12-05', status: 'Paid', paidDate: '2026-11-28' },
  { id: 'INV-2026-1001', customerId: 'CUST-1001', customerName: 'Aarav Sharma', month: 'October 2026', units: 465, rate: 0.14, amount: 70.10, dueDate: '2026-11-05', status: 'Paid', paidDate: '2026-10-30' },
  { id: 'INV-2026-1202', customerId: 'CUST-1002', customerName: 'Meera Krishnan', month: 'December 2026', units: 1290, rate: 0.16, amount: 211.40, dueDate: '2027-01-05', status: 'Paid', paidDate: '2026-12-20' },
  { id: 'INV-2026-1203', customerId: 'CUST-1003', customerName: 'Rohan Deshmukh', month: 'December 2026', units: 315, rate: 0.14, amount: 49.10, dueDate: '2027-01-05', status: 'Overdue', paidDate: '-' },
  { id: 'INV-2026-1204', customerId: 'CUST-1004', customerName: 'Ananya Verma', month: 'December 2026', units: 4820, rate: 0.18, amount: 872.60, dueDate: '2027-01-08', status: 'Pending', paidDate: '-' },
  { id: 'INV-2026-1206', customerId: 'CUST-1006', customerName: 'Sneha Joshi', month: 'December 2026', units: 980, rate: 0.16, amount: 161.80, dueDate: '2027-01-05', status: 'Paid', paidDate: '2026-12-18' },
  { id: 'INV-2026-1207', customerId: 'CUST-1007', customerName: 'Arjun Menon', month: 'December 2026', units: 512, rate: 0.14, amount: 76.68, dueDate: '2027-01-05', status: 'Paid', paidDate: '2026-12-22' }
];

const PG_DEFAULT_OUTAGES = [
  { id: 'OUT-301', area: 'East Sector', affected: 420, reportedAt: '2026-12-28 09:15', reason: 'Transformer overload near Feeder #4', eta: '2026-12-28 13:30', status: 'In Progress', reportedBy: 'Rohan Deshmukh' },
  { id: 'OUT-302', area: 'South District', affected: 185, reportedAt: '2026-12-28 10:40', reason: 'Scheduled underground cable maintenance', eta: '2026-12-28 15:00', status: 'Reported', reportedBy: 'Grid Officer Vikram' },
  { id: 'OUT-303', area: 'North Zone', affected: 60, reportedAt: '2026-12-27 19:20', reason: 'Tree branch contact on overhead line', eta: 'Restored', status: 'Resolved', reportedBy: 'Aarav Sharma' },
  { id: 'OUT-304', area: 'West Industrial', affected: 12, reportedAt: '2026-12-26 14:05', reason: 'Substation switchgear inspection', eta: 'Restored', status: 'Resolved', reportedBy: 'Ananya Verma' }
];

const PG_DEFAULT_ZONES = [
  { id: 'Z-1', name: 'North Zone', loadMW: 42.6, capacityMW: 60, voltageKV: 229.4, frequencyHz: 50.01, status: 'Normal', customers: 1280 },
  { id: 'Z-2', name: 'Central Hub', loadMW: 68.2, capacityMW: 85, voltageKV: 230.1, frequencyHz: 49.99, status: 'Normal', customers: 1940 },
  { id: 'Z-3', name: 'East Sector', loadMW: 51.8, capacityMW: 58, voltageKV: 218.6, frequencyHz: 49.88, status: 'Warning', customers: 960 },
  { id: 'Z-4', name: 'West Industrial', loadMW: 94.5, capacityMW: 110, voltageKV: 231.0, frequencyHz: 50.00, status: 'Normal', customers: 410 },
  { id: 'Z-5', name: 'South District', loadMW: 36.4, capacityMW: 42, voltageKV: 212.3, frequencyHz: 49.82, status: 'Critical', customers: 830 }
];

const PG_DEFAULT_ACTIVITIES = [
  { id: 1, icon: 'bi-receipt', color: 'success', text: 'Meera Krishnan paid invoice INV-2026-1202 ($211.40)', time: '12 mins ago' },
  { id: 2, icon: 'bi-exclamation-triangle', color: 'warning', text: 'Outage OUT-302 reported in South District (185 homes)', time: '42 mins ago' },
  { id: 3, icon: 'bi-person-plus', color: 'primary', text: 'New smart meter MTR-448907 activated for Arjun Menon', time: '2 hours ago' },
  { id: 4, icon: 'bi-lightning-charge', color: 'info', text: 'North Zone transformer load stabilized at 71%', time: '4 hours ago' },
  { id: 5, icon: 'bi-check-circle', color: 'success', text: 'Outage OUT-303 in North Zone marked Resolved', time: 'Yesterday' }
];

function pgInitData() {
  if (!localStorage.getItem(PG_KEYS.USERS)) localStorage.setItem(PG_KEYS.USERS, JSON.stringify(PG_DEFAULT_USERS));
  if (!localStorage.getItem(PG_KEYS.CUSTOMERS)) localStorage.setItem(PG_KEYS.CUSTOMERS, JSON.stringify(PG_DEFAULT_CUSTOMERS));
  if (!localStorage.getItem(PG_KEYS.BILLS)) localStorage.setItem(PG_KEYS.BILLS, JSON.stringify(PG_DEFAULT_BILLS));
  if (!localStorage.getItem(PG_KEYS.OUTAGES)) localStorage.setItem(PG_KEYS.OUTAGES, JSON.stringify(PG_DEFAULT_OUTAGES));
  if (!localStorage.getItem(PG_KEYS.ZONES)) localStorage.setItem(PG_KEYS.ZONES, JSON.stringify(PG_DEFAULT_ZONES));
  if (!localStorage.getItem(PG_KEYS.ACTIVITIES)) localStorage.setItem(PG_KEYS.ACTIVITIES, JSON.stringify(PG_DEFAULT_ACTIVITIES));
}

function pgGet(key) {
  pgInitData();
  try { return JSON.parse(localStorage.getItem(key)) || []; }
  catch { return []; }
}

function pgSet(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function pgGetSession() {
  try { return JSON.parse(localStorage.getItem(PG_KEYS.SESSION)); }
  catch { return null; }
}

function pgSetSession(session) {
  localStorage.setItem(PG_KEYS.SESSION, JSON.stringify(session));
}

function pgClearSession() {
  localStorage.removeItem(PG_KEYS.SESSION);
}

function pgAddActivity(text, icon = 'bi-activity', color = 'primary') {
  const list = pgGet(PG_KEYS.ACTIVITIES);
  list.unshift({ id: Date.now(), icon, color, text, time: 'Just now' });
  pgSet(PG_KEYS.ACTIVITIES, list.slice(0, 12));
}

function pgFormatCurrency(val) {
  return '$' + Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

pgInitData();
