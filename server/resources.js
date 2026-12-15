import { db, logAudit } from './db.js';

/**
 * Declarative registry of all HMS database tables exposed via /api/v1/resources/:resource
 * Keeps CRUD uniform, validated, searchable, and audit-logged without boilerplate duplication.
 */
export const RESOURCES = {
  hospital_profile: {
    table: 'hospital_profile',
    module: 'Administration',
    fields: ['name', 'tagline', 'registration_no', 'license_no', 'gstin', 'phone', 'email', 'website', 'address', 'currency'],
    searchFields: ['name', 'registration_no'],
    orderBy: 'id ASC'
  },
  branches: {
    table: 'branches',
    module: 'Administration',
    fields: ['code', 'name', 'city', 'address', 'phone', 'manager_name', 'status'],
    required: ['code', 'name'],
    searchFields: ['code', 'name', 'city', 'manager_name']
  },
  departments: {
    table: 'departments',
    module: 'Administration',
    fields: ['code', 'name', 'branch_id', 'branch_name', 'head_name', 'floor', 'status'],
    required: ['code', 'name'],
    searchFields: ['code', 'name', 'head_name', 'branch_name']
  },
  roles: {
    table: 'roles',
    module: 'Administration',
    fields: ['name', 'description', 'permissions_json'],
    required: ['name'],
    searchFields: ['name', 'description'],
    orderBy: 'id ASC'
  },
  users: {
    table: 'users',
    module: 'Administration',
    fields: ['username', 'full_name', 'email', 'phone', 'role_name', 'branch_name', 'department_name', 'status'],
    required: ['username', 'full_name', 'role_name'],
    searchFields: ['username', 'full_name', 'role_name', 'department_name']
  },
  staff: {
    table: 'staff',
    module: 'HR & Staff',
    uidField: 'emp_code',
    uidPrefix: 'EMP',
    fields: ['emp_code', 'full_name', 'role_title', 'department_name', 'branch_name', 'phone', 'email', 'join_date', 'basic_salary', 'hra', 'allowances', 'deductions', 'status'],
    required: ['full_name', 'role_title'],
    searchFields: ['emp_code', 'full_name', 'role_title', 'department_name']
  },
  attendance: {
    table: 'attendance',
    module: 'HR & Staff',
    fields: ['staff_id', 'staff_name', 'att_date', 'check_in', 'check_out', 'status', 'notes'],
    required: ['staff_name', 'att_date'],
    searchFields: ['staff_name', 'status', 'att_date']
  },
  shifts: {
    table: 'shifts',
    module: 'Administration',
    fields: ['staff_id', 'staff_name', 'shift_name', 'start_time', 'end_time', 'shift_date', 'department_name', 'status'],
    required: ['staff_name', 'shift_name'],
    searchFields: ['staff_name', 'shift_name', 'department_name']
  },
  audit_logs: {
    table: 'audit_logs',
    module: 'Administration',
    fields: ['actor_name', 'actor_role', 'module', 'action', 'entity_id', 'details'],
    searchFields: ['actor_name', 'module', 'action', 'details']
  },
  patients: {
    table: 'patients',
    module: 'Patients',
    uidField: 'patient_uid',
    uidPrefix: 'HMS-PAT-2026',
    fields: ['patient_uid', 'full_name', 'dob', 'age', 'gender', 'blood_group', 'phone', 'email', 'address', 'emergency_contact_name', 'emergency_contact_phone', 'is_emergency', 'status'],
    required: ['full_name'],
    searchFields: ['patient_uid', 'full_name', 'phone', 'blood_group']
  },
  patient_medical_history: {
    table: 'patient_medical_history',
    module: 'Patients',
    fields: ['patient_id', 'patient_name', 'condition_name', 'diagnosed_year', 'status', 'notes', 'recorded_by'],
    required: ['patient_id', 'condition_name'],
    searchFields: ['patient_name', 'condition_name']
  },
  patient_allergies: {
    table: 'patient_allergies',
    module: 'Patients',
    fields: ['patient_id', 'patient_name', 'allergen', 'reaction', 'severity', 'notes'],
    required: ['patient_id', 'allergen'],
    searchFields: ['patient_name', 'allergen', 'severity']
  },
  patient_documents: {
    table: 'patient_documents',
    module: 'Patients',
    fields: ['patient_id', 'patient_name', 'title', 'category', 'file_name', 'notes'],
    required: ['patient_id', 'title'],
    searchFields: ['patient_name', 'title', 'category']
  },
  doctors: {
    table: 'doctors',
    module: 'Doctors',
    uidField: 'doctor_uid',
    uidPrefix: 'DOC',
    fields: ['doctor_uid', 'full_name', 'specialization', 'qualification', 'department_name', 'phone', 'email', 'opd_fee', 'followup_fee', 'emergency_fee', 'tele_fee', 'available_days', 'available_time', 'duty_shift', 'rating', 'status'],
    required: ['full_name', 'specialization'],
    searchFields: ['doctor_uid', 'full_name', 'specialization', 'department_name']
  },
  appointments: {
    table: 'appointments',
    module: 'Appointments',
    uidField: 'token_number',
    uidPrefix: 'TKN',
    fields: ['token_number', 'patient_id', 'patient_name', 'doctor_id', 'doctor_name', 'department_name', 'appointment_date', 'time_slot', 'booking_type', 'status', 'reason', 'cancel_reason', 'notification_sent'],
    required: ['patient_name', 'doctor_name', 'appointment_date', 'time_slot'],
    searchFields: ['token_number', 'patient_name', 'doctor_name', 'status', 'booking_type']
  },
  opd_visits: {
    table: 'opd_visits',
    module: 'OPD',
    uidField: 'visit_uid',
    uidPrefix: 'OPD-2026',
    fields: ['visit_uid', 'appointment_id', 'patient_id', 'patient_name', 'doctor_id', 'doctor_name', 'visit_date', 'chief_complaint', 'bp', 'heart_rate', 'temperature', 'spo2', 'weight_kg', 'height_cm', 'diagnosis', 'prescription_json', 'advice', 'followup_date', 'fee_amount', 'billed', 'status'],
    required: ['patient_name', 'doctor_name', 'visit_date'],
    searchFields: ['visit_uid', 'patient_name', 'doctor_name', 'diagnosis']
  },
  wards: {
    table: 'wards',
    module: 'IPD',
    fields: ['name', 'ward_type', 'branch_name', 'floor', 'charge_per_day'],
    required: ['name', 'ward_type'],
    searchFields: ['name', 'ward_type']
  },
  rooms: {
    table: 'rooms',
    module: 'IPD',
    fields: ['room_no', 'ward_id', 'ward_name', 'room_type', 'charge_per_day', 'status'],
    required: ['room_no', 'ward_name'],
    searchFields: ['room_no', 'ward_name', 'room_type']
  },
  beds: {
    table: 'beds',
    module: 'IPD',
    fields: ['bed_no', 'room_id', 'room_no', 'ward_id', 'ward_name', 'status', 'current_patient_id', 'current_patient_name'],
    required: ['bed_no', 'ward_name'],
    searchFields: ['bed_no', 'ward_name', 'current_patient_name', 'status']
  },
  ipd_admissions: {
    table: 'ipd_admissions',
    module: 'IPD',
    uidField: 'admission_uid',
    uidPrefix: 'IPD-2026',
    fields: ['admission_uid', 'patient_id', 'patient_name', 'doctor_id', 'doctor_name', 'ward_name', 'bed_id', 'bed_label', 'admission_date', 'discharge_date', 'admission_reason', 'diagnosis', 'status', 'discharge_summary', 'discharge_advice'],
    required: ['patient_name', 'doctor_name', 'admission_date'],
    searchFields: ['admission_uid', 'patient_name', 'doctor_name', 'bed_label', 'status']
  },
  ipd_daily_monitoring: {
    table: 'ipd_daily_monitoring',
    module: 'IPD',
    fields: ['admission_id', 'patient_name', 'bp', 'pulse', 'temp', 'spo2', 'intake_ml', 'output_ml', 'notes', 'recorded_by'],
    required: ['patient_name'],
    searchFields: ['patient_name', 'notes', 'recorded_by']
  },
  doctor_rounds: {
    table: 'doctor_rounds',
    module: 'IPD',
    fields: ['admission_id', 'patient_name', 'doctor_name', 'clinical_findings', 'orders'],
    required: ['patient_name', 'doctor_name', 'clinical_findings'],
    searchFields: ['patient_name', 'doctor_name', 'clinical_findings']
  },
  bed_transfers: {
    table: 'bed_transfers',
    module: 'IPD',
    fields: ['admission_id', 'patient_name', 'from_bed', 'to_bed', 'transfer_reason'],
    required: ['patient_name', 'from_bed', 'to_bed'],
    searchFields: ['patient_name', 'from_bed', 'to_bed']
  },
  emergency_cases: {
    table: 'emergency_cases',
    module: 'Emergency',
    uidField: 'er_uid',
    uidPrefix: 'ER-2026',
    fields: ['er_uid', 'patient_id', 'patient_name', 'triage_level', 'chief_complaint', 'vitals_summary', 'assigned_doctor_id', 'assigned_doctor_name', 'treatment_notes', 'ambulance_id', 'outcome', 'status'],
    required: ['patient_name', 'triage_level'],
    searchFields: ['er_uid', 'patient_name', 'triage_level', 'chief_complaint']
  },
  suppliers: {
    table: 'suppliers',
    module: 'Pharmacy',
    fields: ['name', 'contact_person', 'phone', 'email', 'gstin', 'address', 'status'],
    required: ['name'],
    searchFields: ['name', 'contact_person', 'phone']
  },
  medicines: {
    table: 'medicines',
    module: 'Pharmacy',
    uidField: 'sku',
    uidPrefix: 'MED',
    fields: ['sku', 'name', 'generic_name', 'category', 'unit', 'manufacturer', 'reorder_level', 'unit_price', 'gst_percent'],
    required: ['name'],
    searchFields: ['sku', 'name', 'generic_name', 'category']
  },
  medicine_batches: {
    table: 'medicine_batches',
    module: 'Pharmacy',
    fields: ['medicine_id', 'medicine_name', 'batch_no', 'expiry_date', 'supplier_id', 'supplier_name', 'quantity', 'purchase_price', 'selling_price', 'purchased_at'],
    required: ['medicine_name', 'batch_no', 'expiry_date'],
    searchFields: ['medicine_name', 'batch_no', 'supplier_name']
  },
  pharmacy_sales: {
    table: 'pharmacy_sales',
    module: 'Pharmacy',
    uidField: 'sale_uid',
    uidPrefix: 'PHM-2026',
    fields: ['sale_uid', 'patient_id', 'patient_name', 'opd_visit_id', 'items_json', 'subtotal', 'discount', 'tax_amount', 'total_amount', 'payment_status'],
    required: ['patient_name'],
    searchFields: ['sale_uid', 'patient_name']
  },
  lab_tests_master: {
    table: 'lab_tests_master',
    module: 'Laboratory',
    uidField: 'test_code',
    uidPrefix: 'LAB',
    fields: ['test_code', 'name', 'category', 'sample_type', 'normal_range', 'unit', 'price', 'turnaround_hours'],
    required: ['name'],
    searchFields: ['test_code', 'name', 'category']
  },
  lab_orders: {
    table: 'lab_orders',
    module: 'Laboratory',
    uidField: 'order_uid',
    uidPrefix: 'LIS-2026',
    fields: ['order_uid', 'sample_barcode', 'patient_id', 'patient_name', 'doctor_name', 'test_id', 'test_name', 'status', 'collected_at', 'processed_at', 'result_value', 'normal_range', 'is_abnormal', 'technician_notes', 'approved_by', 'approved_at', 'price', 'billed'],
    required: ['patient_name', 'test_name'],
    searchFields: ['order_uid', 'sample_barcode', 'patient_name', 'test_name', 'status']
  },
  radiology_orders: {
    table: 'radiology_orders',
    module: 'Radiology',
    uidField: 'study_uid',
    uidPrefix: 'RAD-2026',
    fields: ['study_uid', 'patient_id', 'patient_name', 'doctor_name', 'modality', 'study_name', 'clinical_indication', 'pacs_accession', 'findings', 'impression', 'radiologist_name', 'status', 'price', 'reported_at'],
    required: ['patient_name', 'modality', 'study_name'],
    searchFields: ['study_uid', 'patient_name', 'modality', 'study_name', 'pacs_accession']
  },
  tax_configs: {
    table: 'tax_configs',
    module: 'Billing',
    fields: ['name', 'rate_percent', 'category', 'is_active'],
    required: ['name', 'rate_percent', 'category'],
    searchFields: ['name', 'category']
  },
  invoices: {
    table: 'invoices',
    module: 'Billing',
    uidField: 'invoice_uid',
    uidPrefix: 'INV-2026',
    fields: ['invoice_uid', 'patient_id', 'patient_name', 'department_type', 'reference_id', 'items_json', 'subtotal', 'discount_amount', 'discount_reason', 'tax_percent', 'tax_amount', 'total_amount', 'paid_amount', 'refund_amount', 'payment_status', 'payment_mode'],
    required: ['patient_name', 'department_type'],
    searchFields: ['invoice_uid', 'patient_name', 'department_type', 'payment_status']
  },
  payments: {
    table: 'payments',
    module: 'Billing',
    uidField: 'receipt_uid',
    uidPrefix: 'RCPT-2026',
    fields: ['receipt_uid', 'invoice_id', 'invoice_uid', 'patient_name', 'amount', 'payment_mode', 'reference_no', 'payment_type', 'notes'],
    required: ['patient_name', 'amount'],
    searchFields: ['receipt_uid', 'invoice_uid', 'patient_name', 'payment_mode']
  },
  ot_schedules: {
    table: 'ot_schedules',
    module: 'Operation Theatre',
    uidField: 'surgery_uid',
    uidPrefix: 'OT-2026',
    fields: ['surgery_uid', 'ot_room', 'patient_id', 'patient_name', 'surgery_name', 'scheduled_date', 'start_time', 'end_time', 'lead_surgeon', 'assistant_surgeon', 'anaesthetist', 'anaesthesia_type', 'asa_grade', 'checklist_json', 'operation_notes', 'post_op_notes', 'status'],
    required: ['ot_room', 'patient_name', 'surgery_name', 'scheduled_date'],
    searchFields: ['surgery_uid', 'ot_room', 'patient_name', 'surgery_name', 'lead_surgeon']
  },
  nurse_assignments: {
    table: 'nurse_assignments',
    module: 'Nursing',
    fields: ['nurse_name', 'ward_name', 'shift_name', 'patient_name', 'assigned_date', 'status'],
    required: ['nurse_name', 'ward_name', 'assigned_date'],
    searchFields: ['nurse_name', 'ward_name', 'patient_name']
  },
  nursing_notes: {
    table: 'nursing_notes',
    module: 'Nursing',
    fields: ['patient_id', 'patient_name', 'nurse_name', 'note_type', 'vitals_json', 'note'],
    required: ['patient_name', 'nurse_name', 'note'],
    searchFields: ['patient_name', 'nurse_name', 'note']
  },
  medication_admin: {
    table: 'medication_admin',
    module: 'Nursing',
    fields: ['patient_id', 'patient_name', 'medicine_name', 'dosage', 'route', 'scheduled_time', 'administered_by', 'administered_at', 'status'],
    required: ['patient_name', 'medicine_name'],
    searchFields: ['patient_name', 'medicine_name', 'status']
  },
  shift_handovers: {
    table: 'shift_handovers',
    module: 'Nursing',
    fields: ['from_nurse', 'to_nurse', 'ward_name', 'shift_name', 'handover_date', 'sbar_situation', 'sbar_background', 'sbar_assessment', 'sbar_recommendation'],
    required: ['from_nurse', 'to_nurse', 'ward_name'],
    searchFields: ['from_nurse', 'to_nurse', 'ward_name']
  },
  insurance_companies: {
    table: 'insurance_companies',
    module: 'Insurance',
    fields: ['name', 'tpa_code', 'phone', 'email', 'contact_person', 'status'],
    required: ['name'],
    searchFields: ['name', 'tpa_code']
  },
  insurance_policies: {
    table: 'insurance_policies',
    module: 'Insurance',
    fields: ['company_id', 'company_name', 'policy_name', 'coverage_limit', 'copay_percent', 'network_type'],
    required: ['company_name', 'policy_name'],
    searchFields: ['company_name', 'policy_name']
  },
  patient_insurances: {
    table: 'patient_insurances',
    module: 'Insurance',
    fields: ['patient_id', 'patient_name', 'company_name', 'policy_name', 'policy_number', 'valid_until', 'sum_insured'],
    required: ['patient_name', 'company_name', 'policy_number'],
    searchFields: ['patient_name', 'company_name', 'policy_number']
  },
  insurance_claims: {
    table: 'insurance_claims',
    module: 'Insurance',
    uidField: 'claim_uid',
    uidPrefix: 'CLM-2026',
    fields: ['claim_uid', 'patient_id', 'patient_name', 'company_name', 'policy_number', 'invoice_uid', 'claim_type', 'preauth_status', 'claimed_amount', 'settled_amount', 'claim_status', 'submitted_at', 'remarks'],
    required: ['patient_name', 'company_name'],
    searchFields: ['claim_uid', 'patient_name', 'company_name', 'claim_status']
  },
  leave_requests: {
    table: 'leave_requests',
    module: 'HR & Payroll',
    fields: ['staff_id', 'staff_name', 'leave_type', 'from_date', 'to_date', 'days', 'reason', 'status', 'approved_by'],
    required: ['staff_name', 'leave_type', 'from_date', 'to_date'],
    searchFields: ['staff_name', 'leave_type', 'status']
  },
  payrolls: {
    table: 'payrolls',
    module: 'HR & Payroll',
    uidField: 'payslip_uid',
    uidPrefix: 'PAY-2026',
    fields: ['payslip_uid', 'staff_id', 'staff_name', 'department_name', 'month_year', 'basic_salary', 'hra', 'allowances', 'deductions', 'net_salary', 'present_days', 'leave_days', 'status'],
    required: ['staff_name', 'month_year'],
    searchFields: ['payslip_uid', 'staff_name', 'month_year', 'department_name']
  },
  vendors: {
    table: 'vendors',
    module: 'Inventory',
    fields: ['name', 'category', 'contact_person', 'phone', 'email', 'gstin', 'address'],
    required: ['name'],
    searchFields: ['name', 'category', 'contact_person']
  },
  inventory_items: {
    table: 'inventory_items',
    module: 'Inventory',
    uidField: 'item_code',
    uidPrefix: 'ITM',
    fields: ['item_code', 'name', 'category', 'unit', 'location', 'stock_qty', 'reorder_level', 'unit_cost'],
    required: ['name'],
    searchFields: ['item_code', 'name', 'category', 'location']
  },
  purchase_requests: {
    table: 'purchase_requests',
    module: 'Inventory',
    uidField: 'pr_uid',
    uidPrefix: 'PR-2026',
    fields: ['pr_uid', 'item_id', 'item_name', 'requested_qty', 'requested_by', 'department_name', 'priority', 'status'],
    required: ['item_name', 'requested_qty'],
    searchFields: ['pr_uid', 'item_name', 'department_name', 'status']
  },
  purchase_orders: {
    table: 'purchase_orders',
    module: 'Inventory',
    uidField: 'po_uid',
    uidPrefix: 'PO-2026',
    fields: ['po_uid', 'vendor_id', 'vendor_name', 'item_id', 'item_name', 'ordered_qty', 'unit_cost', 'total_cost', 'status', 'received_at'],
    required: ['vendor_name', 'item_name', 'ordered_qty'],
    searchFields: ['po_uid', 'vendor_name', 'item_name', 'status']
  },
  stock_transfers: {
    table: 'stock_transfers',
    module: 'Inventory',
    uidField: 'transfer_uid',
    uidPrefix: 'TRF-2026',
    fields: ['transfer_uid', 'item_id', 'item_name', 'from_location', 'to_location', 'quantity', 'transferred_by'],
    required: ['item_name', 'from_location', 'to_location', 'quantity'],
    searchFields: ['transfer_uid', 'item_name', 'from_location', 'to_location']
  },
  ambulances: {
    table: 'ambulances',
    module: 'Ambulance',
    fields: ['vehicle_no', 'model', 'driver_name', 'driver_phone', 'status', 'current_location', 'last_dispatch_at'],
    required: ['vehicle_no', 'driver_name'],
    searchFields: ['vehicle_no', 'driver_name', 'status']
  },
  ambulance_dispatches: {
    table: 'ambulance_dispatches',
    module: 'Ambulance',
    uidField: 'dispatch_uid',
    uidPrefix: 'AMB-2026',
    fields: ['dispatch_uid', 'ambulance_id', 'vehicle_no', 'patient_name', 'pickup_location', 'destination', 'emergency_level', 'status'],
    required: ['vehicle_no', 'patient_name', 'pickup_location'],
    searchFields: ['dispatch_uid', 'vehicle_no', 'patient_name', 'status']
  },
  blood_donors: {
    table: 'blood_donors',
    module: 'Blood Bank',
    uidField: 'donor_uid',
    uidPrefix: 'DNR',
    fields: ['donor_uid', 'full_name', 'blood_group', 'phone', 'age', 'last_donation_date', 'status'],
    required: ['full_name', 'blood_group'],
    searchFields: ['donor_uid', 'full_name', 'blood_group']
  },
  blood_stock: {
    table: 'blood_stock',
    module: 'Blood Bank',
    uidField: 'bag_uid',
    uidPrefix: 'BAG-2026',
    fields: ['bag_uid', 'blood_group', 'donor_name', 'component', 'units_ml', 'collected_date', 'expiry_date', 'status', 'issued_to_patient'],
    required: ['blood_group'],
    searchFields: ['bag_uid', 'blood_group', 'component', 'status']
  },
  dietary_plans: {
    table: 'dietary_plans',
    module: 'Dietary',
    fields: ['patient_id', 'patient_name', 'ward_bed', 'diet_type', 'calories_kcal', 'allergies_note', 'meal_slot', 'kitchen_status', 'plan_date'],
    required: ['patient_name', 'diet_type'],
    searchFields: ['patient_name', 'diet_type', 'kitchen_status']
  },
  housekeeping_tasks: {
    table: 'housekeeping_tasks',
    module: 'Housekeeping',
    fields: ['room_label', 'ward_name', 'task_type', 'assigned_to', 'priority', 'status', 'completed_at'],
    required: ['room_label'],
    searchFields: ['room_label', 'ward_name', 'assigned_to', 'status']
  },
  maintenance_tickets: {
    table: 'maintenance_tickets',
    module: 'Maintenance',
    fields: ['asset_code', 'equipment_name', 'department_name', 'issue_type', 'description', 'technician_name', 'priority', 'status', 'scheduled_date'],
    required: ['asset_code', 'equipment_name'],
    searchFields: ['asset_code', 'equipment_name', 'department_name', 'status']
  },
  mortuary_records: {
    table: 'mortuary_records',
    module: 'Mortuary',
    uidField: 'record_uid',
    uidPrefix: 'MRT-2026',
    fields: ['record_uid', 'deceased_name', 'age', 'gender', 'date_of_death', 'cause_of_death', 'chamber_no', 'relative_name', 'relative_phone', 'status', 'released_at'],
    required: ['deceased_name', 'date_of_death'],
    searchFields: ['record_uid', 'deceased_name', 'chamber_no', 'status']
  },
  telemedicine_sessions: {
    table: 'telemedicine_sessions',
    module: 'Telemedicine',
    uidField: 'session_uid',
    uidPrefix: 'TELE-2026',
    fields: ['session_uid', 'patient_id', 'patient_name', 'doctor_id', 'doctor_name', 'scheduled_at', 'meeting_link', 'status', 'chat_log_json', 'prescription_notes'],
    required: ['patient_name', 'doctor_name', 'scheduled_at'],
    searchFields: ['session_uid', 'patient_name', 'doctor_name', 'status']
  },
  communications: {
    table: 'communications',
    module: 'Communication',
    fields: ['channel', 'recipient_name', 'recipient_contact', 'subject', 'message_body', 'template_name', 'status'],
    required: ['channel', 'recipient_name', 'recipient_contact', 'message_body'],
    searchFields: ['channel', 'recipient_name', 'subject', 'message_body']
  }
};

