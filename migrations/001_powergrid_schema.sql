CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer', 'admin', 'officer') NOT NULL,
  name VARCHAR(120) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_active (is_active)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS outage_assignments (
  id CHAR(36) PRIMARY KEY,
  outage_id CHAR(36) NOT NULL,
  officer_id CHAR(36) NOT NULL,
  status ENUM('Assigned', 'In Progress', 'Completed') NOT NULL DEFAULT 'Assigned',
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  CONSTRAINT fk_assignment_outage FOREIGN KEY (outage_id) REFERENCES outages(id) ON DELETE CASCADE,
  CONSTRAINT fk_assignment_officer FOREIGN KEY (officer_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_assignment_officer_status (officer_id, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS activity_logs (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  icon VARCHAR(80) NOT NULL DEFAULT 'bi-activity',
  color VARCHAR(32) NOT NULL DEFAULT 'primary',
  text VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_activity_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS customers (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  public_code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(32) NOT NULL,
  address VARCHAR(255) NULL,
  area VARCHAR(80) NOT NULL,
  customer_type VARCHAR(32) NOT NULL,
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  monthly_units DECIMAL(12,2) NOT NULL DEFAULT 0,
  joined_at DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_customers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_customers_area_status (area, status),
  INDEX idx_customers_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS employees (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL UNIQUE,
  public_code VARCHAR(32) NOT NULL UNIQUE,
  department VARCHAR(80) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_employees_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS meters (
  id CHAR(36) PRIMARY KEY,
  customer_id CHAR(36) NOT NULL,
  meter_number VARCHAR(32) NOT NULL UNIQUE,
  status ENUM('Active', 'Inactive', 'Maintenance') NOT NULL DEFAULT 'Active',
  installed_at DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_meters_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  INDEX idx_meters_customer_status (customer_id, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS meter_readings (
  id CHAR(36) PRIMARY KEY,
  meter_id CHAR(36) NOT NULL,
  reading_kwh DECIMAL(12,3) NOT NULL,
  reading_date DATE NOT NULL,
  recorded_by CHAR(36) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_readings_meter FOREIGN KEY (meter_id) REFERENCES meters(id) ON DELETE CASCADE,
  CONSTRAINT fk_readings_user FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE KEY uq_meter_reading_date (meter_id, reading_date),
  INDEX idx_readings_date (reading_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS electricity_consumption (
  id CHAR(36) PRIMARY KEY,
  customer_id CHAR(36) NOT NULL,
  meter_id CHAR(36) NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  units_kwh DECIMAL(12,3) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_consumption_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  CONSTRAINT fk_consumption_meter FOREIGN KEY (meter_id) REFERENCES meters(id) ON DELETE CASCADE,
  INDEX idx_consumption_customer_period (customer_id, period_start, period_end)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bills (
  id CHAR(36) PRIMARY KEY,
  public_code VARCHAR(32) NOT NULL UNIQUE,
  customer_id CHAR(36) NOT NULL,
  billing_month VARCHAR(20) NOT NULL,
  units DECIMAL(12,3) NOT NULL,
  rate DECIMAL(10,4) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  due_date DATE NOT NULL,
  status ENUM('Pending', 'Paid', 'Overdue') NOT NULL DEFAULT 'Pending',
  paid_date DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_bills_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  INDEX idx_bills_customer_status (customer_id, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payments (
  id CHAR(36) PRIMARY KEY,
  bill_id CHAR(36) NOT NULL,
  status ENUM('Not Paid', 'Recorded', 'Failed') NOT NULL DEFAULT 'Not Paid',
  recorded_by CHAR(36) NULL,
  recorded_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_bill FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE,
  CONSTRAINT fk_payments_user FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE KEY uq_payment_bill (bill_id),
  INDEX idx_payments_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS grid_zones (
  id CHAR(36) PRIMARY KEY,
  zone_code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  load_mw DECIMAL(12,3) NOT NULL,
  capacity_mw DECIMAL(12,3) NOT NULL,
  voltage_kv DECIMAL(12,3) NOT NULL,
  frequency_hz DECIMAL(8,3) NOT NULL,
  status ENUM('Normal', 'Warning', 'Critical') NOT NULL DEFAULT 'Normal',
  customer_count INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS grid_telemetry (
  id CHAR(36) PRIMARY KEY,
  zone_id CHAR(36) NOT NULL,
  load_mw DECIMAL(12,3) NOT NULL,
  voltage_kv DECIMAL(12,3) NOT NULL,
  frequency_hz DECIMAL(8,3) NOT NULL,
  observed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_telemetry_zone FOREIGN KEY (zone_id) REFERENCES grid_zones(id) ON DELETE CASCADE,
  INDEX idx_telemetry_zone_time (zone_id, observed_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS outages (
  id CHAR(36) PRIMARY KEY,
  public_code VARCHAR(32) NOT NULL UNIQUE,
  zone_id CHAR(36) NULL,
  area VARCHAR(80) NOT NULL,
  affected_count INT UNSIGNED NOT NULL DEFAULT 0,
  reason VARCHAR(255) NOT NULL,
  eta VARCHAR(80) NULL,
  status ENUM('Reported', 'In Progress', 'Resolved') NOT NULL DEFAULT 'Reported',
  reported_by CHAR(36) NULL,
  reported_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP NULL,
  CONSTRAINT fk_outages_zone FOREIGN KEY (zone_id) REFERENCES grid_zones(id) ON DELETE SET NULL,
  CONSTRAINT fk_outages_reporter FOREIGN KEY (reported_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_outages_status_reported (status, reported_at)
) ENGINE=InnoDB;
