import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const dbPath = path.join(dataDir, 'hms.db');
export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = OFF;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS hospital_profile (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      tagline TEXT,
      registration_no TEXT,
      license_no TEXT,
      gstin TEXT,
      phone TEXT,
      email TEXT,
      website TEXT,
      address TEXT,
      currency TEXT DEFAULT 'INR'
    );

    CREATE TABLE IF NOT EXISTS branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      city TEXT,
      address TEXT,
      phone TEXT,
      manager_name TEXT,
      status TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      branch_id INTEGER,
      branch_name TEXT,
      head_name TEXT,
      floor TEXT,
      status TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      permissions_json TEXT DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      role_name TEXT NOT NULL,
      branch_name TEXT,
      department_name TEXT,
      status TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS staff (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      emp_code TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role_title TEXT NOT NULL,
      department_name TEXT,
      branch_name TEXT,
      phone TEXT,
      email TEXT,
      join_date TEXT,
      basic_salary REAL DEFAULT 0,
      hra REAL DEFAULT 0,
      allowances REAL DEFAULT 0,
      deductions REAL DEFAULT 0,
      status TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_id INTEGER,
      staff_name TEXT NOT NULL,
      att_date TEXT NOT NULL,
      check_in TEXT,
      check_out TEXT,
      status TEXT DEFAULT 'Present',
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS shifts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_id INTEGER,
      staff_name TEXT NOT NULL,
      shift_name TEXT NOT NULL,
      start_time TEXT,
      end_time TEXT,
      shift_date TEXT,
      department_name TEXT,
      status TEXT DEFAULT 'Scheduled'
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_name TEXT,
      actor_role TEXT,
      module TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS patients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_uid TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      dob TEXT,
      age INTEGER,
      gender TEXT,
      blood_group TEXT,
      phone TEXT,
      email TEXT,
      address TEXT,
      emergency_contact_name TEXT,
      emergency_contact_phone TEXT,
      is_emergency INTEGER DEFAULT 0,
      status TEXT DEFAULT 'Active',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS patient_medical_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      patient_name TEXT,
      condition_name TEXT NOT NULL,
      diagnosed_year TEXT,
      status TEXT DEFAULT 'Ongoing',
      notes TEXT,
      recorded_by TEXT
    );

    CREATE TABLE IF NOT EXISTS patient_allergies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      patient_name TEXT,
      allergen TEXT NOT NULL,
      reaction TEXT,
      severity TEXT DEFAULT 'Moderate',
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS patient_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      patient_name TEXT,
      title TEXT NOT NULL,
      category TEXT DEFAULT 'Clinical Report',
      file_name TEXT,
      notes TEXT,
      uploaded_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS doctors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_uid TEXT NOT NULL,
      full_name TEXT NOT NULL,
      specialization TEXT NOT NULL,
      qualification TEXT,
      department_name TEXT,
      phone TEXT,
      email TEXT,
      opd_fee REAL DEFAULT 500,
      followup_fee REAL DEFAULT 300,
      emergency_fee REAL DEFAULT 1000,
      tele_fee REAL DEFAULT 400,
      available_days TEXT DEFAULT 'Mon-Sat',
      available_time TEXT DEFAULT '09:00 - 17:00',
      duty_shift TEXT DEFAULT 'Morning',
      rating REAL DEFAULT 4.8,
      status TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_number TEXT NOT NULL,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      doctor_id INTEGER,
      doctor_name TEXT NOT NULL,
      department_name TEXT,
      appointment_date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      booking_type TEXT DEFAULT 'Doctor',
      status TEXT DEFAULT 'Waiting',
      reason TEXT,
      cancel_reason TEXT,
      notification_sent TEXT DEFAULT 'SMS + WhatsApp',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS opd_visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_uid TEXT NOT NULL,
      appointment_id INTEGER,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      doctor_id INTEGER,
      doctor_name TEXT NOT NULL,
      visit_date TEXT NOT NULL,
      chief_complaint TEXT,
      bp TEXT,
      heart_rate TEXT,
      temperature TEXT,
      spo2 TEXT,
      weight_kg REAL,
      height_cm REAL,
      diagnosis TEXT,
      prescription_json TEXT DEFAULT '[]',
      advice TEXT,
      followup_date TEXT,
      fee_amount REAL DEFAULT 500,
      billed INTEGER DEFAULT 0,
      status TEXT DEFAULT 'Completed'
    );

    CREATE TABLE IF NOT EXISTS wards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      ward_type TEXT NOT NULL,
      branch_name TEXT DEFAULT 'Main Campus',
      floor TEXT,
      charge_per_day REAL DEFAULT 1500
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_no TEXT NOT NULL,
      ward_id INTEGER,
      ward_name TEXT,
      room_type TEXT DEFAULT 'Standard',
      charge_per_day REAL DEFAULT 2500,
      status TEXT DEFAULT 'Available'
    );

    CREATE TABLE IF NOT EXISTS beds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bed_no TEXT NOT NULL,
      room_id INTEGER,
      room_no TEXT,
      ward_id INTEGER,
      ward_name TEXT,
      status TEXT DEFAULT 'Available',
      current_patient_id INTEGER,
      current_patient_name TEXT
    );

    CREATE TABLE IF NOT EXISTS ipd_admissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admission_uid TEXT NOT NULL,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      doctor_id INTEGER,
      doctor_name TEXT NOT NULL,
      ward_name TEXT,
      bed_id INTEGER,
      bed_label TEXT,
      admission_date TEXT NOT NULL,
      discharge_date TEXT,
      admission_reason TEXT,
      diagnosis TEXT,
      status TEXT DEFAULT 'Admitted',
      discharge_summary TEXT,
      discharge_advice TEXT
    );

    CREATE TABLE IF NOT EXISTS ipd_daily_monitoring (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admission_id INTEGER,
      patient_name TEXT NOT NULL,
      recorded_at TEXT DEFAULT (datetime('now', 'localtime')),
      bp TEXT,
      pulse TEXT,
      temp TEXT,
      spo2 TEXT,
      intake_ml INTEGER,
      output_ml INTEGER,
      notes TEXT,
      recorded_by TEXT
    );

    CREATE TABLE IF NOT EXISTS doctor_rounds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admission_id INTEGER,
      patient_name TEXT NOT NULL,
      doctor_name TEXT NOT NULL,
      round_time TEXT DEFAULT (datetime('now', 'localtime')),
      clinical_findings TEXT,
      orders TEXT
    );

    CREATE TABLE IF NOT EXISTS bed_transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admission_id INTEGER,
      patient_name TEXT NOT NULL,
      from_bed TEXT,
      to_bed TEXT,
      transfer_reason TEXT,
      transferred_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS emergency_cases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      er_uid TEXT NOT NULL,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      arrival_time TEXT DEFAULT (datetime('now', 'localtime')),
      triage_level TEXT DEFAULT 'Red - Resuscitation',
      chief_complaint TEXT,
      vitals_summary TEXT,
      assigned_doctor_id INTEGER,
      assigned_doctor_name TEXT,
      treatment_notes TEXT,
      ambulance_id INTEGER,
      outcome TEXT DEFAULT 'Under Observation',
      status TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact_person TEXT,
      phone TEXT,
      email TEXT,
      gstin TEXT,
      address TEXT,
      status TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS medicines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL,
      name TEXT NOT NULL,
      generic_name TEXT,
      category TEXT,
      unit TEXT DEFAULT 'Strip',
      manufacturer TEXT,
      reorder_level INTEGER DEFAULT 20,
      unit_price REAL DEFAULT 0,
      gst_percent REAL DEFAULT 12
    );

    CREATE TABLE IF NOT EXISTS medicine_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      medicine_id INTEGER,
      medicine_name TEXT NOT NULL,
      batch_no TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      supplier_id INTEGER,
      supplier_name TEXT,
      quantity INTEGER DEFAULT 0,
      purchase_price REAL DEFAULT 0,
      selling_price REAL DEFAULT 0,
      purchased_at TEXT DEFAULT (date('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS pharmacy_sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_uid TEXT NOT NULL,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      opd_visit_id INTEGER,
      items_json TEXT DEFAULT '[]',
      subtotal REAL DEFAULT 0,
      discount REAL DEFAULT 0,
      tax_amount REAL DEFAULT 0,
      total_amount REAL DEFAULT 0,
      payment_status TEXT DEFAULT 'Paid',
      sold_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS lab_tests_master (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      test_code TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT,
      sample_type TEXT,
      normal_range TEXT,
      unit TEXT,
      price REAL DEFAULT 0,
      turnaround_hours INTEGER DEFAULT 4
    );

    CREATE TABLE IF NOT EXISTS lab_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_uid TEXT NOT NULL,
      sample_barcode TEXT,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      doctor_name TEXT,
      test_id INTEGER,
      test_name TEXT NOT NULL,
      status TEXT DEFAULT 'Booked',
      collected_at TEXT,
      processed_at TEXT,
      result_value TEXT,
      normal_range TEXT,
      is_abnormal INTEGER DEFAULT 0,
      technician_notes TEXT,
      approved_by TEXT,
      approved_at TEXT,
      price REAL DEFAULT 0,
      billed INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS radiology_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      study_uid TEXT NOT NULL,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      doctor_name TEXT,
      modality TEXT NOT NULL,
      study_name TEXT NOT NULL,
      clinical_indication TEXT,
      pacs_accession TEXT,
      findings TEXT,
      impression TEXT,
      radiologist_name TEXT,
      status TEXT DEFAULT 'Ordered',
      price REAL DEFAULT 0,
      ordered_at TEXT DEFAULT (datetime('now', 'localtime')),
      reported_at TEXT
    );

    CREATE TABLE IF NOT EXISTS tax_configs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      rate_percent REAL NOT NULL,
      category TEXT NOT NULL,
      is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_uid TEXT NOT NULL,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      department_type TEXT NOT NULL,
      reference_id TEXT,
      items_json TEXT DEFAULT '[]',
      subtotal REAL DEFAULT 0,
      discount_amount REAL DEFAULT 0,
      discount_reason TEXT,
      tax_percent REAL DEFAULT 0,
      tax_amount REAL DEFAULT 0,
      total_amount REAL DEFAULT 0,
      paid_amount REAL DEFAULT 0,
      refund_amount REAL DEFAULT 0,
      payment_status TEXT DEFAULT 'Pending',
      payment_mode TEXT DEFAULT 'Cash',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_uid TEXT NOT NULL,
      invoice_id INTEGER,
      invoice_uid TEXT,
      patient_name TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_mode TEXT DEFAULT 'Cash',
      reference_no TEXT,
      payment_type TEXT DEFAULT 'Payment',
      paid_at TEXT DEFAULT (datetime('now', 'localtime')),
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS ot_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      surgery_uid TEXT NOT NULL,
      ot_room TEXT NOT NULL,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      surgery_name TEXT NOT NULL,
      scheduled_date TEXT NOT NULL,
      start_time TEXT,
      end_time TEXT,
      lead_surgeon TEXT,
      assistant_surgeon TEXT,
      anaesthetist TEXT,
      anaesthesia_type TEXT,
      asa_grade TEXT,
      checklist_json TEXT DEFAULT '{}',
      operation_notes TEXT,
      post_op_notes TEXT,
      status TEXT DEFAULT 'Scheduled'
    );

    CREATE TABLE IF NOT EXISTS nurse_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nurse_name TEXT NOT NULL,
      ward_name TEXT NOT NULL,
      shift_name TEXT NOT NULL,
      patient_name TEXT,
      assigned_date TEXT NOT NULL,
      status TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS nursing_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      nurse_name TEXT NOT NULL,
      note_type TEXT DEFAULT 'Vitals & Assessment',
      vitals_json TEXT DEFAULT '{}',
      note TEXT NOT NULL,
      recorded_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS medication_admin (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      medicine_name TEXT NOT NULL,
      dosage TEXT,
      route TEXT DEFAULT 'Oral',
      scheduled_time TEXT,
      administered_by TEXT,
      administered_at TEXT,
      status TEXT DEFAULT 'Scheduled'
    );

    CREATE TABLE IF NOT EXISTS shift_handovers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_nurse TEXT NOT NULL,
      to_nurse TEXT NOT NULL,
      ward_name TEXT NOT NULL,
      shift_name TEXT NOT NULL,
      handover_date TEXT NOT NULL,
      sbar_situation TEXT,
      sbar_background TEXT,
      sbar_assessment TEXT,
      sbar_recommendation TEXT
    );

    CREATE TABLE IF NOT EXISTS insurance_companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      tpa_code TEXT,
      phone TEXT,
      email TEXT,
      contact_person TEXT,
      status TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS insurance_policies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER,
      company_name TEXT NOT NULL,
      policy_name TEXT NOT NULL,
      coverage_limit REAL DEFAULT 500000,
      copay_percent REAL DEFAULT 10,
      network_type TEXT DEFAULT 'Cashless'
    );

    CREATE TABLE IF NOT EXISTS patient_insurances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      company_name TEXT NOT NULL,
      policy_name TEXT NOT NULL,
      policy_number TEXT NOT NULL,
      valid_until TEXT,
      sum_insured REAL DEFAULT 500000
    );

    CREATE TABLE IF NOT EXISTS insurance_claims (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      claim_uid TEXT NOT NULL,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      company_name TEXT NOT NULL,
      policy_number TEXT,
      invoice_uid TEXT,
      claim_type TEXT DEFAULT 'Cashless',
      preauth_status TEXT DEFAULT 'Approved',
      claimed_amount REAL DEFAULT 0,
      settled_amount REAL DEFAULT 0,
      claim_status TEXT DEFAULT 'Submitted',
      submitted_at TEXT DEFAULT (date('now', 'localtime')),
      remarks TEXT
    );

    CREATE TABLE IF NOT EXISTS leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_id INTEGER,
      staff_name TEXT NOT NULL,
      leave_type TEXT NOT NULL,
      from_date TEXT NOT NULL,
      to_date TEXT NOT NULL,
      days INTEGER DEFAULT 1,
      reason TEXT,
      status TEXT DEFAULT 'Pending',
      approved_by TEXT
    );

    CREATE TABLE IF NOT EXISTS payrolls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payslip_uid TEXT NOT NULL,
      staff_id INTEGER,
      staff_name TEXT NOT NULL,
      department_name TEXT,
      month_year TEXT NOT NULL,
      basic_salary REAL DEFAULT 0,
      hra REAL DEFAULT 0,
      allowances REAL DEFAULT 0,
      deductions REAL DEFAULT 0,
      net_salary REAL DEFAULT 0,
      present_days INTEGER DEFAULT 26,
      leave_days INTEGER DEFAULT 0,
      status TEXT DEFAULT 'Processed',
      generated_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS vendors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT,
      contact_person TEXT,
      phone TEXT,
      email TEXT,
      gstin TEXT,
      address TEXT
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_code TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT,
      unit TEXT DEFAULT 'Units',
      location TEXT DEFAULT 'Central Store',
      stock_qty INTEGER DEFAULT 0,
      reorder_level INTEGER DEFAULT 10,
      unit_cost REAL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS purchase_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pr_uid TEXT NOT NULL,
      item_id INTEGER,
      item_name TEXT NOT NULL,
      requested_qty INTEGER NOT NULL,
      requested_by TEXT,
      department_name TEXT,
      priority TEXT DEFAULT 'Normal',
      status TEXT DEFAULT 'Pending',
      requested_at TEXT DEFAULT (date('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      po_uid TEXT NOT NULL,
      vendor_id INTEGER,
      vendor_name TEXT NOT NULL,
      item_id INTEGER,
      item_name TEXT NOT NULL,
      ordered_qty INTEGER NOT NULL,
      unit_cost REAL DEFAULT 0,
      total_cost REAL DEFAULT 0,
      status TEXT DEFAULT 'Ordered',
      ordered_at TEXT DEFAULT (date('now', 'localtime')),
      received_at TEXT
    );

    CREATE TABLE IF NOT EXISTS stock_transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transfer_uid TEXT NOT NULL,
      item_id INTEGER,
      item_name TEXT NOT NULL,
      from_location TEXT NOT NULL,
      to_location TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      transferred_by TEXT,
      transferred_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS ambulances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_no TEXT NOT NULL,
      model TEXT,
      driver_name TEXT NOT NULL,
      driver_phone TEXT,
      status TEXT DEFAULT 'Available',
      current_location TEXT DEFAULT 'ER Bay 1',
      last_dispatch_at TEXT
    );

    CREATE TABLE IF NOT EXISTS ambulance_dispatches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dispatch_uid TEXT NOT NULL,
      ambulance_id INTEGER,
      vehicle_no TEXT NOT NULL,
      patient_name TEXT NOT NULL,
      pickup_location TEXT NOT NULL,
      destination TEXT DEFAULT 'Hospital ER',
      emergency_level TEXT DEFAULT 'Critical',
      dispatched_at TEXT DEFAULT (datetime('now', 'localtime')),
      status TEXT DEFAULT 'En Route'
    );

    CREATE TABLE IF NOT EXISTS blood_donors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donor_uid TEXT NOT NULL,
      full_name TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      phone TEXT,
      age INTEGER,
      last_donation_date TEXT,
      status TEXT DEFAULT 'Eligible'
    );

    CREATE TABLE IF NOT EXISTS blood_stock (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bag_uid TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      donor_name TEXT,
      component TEXT DEFAULT 'Whole Blood',
      units_ml INTEGER DEFAULT 350,
      collected_date TEXT,
      expiry_date TEXT,
      status TEXT DEFAULT 'Available',
      issued_to_patient TEXT
    );

    CREATE TABLE IF NOT EXISTS dietary_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      ward_bed TEXT,
      diet_type TEXT NOT NULL,
      calories_kcal INTEGER DEFAULT 1800,
      allergies_note TEXT,
      meal_slot TEXT DEFAULT 'Lunch',
      kitchen_status TEXT DEFAULT 'Preparing',
      plan_date TEXT DEFAULT (date('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS housekeeping_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_label TEXT NOT NULL,
      ward_name TEXT,
      task_type TEXT DEFAULT 'Sanitization',
      assigned_to TEXT,
      priority TEXT DEFAULT 'Normal',
      status TEXT DEFAULT 'Dirty',
      scheduled_at TEXT DEFAULT (datetime('now', 'localtime')),
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS maintenance_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_code TEXT NOT NULL,
      equipment_name TEXT NOT NULL,
      department_name TEXT,
      issue_type TEXT DEFAULT 'Preventive',
      description TEXT,
      technician_name TEXT,
      priority TEXT DEFAULT 'Medium',
      status TEXT DEFAULT 'Open',
      scheduled_date TEXT
    );

    CREATE TABLE IF NOT EXISTS mortuary_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_uid TEXT NOT NULL,
      deceased_name TEXT NOT NULL,
      age INTEGER,
      gender TEXT,
      date_of_death TEXT NOT NULL,
      cause_of_death TEXT,
      chamber_no TEXT,
      relative_name TEXT,
      relative_phone TEXT,
      status TEXT DEFAULT 'In Chamber',
      released_at TEXT
    );

    CREATE TABLE IF NOT EXISTS telemedicine_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_uid TEXT NOT NULL,
      patient_id INTEGER,
      patient_name TEXT NOT NULL,
      doctor_id INTEGER,
      doctor_name TEXT NOT NULL,
      scheduled_at TEXT NOT NULL,
      meeting_link TEXT,
      status TEXT DEFAULT 'Scheduled',
      chat_log_json TEXT DEFAULT '[]',
      prescription_notes TEXT
    );

    CREATE TABLE IF NOT EXISTS communications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      recipient_contact TEXT NOT NULL,
      subject TEXT,
      message_body TEXT NOT NULL,
      template_name TEXT,
      status TEXT DEFAULT 'Delivered',
      sent_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS ai_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      provider TEXT DEFAULT 'builtin',
      model TEXT DEFAULT 'hms-local-copilot',
      api_key TEXT DEFAULT '',
      base_url TEXT DEFAULT '',
      temperature REAL DEFAULT 0.3,
      updated_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS ai_chat_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      provider_used TEXT,
      actions_json TEXT DEFAULT '[]',
      actor_name TEXT,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
  `);

  const aiCfg = db.prepare('SELECT id FROM ai_settings WHERE id = 1').get();
  if (!aiCfg) {
    db.prepare("INSERT INTO ai_settings (id, provider, model, api_key, base_url) VALUES (1, 'builtin', 'hms-local-copilot', '', '')").run();
  }
}

export function seedIfEmpty() {
  const existing = db.prepare('SELECT COUNT(*) as c FROM hospital_profile').get();
  if (existing.c > 0) return;

  db.prepare(`
    INSERT INTO hospital_profile (name, tagline, registration_no, license_no, gstin, phone, email, website, address, currency)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'Aurelia Apex Multi-Specialty Hospital',
    'Precision Care. Compassionate Healing.',
    'REG-MH-2026-8841',
    'NABH-ACC-99210',
    '27AABCA9012M1Z5',
    '+91 22 4890 2200',
    'care@aureliahospital.org',
    'https://aureliahospital.org',
    '42 Healthcare Boulevard, Medical District, Mumbai 400001',
    'INR'
  );

  const insertBranch = db.prepare('INSERT INTO branches (code, name, city, address, phone, manager_name, status) VALUES (?, ?, ?, ?, ?, ?, ?)');
  insertBranch.run('BR-01', 'Main Campus', 'Mumbai', '42 Healthcare Blvd, Mumbai', '+91 22 4890 2200', 'Dr. Arvind Mehta', 'Active');
  insertBranch.run('BR-02', 'Westside Specialty Wing', 'Pune', '18 Baner Road, Pune', '+91 20 6712 4400', 'Dr. Nandini Kulkarni', 'Active');

  const insertDept = db.prepare('INSERT INTO departments (code, name, branch_id, branch_name, head_name, floor, status) VALUES (?, ?, ?, ?, ?, ?, ?)');
  [
    ['CARD', 'Cardiology', 1, 'Main Campus', 'Dr. Vikram Sethi', '3rd Floor', 'Active'],
    ['NEUR', 'Neurology', 1, 'Main Campus', 'Dr. Priya Nair', '4th Floor', 'Active'],
    ['ORTH', 'Orthopedics', 1, 'Main Campus', 'Dr. Rohan Deshmukh', '2nd Floor', 'Active'],
    ['EMER', 'Emergency & Trauma', 1, 'Main Campus', 'Dr. Kabir Sharma', 'Ground Floor', 'Active'],
    ['PEDI', 'Pediatrics', 1, 'Main Campus', 'Dr. Meera Iyer', '1st Floor', 'Active'],
    ['GENE', 'General Medicine', 1, 'Main Campus', 'Dr. Ananya Rao', '1st Floor', 'Active'],
    ['RADI', 'Radiology & Imaging', 1, 'Main Campus', 'Dr. Farhan Khan', 'Basement 1', 'Active'],
    ['PATH', 'Pathology & Lab', 1, 'Main Campus', 'Dr. Sneha Joshi', 'Ground Floor', 'Active']
  ].forEach(d => insertDept.run(...d));

  const insertRole = db.prepare('INSERT INTO roles (name, description, permissions_json) VALUES (?, ?, ?)');
  [
    ['Super Admin', 'Full unrestricted access across all 26 modules', JSON.stringify(['ALL'])],
    ['Doctor', 'OPD, IPD, OT, Lab approval, Telemedicine, E-Rx', JSON.stringify(['OPD', 'IPD', 'OT', 'LAB_APPROVE', 'TELEMEDICINE', 'PATIENTS'])],
    ['Nurse', 'Nursing notes, vitals, MAR, shift handover, IPD monitoring', JSON.stringify(['NURSING', 'IPD', 'DIETARY'])],
    ['Receptionist', 'Patient registration, appointments, token queue, billing', JSON.stringify(['PATIENTS', 'APPOINTMENTS', 'BILLING'])],
    ['Pharmacist', 'Medicine master, batches, expiry, Rx dispensing', JSON.stringify(['PHARMACY', 'INVENTORY'])],
    ['Lab Technician', 'Sample collection, processing, lab result entry', JSON.stringify(['LAB', 'RADIOLOGY'])],
    ['Accountant', 'Billing, payments, refunds, GST, insurance claims, payroll', JSON.stringify(['BILLING', 'INSURANCE', 'HR_PAYROLL', 'REPORTS'])],
    ['Patient', 'Patient Portal self-service access', JSON.stringify(['PATIENT_PORTAL'])]
  ].forEach(r => insertRole.run(...r));

  const insertUser = db.prepare('INSERT INTO users (username, full_name, email, phone, role_name, branch_name, department_name, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  [
    ['admin', 'Dr. Arvind Mehta', 'arvind@aureliahospital.org', '9820011001', 'Super Admin', 'Main Campus', 'Administration', 'Active'],
    ['dr.vikram', 'Dr. Vikram Sethi', 'vikram@aureliahospital.org', '9820011002', 'Doctor', 'Main Campus', 'Cardiology', 'Active'],
    ['nurse.kavita', 'Kavita Menon', 'kavita@aureliahospital.org', '9820011003', 'Nurse', 'Main Campus', 'Cardiology', 'Active'],
    ['frontdesk', 'Ritu Verma', 'ritu@aureliahospital.org', '9820011004', 'Receptionist', 'Main Campus', 'Front Office', 'Active'],
    ['pharma.raj', 'Rajesh Tiwari', 'rajesh@aureliahospital.org', '9820011005', 'Pharmacist', 'Main Campus', 'Pharmacy', 'Active'],
    ['lab.pooja', 'Pooja Kulkarni', 'pooja@aureliahospital.org', '9820011006', 'Lab Technician', 'Main Campus', 'Pathology & Lab', 'Active'],
    ['finance.amit', 'Amitabh Sen', 'amit@aureliahospital.org', '9820011007', 'Accountant', 'Main Campus', 'Finance', 'Active'],
    ['patient.demo', 'Aarav Sharma', 'aarav.sharma@example.com', '9811122334', 'Patient', 'Main Campus', 'Patient Portal', 'Active']
  ].forEach(u => insertUser.run(...u));

  const insertStaff = db.prepare('INSERT INTO staff (emp_code, full_name, role_title, department_name, branch_name, phone, email, join_date, basic_salary, hra, allowances, deductions, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  [
    ['EMP-101', 'Kavita Menon', 'Senior Head Nurse', 'Cardiology', 'Main Campus', '9820011003', 'kavita@aureliahospital.org', '2022-04-12', 45000, 18000, 6000, 3200, 'Active'],
    ['EMP-102', 'Ritu Verma', 'Front Desk Executive', 'Front Office', 'Main Campus', '9820011004', 'ritu@aureliahospital.org', '2023-01-15', 28000, 11200, 3000, 1800, 'Active'],
    ['EMP-103', 'Rajesh Tiwari', 'Chief Pharmacist', 'Pharmacy', 'Main Campus', '9820011005', 'rajesh@aureliahospital.org', '2021-09-01', 42000, 16800, 5000, 2900, 'Active'],
    ['EMP-104', 'Pooja Kulkarni', 'Senior Lab Technologist', 'Pathology & Lab', 'Main Campus', '9820011006', 'pooja@aureliahospital.org', '2022-11-20', 36000, 14400, 4000, 2400, 'Active'],
    ['EMP-105', 'Suresh Yadav', 'Ambulance Driver', 'Emergency & Trauma', 'Main Campus', '9820011008', 'suresh@aureliahospital.org', '2020-06-10', 22000, 8800, 3500, 1200, 'Active'],
    ['EMP-106', 'Lakshmi Devi', 'Housekeeping Supervisor', 'Facility', 'Main Campus', '9820011009', 'lakshmi@aureliahospital.org', '2021-03-08', 24000, 9600, 2500, 1400, 'Active']
  ].forEach(s => insertStaff.run(...s));

  const today = new Date().toISOString().slice(0, 10);
  const insertAtt = db.prepare('INSERT INTO attendance (staff_id, staff_name, att_date, check_in, check_out, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?)');
  insertAtt.run(1, 'Kavita Menon', today, '07:55', '16:05', 'Present', 'ICU Morning Round');
  insertAtt.run(2, 'Ritu Verma', today, '08:45', '17:00', 'Present', 'OPD Counter 1');
  insertAtt.run(3, 'Rajesh Tiwari', today, '09:00', '18:00', 'Present', 'Pharmacy Main');
  insertAtt.run(4, 'Pooja Kulkarni', today, '08:15', '16:30', 'Present', 'Hematology Bench');

  const insertShift = db.prepare('INSERT INTO shifts (staff_id, staff_name, shift_name, start_time, end_time, shift_date, department_name, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  insertShift.run(1, 'Kavita Menon', 'Morning Shift', '08:00', '16:00', today, 'Cardiology', 'Active');
  insertShift.run(5, 'Suresh Yadav', 'Night Shift', '20:00', '08:00', today, 'Emergency & Trauma', 'Scheduled');

  const insertDoctor = db.prepare(`
    INSERT INTO doctors (doctor_uid, full_name, specialization, qualification, department_name, phone, email, opd_fee, followup_fee, emergency_fee, tele_fee, available_days, available_time, duty_shift, rating, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  [
    ['DOC-001', 'Dr. Vikram Sethi', 'Interventional Cardiology', 'MD, DM (Cardiology)', 'Cardiology', '9820011002', 'vikram@aureliahospital.org', 1200, 600, 2500, 900, 'Mon-Sat', '09:00 - 14:00', 'Morning', 4.9, 'Active'],
    ['DOC-002', 'Dr. Priya Nair', 'Neurology', 'MD, DM (Neurology)', 'Neurology', '9820011012', 'priya@aureliahospital.org', 1100, 550, 2200, 850, 'Mon-Fri', '10:00 - 16:00', 'Morning', 4.8, 'Active'],
    ['DOC-003', 'Dr. Rohan Deshmukh', 'Orthopedic Surgery', 'MS (Ortho)', 'Orthopedics', '9820011013', 'rohan@aureliahospital.org', 900, 450, 2000, 700, 'Mon-Sat', '11:00 - 18:00', 'Afternoon', 4.7, 'Active'],
    ['DOC-004', 'Dr. Kabir Sharma', 'Emergency Medicine', 'MD (Emergency)', 'Emergency & Trauma', '9820011014', 'kabir@aureliahospital.org', 800, 400, 1500, 600, 'Daily', '00:00 - 23:59', 'Rotational', 4.9, 'Active'],
    ['DOC-005', 'Dr. Ananya Rao', 'Internal Medicine', 'MD (General Medicine)', 'General Medicine', '9820011015', 'ananya@aureliahospital.org', 700, 350, 1400, 500, 'Mon-Sat', '09:00 - 17:00', 'Morning', 4.8, 'Active']
  ].forEach(d => insertDoctor.run(...d));

  const insertPatient = db.prepare(`
    INSERT INTO patients (patient_uid, full_name, dob, age, gender, blood_group, phone, email, address, emergency_contact_name, emergency_contact_phone, is_emergency, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  [
    ['HMS-PAT-2026-0001', 'Aarav Sharma', '1988-05-14', 38, 'Male', 'O+', '9811122334', 'aarav.sharma@example.com', '12 Marine Drive, Mumbai', 'Neha Sharma', '9811122335', 0, 'Active'],
    ['HMS-PAT-2026-0002', 'Meera Krishnan', '1965-11-02', 61, 'Female', 'A+', '9822233445', 'meera.k@example.com', '74 Indiranagar, Mumbai', 'Karthik Krishnan', '9822233446', 0, 'Admitted'],
    ['HMS-PAT-2026-0003', 'Siddharth Kapoor', '1994-03-21', 32, 'Male', 'B+', '9833344556', 'sid.kapoor@example.com', '9 Bandra West, Mumbai', 'Riya Kapoor', '9833344557', 1, 'Emergency'],
    ['HMS-PAT-2026-0004', 'Fatima Merchant', '1979-08-09', 47, 'Female', 'AB+', '9844455667', 'fatima.m@example.com', '33 Colaba Causeway, Mumbai', 'Zaid Merchant', '9844455668', 0, 'Active'],
    ['HMS-PAT-2026-0005', 'Devansh Patel', '2016-01-19', 10, 'Male', 'O-', '9855566778', 'patel.family@example.com', '55 Juhu Tara Rd, Mumbai', 'Kiran Patel', '9855566779', 0, 'Active']
  ].forEach(p => insertPatient.run(...p));

  db.prepare('INSERT INTO patient_medical_history (patient_id, patient_name, condition_name, diagnosed_year, status, notes, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    1, 'Aarav Sharma', 'Essential Hypertension', '2023', 'Controlled', 'On low-sodium diet and Amlodipine 5mg', 'Dr. Vikram Sethi'
  );
  db.prepare('INSERT INTO patient_medical_history (patient_id, patient_name, condition_name, diagnosed_year, status, notes, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    2, 'Meera Krishnan', 'Type 2 Diabetes Mellitus', '2019', 'Ongoing', 'HbA1c monitored quarterly', 'Dr. Ananya Rao'
  );
  db.prepare('INSERT INTO patient_allergies (patient_id, patient_name, allergen, reaction, severity, notes) VALUES (?, ?, ?, ?, ?, ?)').run(
    1, 'Aarav Sharma', 'Penicillin', 'Generalized skin rash / urticaria', 'Severe', 'Avoid all beta-lactam antibiotics'
  );
  db.prepare('INSERT INTO patient_allergies (patient_id, patient_name, allergen, reaction, severity, notes) VALUES (?, ?, ?, ?, ?, ?)').run(
    2, 'Meera Krishnan', 'Sulfa Drugs', 'Nausea and mild bronchospasm', 'Moderate', 'Use non-sulfa alternatives'
  );
  db.prepare('INSERT INTO patient_documents (patient_id, patient_name, title, category, file_name, notes) VALUES (?, ?, ?, ?, ?, ?)').run(
    1, 'Aarav Sharma', 'Baseline ECG 12-Lead', 'Cardiac Report', 'ecg_aarav_2026.pdf', 'Normal sinus rhythm, HR 74 bpm'
  );

  const insertApt = db.prepare(`
    INSERT INTO appointments (token_number, patient_id, patient_name, doctor_id, doctor_name, department_name, appointment_date, time_slot, booking_type, status, reason, notification_sent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertApt.run('TKN-101', 1, 'Aarav Sharma', 1, 'Dr. Vikram Sethi', 'Cardiology', today, '10:00 AM', 'Online', 'In Consultation', 'Routine BP & ECG follow-up', 'WhatsApp Sent');
  insertApt.run('TKN-102', 4, 'Fatima Merchant', 2, 'Dr. Priya Nair', 'Neurology', today, '10:30 AM', 'Doctor', 'Waiting', 'Recurrent migraine evaluation', 'SMS Sent');
  insertApt.run('TKN-103', 5, 'Devansh Patel', 5, 'Dr. Ananya Rao', 'General Medicine', today, '11:00 AM', 'Walk-in', 'Waiting', 'Seasonal fever & cough', 'SMS + WhatsApp');

  db.prepare(`
    INSERT INTO opd_visits (visit_uid, appointment_id, patient_id, patient_name, doctor_id, doctor_name, visit_date, chief_complaint, bp, heart_rate, temperature, spo2, weight_kg, height_cm, diagnosis, prescription_json, advice, followup_date, fee_amount, billed, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'OPD-2026-001', 1, 1, 'Aarav Sharma', 1, 'Dr. Vikram Sethi', today,
    'Mild exertional palpitations', '128/82', '76 bpm', '98.4 F', '99%', 74, 175,
    'Controlled Hypertension (I10)',
    JSON.stringify([{ medicine: 'Amlodipine 5mg', dosage: '1-0-0', days: 30 }, { medicine: 'Atorvastatin 10mg', dosage: '0-0-1', days: 30 }]),
    'Continue low salt diet, 30 min brisk walk daily', '2027-01-15', 1200, 1, 'Completed'
  );

  // Wards, Rooms, Beds
  const insertWard = db.prepare('INSERT INTO wards (name, ward_type, branch_name, floor, charge_per_day) VALUES (?, ?, ?, ?, ?)');
  insertWard.run('Intensive Care Unit (ICU)', 'ICU', 'Main Campus', '3rd Floor', 8500);
  insertWard.run('General Ward A', 'General', 'Main Campus', '2nd Floor', 2000);
  insertWard.run('Private Deluxe Suite', 'Private', 'Main Campus', '5th Floor', 5500);

  const insertRoom = db.prepare('INSERT INTO rooms (room_no, ward_id, ward_name, room_type, charge_per_day, status) VALUES (?, ?, ?, ?, ?, ?)');
  insertRoom.run('ICU-301', 1, 'Intensive Care Unit (ICU)', 'ICU Cubicle', 8500, 'Occupied');
  insertRoom.run('GEN-201', 2, 'General Ward A', 'Shared 4-Bed', 2000, 'Available');
  insertRoom.run('PVT-501', 3, 'Private Deluxe Suite', 'Single Deluxe', 5500, 'Available');

  const insertBed = db.prepare('INSERT INTO beds (bed_no, room_id, room_no, ward_id, ward_name, status, current_patient_id, current_patient_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  insertBed.run('ICU-301-A', 1, 'ICU-301', 1, 'Intensive Care Unit (ICU)', 'Occupied', 2, 'Meera Krishnan');
  insertBed.run('ICU-301-B', 1, 'ICU-301', 1, 'Intensive Care Unit (ICU)', 'Available', null, null);
  insertBed.run('GEN-201-1', 2, 'GEN-201', 2, 'General Ward A', 'Available', null, null);
  insertBed.run('GEN-201-2', 2, 'GEN-201', 2, 'General Ward A', 'Cleaning', null, null);
  insertBed.run('PVT-501-A', 3, 'PVT-501', 3, 'Private Deluxe Suite', 'Available', null, null);

  db.prepare(`
    INSERT INTO ipd_admissions (admission_uid, patient_id, patient_name, doctor_id, doctor_name, ward_name, bed_id, bed_label, admission_date, admission_reason, diagnosis, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run('IPD-2026-001', 2, 'Meera Krishnan', 1, 'Dr. Vikram Sethi', 'Intensive Care Unit (ICU)', 1, 'ICU-301-A', today, 'Unstable angina monitoring', 'Acute Coronary Syndrome', 'Admitted');

  db.prepare('INSERT INTO ipd_daily_monitoring (admission_id, patient_name, bp, pulse, temp, spo2, intake_ml, output_ml, notes, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    1, 'Meera Krishnan', '132/84', '78', '98.6 F', '98%', 1600, 1400, 'Stable overnight, chest pain resolved', 'Kavita Menon'
  );
  db.prepare('INSERT INTO doctor_rounds (admission_id, patient_name, doctor_name, clinical_findings, orders) VALUES (?, ?, ?, ?, ?)').run(
    1, 'Meera Krishnan', 'Dr. Vikram Sethi', 'S1 S2 normal, lungs clear bilaterally', 'Continue dual antiplatelets, repeat Troponin-I at 6 PM'
  );

  db.prepare(`
    INSERT INTO emergency_cases (er_uid, patient_id, patient_name, triage_level, chief_complaint, vitals_summary, assigned_doctor_id, assigned_doctor_name, treatment_notes, outcome, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run('ER-2026-001', 3, 'Siddharth Kapoor', 'Orange - Emergent', 'RTA - Right clavicle fracture & laceration', 'BP 110/70, HR 96, SpO2 97%', 4, 'Dr. Kabir Sharma', 'IV analgesia started, Ortho consult requested, X-ray ordered', 'Under Observation', 'Active');

  // Pharmacy
  const insertSup = db.prepare('INSERT INTO suppliers (name, contact_person, phone, email, gstin, address) VALUES (?, ?, ?, ?, ?, ?)');
  insertSup.run('MedLife Pharma Distributors', 'Sanjay Gupta', '9890012345', 'orders@medlifepharma.in', '27AABCM1234K1Z2', 'Andheri MIDC, Mumbai');
  insertSup.run('Apex Surgicals & Meds', 'Nitin Shah', '9890054321', 'supply@apexmeds.in', '27AABCA5678L1Z9', 'Bhiwandi Logistics Park');

  const insertMed = db.prepare('INSERT INTO medicines (sku, name, generic_name, category, unit, manufacturer, reorder_level, unit_price, gst_percent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  insertMed.run('MED-001', 'Amlodipine 5mg', 'Amlodipine Besylate', 'Cardiovascular', 'Strip (10)', 'Sun Pharma', 30, 48, 12);
  insertMed.run('MED-002', 'Atorvastatin 10mg', 'Atorvastatin Calcium', 'Lipid Lowering', 'Strip (10)', 'Cipla', 25, 85, 12);
  insertMed.run('MED-003', 'Paracetamol 650mg', 'Acetaminophen', 'Analgesic', 'Strip (15)', 'GSK', 50, 32, 5);
  insertMed.run('MED-004', 'Ceftriaxone 1g Inj', 'Ceftriaxone Sodium', 'Antibiotic', 'Vial', 'Lupin', 15, 145, 12);

  const insertBatch = db.prepare('INSERT INTO medicine_batches (medicine_id, medicine_name, batch_no, expiry_date, supplier_id, supplier_name, quantity, purchase_price, selling_price) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  insertBatch.run(1, 'Amlodipine 5mg', 'BTH-AML-26A', '2028-06-30', 1, 'MedLife Pharma Distributors', 120, 32, 48);
  insertBatch.run(2, 'Atorvastatin 10mg', 'BTH-ATV-26B', '2027-11-30', 1, 'MedLife Pharma Distributors', 85, 58, 85);
  insertBatch.run(3, 'Paracetamol 650mg', 'BTH-PCM-25X', '2027-01-15', 2, 'Apex Surgicals & Meds', 200, 20, 32);
  insertBatch.run(4, 'Ceftriaxone 1g Inj', 'BTH-CEF-26C', '2027-08-20', 2, 'Apex Surgicals & Meds', 12, 98, 145);

  db.prepare('INSERT INTO pharmacy_sales (sale_uid, patient_id, patient_name, items_json, subtotal, discount, tax_amount, total_amount, payment_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'PHM-2026-001', 1, 'Aarav Sharma', JSON.stringify([{ medicine_name: 'Amlodipine 5mg', qty: 3, price: 48 }, { medicine_name: 'Atorvastatin 10mg', qty: 3, price: 85 }]),
    399, 0, 47.88, 446.88, 'Paid'
  );

  // Lab
  const insertLabTest = db.prepare('INSERT INTO lab_tests_master (test_code, name, category, sample_type, normal_range, unit, price, turnaround_hours) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  insertLabTest.run('LAB-CBC', 'Complete Blood Count (CBC)', 'Hematology', 'EDTA Whole Blood', '13.5 - 17.5', 'g/dL', 450, 3);
  insertLabTest.run('LAB-LIP', 'Lipid Profile', 'Biochemistry', 'Serum', '< 200', 'mg/dL', 850, 6);
  insertLabTest.run('LAB-TRP', 'Troponin-I Quantitative', 'Cardiac Markers', 'Serum', '< 0.04', 'ng/mL', 1400, 1);
  insertLabTest.run('LAB-HBA', 'HbA1c (Glycated Hemoglobin)', 'Biochemistry', 'EDTA Whole Blood', '4.0 - 5.6', '%', 650, 4);

  const insertLabOrder = db.prepare('INSERT INTO lab_orders (order_uid, sample_barcode, patient_id, patient_name, doctor_name, test_id, test_name, status, collected_at, processed_at, result_value, normal_range, is_abnormal, technician_notes, approved_by, approved_at, price, billed) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  insertLabOrder.run('LIS-2026-001', 'SMP-9901', 2, 'Meera Krishnan', 'Dr. Vikram Sethi', 3, 'Troponin-I Quantitative', 'Approved', `${today} 08:30`, `${today} 09:10`, '0.02 ng/mL', '< 0.04 ng/mL', 0, 'Assay QC passed', 'Dr. Sneha Joshi', `${today} 09:30`, 1400, 1);
  insertLabOrder.run('LIS-2026-002', 'SMP-9902', 1, 'Aarav Sharma', 'Dr. Vikram Sethi', 2, 'Lipid Profile', 'Processing', `${today} 10:15`, null, null, '< 200 mg/dL', 0, 'Centrifuged serum loaded', null, null, 850, 0);

  // Radiology
  const insertRad = db.prepare('INSERT INTO radiology_orders (study_uid, patient_id, patient_name, doctor_name, modality, study_name, clinical_indication, pacs_accession, findings, impression, radiologist_name, status, price) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  insertRad.run('RAD-2026-001', 3, 'Siddharth Kapoor', 'Dr. Kabir Sharma', 'X-Ray', 'Right Clavicle AP View', 'RTA trauma, localized tenderness', 'PACS-ACC-77821', 'Minimally displaced fracture of mid-shaft right clavicle. No pneumothorax.', 'Right mid-clavicular fracture.', 'Dr. Farhan Khan', 'Reported', 750);
  insertRad.run('RAD-2026-002', 4, 'Fatima Merchant', 'Dr. Priya Nair', 'MRI', 'MRI Brain Plain', 'Chronic migraine with aura', 'PACS-ACC-77822', null, null, null, 'Scheduled', 6500);

  // Tax & Billing
  const insertTax = db.prepare('INSERT INTO tax_configs (name, rate_percent, category, is_active) VALUES (?, ?, ?, ?)');
  insertTax.run('Healthcare Service Exempt', 0, 'Consultation & IPD', 1);
  insertTax.run('Pharmacy GST 12%', 12, 'Pharmacy', 1);
  insertTax.run('Pharmacy Essential GST 5%', 5, 'Pharmacy Essential', 1);
  insertTax.run('Diagnostics GST 5%', 5, 'Lab & Radiology', 1);

  const insertInv = db.prepare('INSERT INTO invoices (invoice_uid, patient_id, patient_name, department_type, reference_id, items_json, subtotal, discount_amount, discount_reason, tax_percent, tax_amount, total_amount, paid_amount, refund_amount, payment_status, payment_mode) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  insertInv.run('INV-2026-0001', 1, 'Aarav Sharma', 'OPD', 'OPD-2026-001', JSON.stringify([{ item: 'Cardiology OPD Consultation', qty: 1, rate: 1200 }]), 1200, 0, '', 0, 0, 1200, 1200, 0, 'Paid', 'UPI');
  insertInv.run('INV-2026-0002', 2, 'Meera Krishnan', 'IPD', 'IPD-2026-001', JSON.stringify([{ item: 'ICU Bed Charges (2 Days)', qty: 2, rate: 8500 }, { item: 'Troponin-I Lab', qty: 1, rate: 1400 }]), 18400, 1000, 'Senior Citizen', 0, 0, 17400, 10000, 0, 'Partial', 'Insurance + Card');
  insertInv.run('INV-2026-0003', 3, 'Siddharth Kapoor', 'Radiology', 'RAD-2026-001', JSON.stringify([{ item: 'X-Ray Right Clavicle AP', qty: 1, rate: 750 }]), 750, 0, '', 5, 37.5, 787.5, 787.5, 0, 'Paid', 'Card');

  db.prepare('INSERT INTO payments (receipt_uid, invoice_id, invoice_uid, patient_name, amount, payment_mode, reference_no, payment_type, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'RCPT-2026-001', 1, 'INV-2026-0001', 'Aarav Sharma', 1200, 'UPI', 'UPI-44891203', 'Payment', 'OPD Consultation settled'
  );
  db.prepare('INSERT INTO payments (receipt_uid, invoice_id, invoice_uid, patient_name, amount, payment_mode, reference_no, payment_type, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'RCPT-2026-002', 2, 'INV-2026-0002', 'Meera Krishnan', 10000, 'Card', 'CARD-99120', 'Payment', 'IPD Advance Deposit'
  );

  // OT
  db.prepare(`
    INSERT INTO ot_schedules (surgery_uid, ot_room, patient_id, patient_name, surgery_name, scheduled_date, start_time, end_time, lead_surgeon, assistant_surgeon, anaesthetist, anaesthesia_type, asa_grade, checklist_json, operation_notes, post_op_notes, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'OT-2026-001', 'OT-1 (Modular Cardiac)', 2, 'Meera Krishnan', 'Coronary Angiography (CAG)', today, '14:00', '15:30',
    'Dr. Vikram Sethi', 'Dr. Ananya Rao', 'Dr. Neha Kulkarni', 'Local + Sedation', 'ASA II',
    JSON.stringify({ sign_in_identity: true, sign_in_consent: true, timeout_team_intro: true, timeout_antibiotic: true, signout_sponge_count: false }),
    'Scheduled radial approach', 'Post-op radial band monitoring for 4 hrs', 'Scheduled'
  );

  // Nursing
  db.prepare('INSERT INTO nurse_assignments (nurse_name, ward_name, shift_name, patient_name, assigned_date, status) VALUES (?, ?, ?, ?, ?, ?)').run(
    'Kavita Menon', 'Intensive Care Unit (ICU)', 'Morning Shift', 'Meera Krishnan', today, 'Active'
  );
  db.prepare('INSERT INTO nursing_notes (patient_id, patient_name, nurse_name, note_type, vitals_json, note) VALUES (?, ?, ?, ?, ?, ?)').run(
    2, 'Meera Krishnan', 'Kavita Menon', 'Shift Assessment', JSON.stringify({ bp: '130/80', pulse: 76, spo2: '98%', temp: '98.4F' }), 'Patient comfortable, IV line patent, tolerating oral liquids.'
  );
  db.prepare('INSERT INTO medication_admin (patient_id, patient_name, medicine_name, dosage, route, scheduled_time, administered_by, administered_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    2, 'Meera Krishnan', 'Aspirin 75mg', '1 Tab', 'Oral', '08:00 AM', 'Kavita Menon', `${today} 08:05`, 'Given'
  );
  db.prepare('INSERT INTO medication_admin (patient_id, patient_name, medicine_name, dosage, route, scheduled_time, status) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    2, 'Meera Krishnan', 'Clopidogrel 75mg', '1 Tab', 'Oral', '08:00 PM', 'Scheduled'
  );
  db.prepare('INSERT INTO shift_handovers (from_nurse, to_nurse, ward_name, shift_name, handover_date, sbar_situation, sbar_background, sbar_assessment, sbar_recommendation) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'Kavita Menon', 'Sneha Patil', 'Intensive Care Unit (ICU)', 'Morning -> Evening', today,
    'Meera Krishnan in ICU-301-A post ACS admission', 'Known T2DM, Sulfa allergy', 'Hemodynamically stable, Troponin-I normal', 'Prepare for CAG at 2 PM, keep NPO 4 hrs prior'
  );

  // Insurance
  db.prepare('INSERT INTO insurance_companies (name, tpa_code, phone, email, contact_person) VALUES (?, ?, ?, ?, ?)').run(
    'Star Health & Allied Insurance', 'TPA-STAR-01', '1800-425-2255', 'claims@starhealth.in', 'Manish Bhatia'
  );
  db.prepare('INSERT INTO insurance_companies (name, tpa_code, phone, email, contact_person) VALUES (?, ?, ?, ?, ?)').run(
    'HDFC ERGO Health', 'TPA-HDFC-02', '1800-2700-700', 'desk@hdfcergo.com', 'Shreya Nair'
  );
  db.prepare('INSERT INTO insurance_policies (company_id, company_name, policy_name, coverage_limit, copay_percent, network_type) VALUES (?, ?, ?, ?, ?, ?)').run(
    1, 'Star Health & Allied Insurance', 'Senior Citizen Red Carpet', 500000, 10, 'Cashless'
  );
  db.prepare('INSERT INTO patient_insurances (patient_id, patient_name, company_name, policy_name, policy_number, valid_until, sum_insured) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    2, 'Meera Krishnan', 'Star Health & Allied Insurance', 'Senior Citizen Red Carpet', 'POL-SH-889120', '2027-03-31', 500000
  );
  db.prepare('INSERT INTO insurance_claims (claim_uid, patient_id, patient_name, company_name, policy_number, invoice_uid, claim_type, preauth_status, claimed_amount, settled_amount, claim_status, remarks) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'CLM-2026-001', 2, 'Meera Krishnan', 'Star Health & Allied Insurance', 'POL-SH-889120', 'INV-2026-0002', 'Cashless', 'Approved', 17400, 0, 'In Review', 'Pre-auth approved up to 1,50,000'
  );

  // HR & Payroll
  db.prepare('INSERT INTO leave_requests (staff_id, staff_name, leave_type, from_date, to_date, days, reason, status, approved_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    2, 'Ritu Verma', 'Casual Leave', '2026-12-22', '2026-12-23', 2, 'Family function', 'Pending', null
  );
  db.prepare('INSERT INTO payrolls (payslip_uid, staff_id, staff_name, department_name, month_year, basic_salary, hra, allowances, deductions, net_salary, present_days, leave_days, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'PAY-2026-11-101', 1, 'Kavita Menon', 'Cardiology', '2026-11', 45000, 18000, 6000, 3200, 65800, 26, 0, 'Paid'
  );

  // Inventory & Procurement
  db.prepare('INSERT INTO vendors (name, category, contact_person, phone, email, gstin, address) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    'MedTech Consumables Pvt Ltd', 'Surgical Consumables', 'Anil Kapoor', '9810098100', 'sales@medtechconsumables.in', '27AABCM9900R1Z1', 'Goregaon East, Mumbai'
  );
  const insertInvItem = db.prepare('INSERT INTO inventory_items (item_code, name, category, unit, location, stock_qty, reorder_level, unit_cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  insertInvItem.run('INV-GLV-01', 'Nitrile Examination Gloves (Box 100)', 'Consumables', 'Box', 'Central Store', 45, 20, 380);
  insertInvItem.run('INV-SYR-02', 'Disposable Syringe 5ml (Pack 100)', 'Consumables', 'Pack', 'Central Store', 8, 15, 420);
  insertInvItem.run('INV-OXY-03', 'Oxygen Mask Adult', 'Respiratory', 'Piece', 'ER Store', 30, 10, 120);

  db.prepare('INSERT INTO purchase_requests (pr_uid, item_id, item_name, requested_qty, requested_by, department_name, priority, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    'PR-2026-001', 2, 'Disposable Syringe 5ml (Pack 100)', 30, 'Kavita Menon', 'Cardiology', 'High', 'Approved'
  );
  db.prepare('INSERT INTO purchase_orders (po_uid, vendor_id, vendor_name, item_id, item_name, ordered_qty, unit_cost, total_cost, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'PO-2026-001', 1, 'MedTech Consumables Pvt Ltd', 2, 'Disposable Syringe 5ml (Pack 100)', 30, 420, 12600, 'Ordered'
  );

  // R-Z Services
  db.prepare('INSERT INTO ambulances (vehicle_no, model, driver_name, driver_phone, status, current_location) VALUES (?, ?, ?, ?, ?, ?)').run(
    'MH-01-EM-1080', 'Force Traveller ALS ICU', 'Suresh Yadav', '9820011008', 'Dispatched', 'Worli Sea Face'
  );
  db.prepare('INSERT INTO ambulances (vehicle_no, model, driver_name, driver_phone, status, current_location) VALUES (?, ?, ?, ?, ?, ?)').run(
    'MH-01-EM-1081', 'Tata Winger BLS', 'Mahesh Shinde', '9820011099', 'Available', 'Hospital ER Bay 2'
  );
  db.prepare('INSERT INTO ambulance_dispatches (dispatch_uid, ambulance_id, vehicle_no, patient_name, pickup_location, destination, emergency_level, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    'AMB-2026-001', 1, 'MH-01-EM-1080', 'Emergency Caller - Worli', 'Worli Sea Face Gate 2', 'Aurelia Hospital ER', 'Critical', 'En Route'
  );

  db.prepare('INSERT INTO blood_donors (donor_uid, full_name, blood_group, phone, age, last_donation_date, status) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    'DNR-001', 'Vikrant Malhotra', 'O+', '9877711223', 29, '2026-07-10', 'Eligible'
  );
  db.prepare('INSERT INTO blood_donors (donor_uid, full_name, blood_group, phone, age, last_donation_date, status) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    'DNR-002', 'Nandita Bose', 'A+', '9877711224', 34, '2026-09-22', 'Eligible'
  );
  db.prepare('INSERT INTO blood_stock (bag_uid, blood_group, donor_name, component, units_ml, collected_date, expiry_date, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    'BAG-O-2026-01', 'O+', 'Vikrant Malhotra', 'Packed RBC', 350, '2026-12-01', '2027-01-12', 'Available'
  );
  db.prepare('INSERT INTO blood_stock (bag_uid, blood_group, donor_name, component, units_ml, collected_date, expiry_date, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    'BAG-A-2026-02', 'A+', 'Nandita Bose', 'Whole Blood', 450, '2026-12-05', '2027-01-09', 'Available'
  );

  db.prepare('INSERT INTO dietary_plans (patient_id, patient_name, ward_bed, diet_type, calories_kcal, allergies_note, meal_slot, kitchen_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    2, 'Meera Krishnan', 'ICU-301-A', 'Diabetic Cardiac Low-Sodium', 1600, 'No Sulfa / Low Sugar', 'Lunch', 'Prepared'
  );
  db.prepare('INSERT INTO housekeeping_tasks (room_label, ward_name, task_type, assigned_to, priority, status) VALUES (?, ?, ?, ?, ?, ?)').run(
    'GEN-201-2', 'General Ward A', 'Deep Sanitization', 'Lakshmi Devi', 'High', 'In Progress'
  );
  db.prepare('INSERT INTO housekeeping_tasks (room_label, ward_name, task_type, assigned_to, priority, status) VALUES (?, ?, ?, ?, ?, ?)').run(
    'PVT-501-A', 'Private Deluxe Suite', 'Daily Linen & Mop', 'Ramesh Kumar', 'Normal', 'Clean'
  );
  db.prepare('INSERT INTO maintenance_tickets (asset_code, equipment_name, department_name, issue_type, description, technician_name, priority, status, scheduled_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'EQ-MRI-01', 'Siemens 3T MRI Scanner', 'Radiology & Imaging', 'Preventive', 'Quarterly helium pressure & coil calibration', 'Biomed Eng. Vivek', 'Medium', 'Scheduled', '2026-12-18'
  );
  db.prepare('INSERT INTO mortuary_records (record_uid, deceased_name, age, gender, date_of_death, cause_of_death, chamber_no, relative_name, relative_phone, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'MRT-2026-001', 'Harishchandra Rao (Sample)', 78, 'Male', '2026-12-15', 'Natural / Cardiac Arrest', 'CH-02', 'Prakash Rao', '9866611220', 'Released'
  );
  db.prepare('INSERT INTO telemedicine_sessions (session_uid, patient_id, patient_name, doctor_id, doctor_name, scheduled_at, meeting_link, status, chat_log_json, prescription_notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'TELE-2026-001', 1, 'Aarav Sharma', 1, 'Dr. Vikram Sethi', `${today} 16:30`, 'https://meet.aureliahospital.org/room/tele-2026-001', 'Scheduled',
    JSON.stringify([{ sender: 'Patient', text: 'Good afternoon Doctor, sharing my home BP log (126/80).' }, { sender: 'Doctor', text: 'Looking good Aarav, joining video call shortly.' }]),
    'Continue Amlodipine 5mg OD'
  );
  db.prepare('INSERT INTO communications (channel, recipient_name, recipient_contact, subject, message_body, template_name, status) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    'WhatsApp', 'Aarav Sharma', '+91 9811122334', 'Appointment Token TKN-101', 'Dear Aarav, your appointment with Dr. Vikram Sethi is confirmed for 10:00 AM. Token: TKN-101.', 'APT_CONFIRM', 'Delivered'
  );
  db.prepare('INSERT INTO communications (channel, recipient_name, recipient_contact, subject, message_body, template_name, status) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    'SMS', 'Fatima Merchant', '+91 9844455667', 'Appointment Reminder', 'Token TKN-102 scheduled at 10:30 AM with Dr. Priya Nair (Neurology).', 'APT_REMINDER', 'Delivered'
  );

  db.prepare('INSERT INTO audit_logs (actor_name, actor_role, module, action, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)').run(
    'System Bootstrap', 'Super Admin', 'Administration', 'SEED_DATABASE', 'HMS-INIT', 'Initialized Hospital Management System with A-Z sample records'
  );
}

export function logAudit(actorName, actorRole, module, action, entityId, details) {
  db.prepare(
    'INSERT INTO audit_logs (actor_name, actor_role, module, action, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(actorName || 'Admin User', actorRole || 'Super Admin', module, action, String(entityId ?? ''), details || '');
}