export function generateUid(table, prefix) {
  const row = db.prepare(`SELECT COUNT(*) as c FROM ${table}`).get();
  const next = String((row?.c || 0) + 1).padStart(4, '0');
  return `${prefix}-${next}`;
}

export function listResource(key, query = {}) {
  const cfg = RESOURCES[key];
  if (!cfg) return null;

  const { q = '', ...filters } = query;
  const where = [];
  const params = [];

  if (q && cfg.searchFields?.length) {
    const likes = cfg.searchFields.map(f => `${f} LIKE ?`).join(' OR ');
    where.push(`(${likes})`);
    cfg.searchFields.forEach(() => params.push(`%${q}%`));
  }

  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== '' && cfg.fields.includes(k)) {
      where.push(`${k} = ?`);
      params.push(v);
    }
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql = cfg.orderBy || 'id DESC';
  return db.prepare(`SELECT * FROM ${cfg.table} ${whereSql} ORDER BY ${orderSql}`).all(...params);
}

export function createResource(key, payload, actor = {}) {
  const cfg = RESOURCES[key];
  if (!cfg) return { error: 'Unknown resource', status: 404 };

  const data = { ...payload };
  if (cfg.uidField && !data[cfg.uidField]) {
    data[cfg.uidField] = generateUid(cfg.table, cfg.uidPrefix);
  }

  for (const reqField of cfg.required || []) {
    if (data[reqField] === undefined || data[reqField] === null || String(data[reqField]).trim() === '') {
      return { error: `Field '${reqField}' is required`, status: 400 };
    }
  }

  const cols = cfg.fields.filter(f => data[f] !== undefined);
  if (!cols.length) return { error: 'No valid fields provided', status: 400 };

  const placeholders = cols.map(() => '?').join(', ');
  const values = cols.map(c => (data[c] === undefined ? null : data[c]));
  const result = db.prepare(`INSERT INTO ${cfg.table} (${cols.join(', ')}) VALUES (${placeholders})`).run(...values);
  const id = Number(result.lastInsertRowid);
  const created = db.prepare(`SELECT * FROM ${cfg.table} WHERE id = ?`).get(id);

  if (key !== 'audit_logs') {
    logAudit(actor.name, actor.role, cfg.module, `CREATE_${key.toUpperCase()}`, created?.[cfg.uidField] || id, `Created record in ${key}`);
  }
  return { data: created, status: 201 };
}

export function updateResource(key, id, payload, actor = {}) {
  const cfg = RESOURCES[key];
  if (!cfg) return { error: 'Unknown resource', status: 404 };

  const existing = db.prepare(`SELECT * FROM ${cfg.table} WHERE id = ?`).get(id);
  if (!existing) return { error: 'Record not found', status: 404 };

  const cols = cfg.fields.filter(f => payload[f] !== undefined);
  if (!cols.length) return { error: 'No updatable fields provided', status: 400 };

  const sets = cols.map(c => `${c} = ?`).join(', ');
  const values = cols.map(c => (payload[c] === undefined ? null : payload[c]));
  db.prepare(`UPDATE ${cfg.table} SET ${sets} WHERE id = ?`).run(...values, id);

  const updated = db.prepare(`SELECT * FROM ${cfg.table} WHERE id = ?`).get(id);
  if (key !== 'audit_logs') {
    logAudit(actor.name, actor.role, cfg.module, `UPDATE_${key.toUpperCase()}`, updated?.[cfg.uidField] || id, `Updated fields: ${cols.join(', ')}`);
  }
  return { data: updated, status: 200 };
}

export function deleteResource(key, id, actor = {}) {
  const cfg = RESOURCES[key];
  if (!cfg) return { error: 'Unknown resource', status: 404 };

  const existing = db.prepare(`SELECT * FROM ${cfg.table} WHERE id = ?`).get(id);
  if (!existing) return { error: 'Record not found', status: 404 };

  db.prepare(`DELETE FROM ${cfg.table} WHERE id = ?`).run(id);
  if (key !== 'audit_logs') {
    logAudit(actor.name, actor.role, cfg.module, `DELETE_${key.toUpperCase()}`, existing?.[cfg.uidField] || id, `Deleted record #${id} from ${key}`);
  }
  return { data: { deleted: true, id }, status: 200 };
}
