import express from 'express';
import { db, logAudit } from './db.js';
import { generateUid } from './resources.js';

export const workflowRouter = express.Router();

function actorFromReq(req) {
  return {
    name: req.headers['x-actor-name'] || 'Dr. Arvind Mehta',
    role: req.headers['x-actor-role'] || 'Super Admin'
  };
}

// 1. Super Admin Dashboard & Management Analytics
workflowRouter.get('/dashboard', (req, res) => {
  const totalPatients = db.prepare('SELECT COUNT(*) as c FROM patients').get().c;
  const opdVisits = db.prepare('SELECT COUNT(*) as c FROM opd_visits').get().c;
  const activeIpd = db.prepare("SELECT COUNT(*) as c FROM ipd_admissions WHERE status = 'Admitted'").get().c;
  const totalBeds = db.prepare('SELECT COUNT(*) as c FROM beds').get().c;
  const occupiedBeds = db.prepare("SELECT COUNT(*) as c FROM beds WHERE status = 'Occupied'").get().c;
  const activeEr = db.prepare("SELECT COUNT(*) as c FROM emergency_cases WHERE status = 'Active'").get().c;
  const appointmentsWaiting = db.prepare("SELECT COUNT(*) as c FROM appointments WHERE status IN ('Waiting', 'In Consultation')").get().c;
  const pendingLabs = db.prepare("SELECT COUNT(*) as c FROM lab_orders WHERE status != 'Approved'").get().c;

  const billingSummary = db.prepare(`
    SELECT
      COALESCE(SUM(total_amount), 0) as total_billed,
      COALESCE(SUM(paid_amount), 0) as total_collected,
      COALESCE(SUM(refund_amount), 0) as total_refunded
    FROM invoices
  `).get();

  const deptRevenue = db.prepare(`
    SELECT department_type as department, COALESCE(SUM(total_amount), 0) as billed, COALESCE(SUM(paid_amount), 0) as collected, COUNT(*) as count
    FROM invoices
    GROUP BY department_type
  `).all();

  const lowStockMeds = db.prepare(`
    SELECT m.id, m.name, m.reorder_level, COALESCE(SUM(b.quantity), 0) as stock
    FROM medicines m
    LEFT JOIN medicine_batches b ON b.medicine_id = m.id
    GROUP BY m.id
    HAVING stock <= m.reorder_level
  `).all();

  const lowInventory = db.prepare('SELECT * FROM inventory_items WHERE stock_qty <= reorder_level').all();
  const recentAudit = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 12').all();
  const pendingClaims = db.prepare("SELECT COUNT(*) as c, COALESCE(SUM(claimed_amount), 0) as amt FROM insurance_claims WHERE claim_status != 'Settled'").get();
  const activeDoctors = db.prepare("SELECT COUNT(*) as c FROM doctors WHERE status = 'Active'").get().c;

  res.json({
    kpis: {
      totalPatients,
      opdVisits,
      activeIpd,
      totalBeds,
      occupiedBeds,
      bedOccupancyPct: totalBeds ? Math.round((occupiedBeds / totalBeds) * 100) : 0,
      activeEr,
      appointmentsWaiting,
      pendingLabs,
      activeDoctors,
      totalBilled: billingSummary.total_billed,
      totalCollected: billingSummary.total_collected,
      totalRefunded: billingSummary.total_refunded,
      pendingClaimsCount: pendingClaims.c,
      pendingClaimsAmount: pendingClaims.amt
    },
    deptRevenue,
    alerts: {
      lowStockMeds,
      lowInventory
    },
    recentAudit
  });
});

// 2. Patient 360 View (Module B & X)
workflowRouter.get('/patient-360/:id', (req, res) => {
  const id = Number(req.params.id);
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  res.json({
    patient,
    history: db.prepare('SELECT * FROM patient_medical_history WHERE patient_id = ? ORDER BY id DESC').all(id),
    allergies: db.prepare('SELECT * FROM patient_allergies WHERE patient_id = ? ORDER BY id DESC').all(id),
    documents: db.prepare('SELECT * FROM patient_documents WHERE patient_id = ? ORDER BY id DESC').all(id),
    appointments: db.prepare('SELECT * FROM appointments WHERE patient_id = ? ORDER BY id DESC').all(id),
    opdVisits: db.prepare('SELECT * FROM opd_visits WHERE patient_id = ? ORDER BY id DESC').all(id),
    ipdAdmissions: db.prepare('SELECT * FROM ipd_admissions WHERE patient_id = ? ORDER BY id DESC').all(id),
    labOrders: db.prepare('SELECT * FROM lab_orders WHERE patient_id = ? ORDER BY id DESC').all(id),
    radiologyOrders: db.prepare('SELECT * FROM radiology_orders WHERE patient_id = ? ORDER BY id DESC').all(id),
    invoices: db.prepare('SELECT * FROM invoices WHERE patient_id = ? ORDER BY id DESC').all(id),
    insurances: db.prepare('SELECT * FROM patient_insurances WHERE patient_id = ? ORDER BY id DESC').all(id)
  });
});

// 3. Appointment Booking + Token + Notification (Module C & Z)
workflowRouter.post('/appointments/book', (req, res) => {
  const actor = actorFromReq(req);
  const { patient_id, patient_name, doctor_id, doctor_name, department_name, appointment_date, time_slot, booking_type = 'Doctor', reason = '', send_channel = 'WhatsApp' } = req.body;
  if (!patient_name || !doctor_name || !appointment_date || !time_slot) {
    return res.status(400).json({ error: 'patient_name, doctor_name, appointment_date and time_slot are required' });
  }

  const countRow = db.prepare('SELECT COUNT(*) as c FROM appointments').get();
  const token = `TKN-${101 + (countRow?.c || 0)}`;
  const resInsert = db.prepare(`
    INSERT INTO appointments (token_number, patient_id, patient_name, doctor_id, doctor_name, department_name, appointment_date, time_slot, booking_type, status, reason, notification_sent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Waiting', ?, ?)
  `).run(token, patient_id || null, patient_name, doctor_id || null, doctor_name, department_name || 'General', appointment_date, time_slot, booking_type, reason, `${send_channel} Sent`);

  const patient = patient_id ? db.prepare('SELECT phone FROM patients WHERE id = ?').get(patient_id) : null;
  db.prepare(`
    INSERT INTO communications (channel, recipient_name, recipient_contact, subject, message_body, template_name, status)
    VALUES (?, ?, ?, ?, ?, 'APT_CONFIRM', 'Delivered')
  `).run(
    send_channel,
    patient_name,
    patient?.phone || 'On File',
    `Appointment Confirmed - ${token}`,
    `Dear ${patient_name}, your ${booking_type} appointment with ${doctor_name} on ${appointment_date} at ${time_slot} is confirmed. Token: ${token}.`
  );

  const created = db.prepare('SELECT * FROM appointments WHERE id = ?').get(Number(resInsert.lastInsertRowid));
  logAudit(actor.name, actor.role, 'Appointments', 'BOOK_APPOINTMENT', token, `Booked ${booking_type} appointment for ${patient_name}`);
  res.status(201).json(created);
});

// 4. OPD Consultation + Prescription + Auto Invoice (Module E)
workflowRouter.post('/opd/consult', (req, res) => {
  const actor = actorFromReq(req);
  const {
    appointment_id, patient_id, patient_name, doctor_id, doctor_name,
    visit_date, chief_complaint, bp, heart_rate, temperature, spo2, weight_kg, height_cm,
    diagnosis, prescription = [], advice = '', followup_date = '', fee_amount = 500, generate_bill = true
  } = req.body;

  if (!patient_name || !doctor_name) {
    return res.status(400).json({ error: 'patient_name and doctor_name are required' });
  }

  const visitUid = generateUid('opd_visits', 'OPD-2026');
  const vDate = visit_date || new Date().toISOString().slice(0, 10);
  const rxJson = typeof prescription === 'string' ? prescription : JSON.stringify(prescription);

  const ins = db.prepare(`
    INSERT INTO opd_visits (visit_uid, appointment_id, patient_id, patient_name, doctor_id, doctor_name, visit_date, chief_complaint, bp, heart_rate, temperature, spo2, weight_kg, height_cm, diagnosis, prescription_json, advice, followup_date, fee_amount, billed, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Completed')
  `).run(visitUid, appointment_id || null, patient_id || null, patient_name, doctor_id || null, doctor_name, vDate, chief_complaint || '', bp || '', heart_rate || '', temperature || '', spo2 || '', weight_kg || null, height_cm || null, diagnosis || '', rxJson, advice, followup_date, Number(fee_amount) || 0, generate_bill ? 1 : 0);

  if (appointment_id) {
    db.prepare("UPDATE appointments SET status = 'Completed' WHERE id = ?").run(appointment_id);
  }

  let invoice = null;
  if (generate_bill) {
    const invUid = generateUid('invoices', 'INV-2026');
    const fee = Number(fee_amount) || 500;
    const invRes = db.prepare(`
      INSERT INTO invoices (invoice_uid, patient_id, patient_name, department_type, reference_id, items_json, subtotal, discount_amount, tax_percent, tax_amount, total_amount, paid_amount, payment_status, payment_mode)
      VALUES (?, ?, ?, 'OPD', ?, ?, ?, 0, 0, 0, ?, 0, 'Pending', 'Cash')
    `).run(invUid, patient_id || null, patient_name, visitUid, JSON.stringify([{ item: `OPD Consultation (${doctor_name})`, qty: 1, rate: fee }]), fee, fee);
    invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(Number(invRes.lastInsertRowid));
  }

  const visit = db.prepare('SELECT * FROM opd_visits WHERE id = ?').get(Number(ins.lastInsertRowid));
  logAudit(actor.name, actor.role, 'OPD', 'COMPLETE_CONSULTATION', visitUid, `Completed OPD consultation for ${patient_name}`);
  res.status(201).json({ visit, invoice });
});

// 5. IPD Admit / Transfer / Discharge (Module F & U)
workflowRouter.post('/ipd/admit', (req, res) => {
  const actor = actorFromReq(req);
  const { patient_id, patient_name, doctor_id, doctor_name, bed_id, admission_date, admission_reason = '', diagnosis = '' } = req.body;
  if (!patient_name || !doctor_name || !bed_id) {
    return res.status(400).json({ error: 'patient_name, doctor_name, and bed_id are required' });
  }

  const bed = db.prepare('SELECT * FROM beds WHERE id = ?').get(Number(bed_id));
  if (!bed) return res.status(404).json({ error: 'Bed not found' });
  if (bed.status !== 'Available') return res.status(400).json({ error: `Bed ${bed.bed_no} is currently ${bed.status}` });

  const admissionUid = generateUid('ipd_admissions', 'IPD-2026');
  const admDate = admission_date || new Date().toISOString().slice(0, 10);

  const ins = db.prepare(`
    INSERT INTO ipd_admissions (admission_uid, patient_id, patient_name, doctor_id, doctor_name, ward_name, bed_id, bed_label, admission_date, admission_reason, diagnosis, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Admitted')
  `).run(admissionUid, patient_id || null, patient_name, doctor_id || null, doctor_name, bed.ward_name, bed.id, bed.bed_no, admDate, admission_reason, diagnosis);

  db.prepare("UPDATE beds SET status = 'Occupied', current_patient_id = ?, current_patient_name = ? WHERE id = ?")
    .run(patient_id || null, patient_name, bed.id);
  if (patient_id) {
    db.prepare("UPDATE patients SET status = 'Admitted' WHERE id = ?").run(patient_id);
  }

  const created = db.prepare('SELECT * FROM ipd_admissions WHERE id = ?').get(Number(ins.lastInsertRowid));
  logAudit(actor.name, actor.role, 'IPD', 'ADMIT_PATIENT', admissionUid, `Admitted ${patient_name} to bed ${bed.bed_no}`);
  res.status(201).json(created);
});

workflowRouter.post('/ipd/transfer', (req, res) => {
  const actor = actorFromReq(req);
  const { admission_id, to_bed_id, transfer_reason = 'Clinical requirement' } = req.body;
  const adm = db.prepare('SELECT * FROM ipd_admissions WHERE id = ?').get(Number(admission_id));
  if (!adm) return res.status(404).json({ error: 'Admission not found' });

  const newBed = db.prepare('SELECT * FROM beds WHERE id = ?').get(Number(to_bed_id));
  if (!newBed || newBed.status !== 'Available') {
    return res.status(400).json({ error: 'Target bed is not available' });
  }

  if (adm.bed_id) {
    db.prepare("UPDATE beds SET status = 'Cleaning', current_patient_id = NULL, current_patient_name = NULL WHERE id = ?").run(adm.bed_id);
    db.prepare("INSERT INTO housekeeping_tasks (room_label, ward_name, task_type, assigned_to, priority, status) VALUES (?, ?, 'Post-Transfer Sanitization', 'Lakshmi Devi', 'High', 'Dirty')")
      .run(adm.bed_label, adm.ward_name);
  }

  db.prepare("UPDATE beds SET status = 'Occupied', current_patient_id = ?, current_patient_name = ? WHERE id = ?")
    .run(adm.patient_id || null, adm.patient_name, newBed.id);
  db.prepare('UPDATE ipd_admissions SET ward_name = ?, bed_id = ?, bed_label = ? WHERE id = ?')
    .run(newBed.ward_name, newBed.id, newBed.bed_no, adm.id);
  db.prepare('INSERT INTO bed_transfers (admission_id, patient_name, from_bed, to_bed, transfer_reason) VALUES (?, ?, ?, ?, ?)')
    .run(adm.id, adm.patient_name, adm.bed_label, newBed.bed_no, transfer_reason);

  logAudit(actor.name, actor.role, 'IPD', 'TRANSFER_BED', adm.admission_uid, `Transferred ${adm.patient_name} from ${adm.bed_label} to ${newBed.bed_no}`);
  res.json(db.prepare('SELECT * FROM ipd_admissions WHERE id = ?').get(adm.id));
});

workflowRouter.post('/ipd/discharge', (req, res) => {
  const actor = actorFromReq(req);
  const { admission_id, discharge_summary = '', discharge_advice = '' } = req.body;
  const adm = db.prepare('SELECT * FROM ipd_admissions WHERE id = ?').get(Number(admission_id));
  if (!adm) return res.status(404).json({ error: 'Admission not found' });

  const dDate = new Date().toISOString().slice(0, 10);
  db.prepare("UPDATE ipd_admissions SET status = 'Discharged', discharge_date = ?, discharge_summary = ?, discharge_advice = ? WHERE id = ?")
    .run(dDate, discharge_summary, discharge_advice, adm.id);

  if (adm.bed_id) {
    db.prepare("UPDATE beds SET status = 'Cleaning', current_patient_id = NULL, current_patient_name = NULL WHERE id = ?").run(adm.bed_id);
    db.prepare("INSERT INTO housekeeping_tasks (room_label, ward_name, task_type, assigned_to, priority, status) VALUES (?, ?, 'Discharge Terminal Clean', 'Lakshmi Devi', 'High', 'Dirty')")
      .run(adm.bed_label, adm.ward_name);
  }
  if (adm.patient_id) {
    db.prepare("UPDATE patients SET status = 'Active' WHERE id = ?").run(adm.patient_id);
  }

  logAudit(actor.name, actor.role, 'IPD', 'DISCHARGE_PATIENT', adm.admission_uid, `Discharged ${adm.patient_name} from ${adm.bed_label}`);
  res.json(db.prepare('SELECT * FROM ipd_admissions WHERE id = ?').get(adm.id));
});

// 6. Emergency -> IPD Admission (Module G)
workflowRouter.post('/emergency/admit-to-ipd', (req, res) => {
  const actor = actorFromReq(req);
  const { emergency_id, bed_id, doctor_id, doctor_name } = req.body;
  const erCase = db.prepare('SELECT * FROM emergency_cases WHERE id = ?').get(Number(emergency_id));
  if (!erCase) return res.status(404).json({ error: 'Emergency case not found' });

  const bed = db.prepare('SELECT * FROM beds WHERE id = ?').get(Number(bed_id));
  if (!bed || bed.status !== 'Available') return res.status(400).json({ error: 'Selected bed is not available' });

  const admissionUid = generateUid('ipd_admissions', 'IPD-2026');
  const today = new Date().toISOString().slice(0, 10);
  const docName = doctor_name || erCase.assigned_doctor_name || 'Dr. Kabir Sharma';

  const ins = db.prepare(`
    INSERT INTO ipd_admissions (admission_uid, patient_id, patient_name, doctor_id, doctor_name, ward_name, bed_id, bed_label, admission_date, admission_reason, diagnosis, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Admitted')
  `).run(admissionUid, erCase.patient_id || null, erCase.patient_name, doctor_id || erCase.assigned_doctor_id || null, docName, bed.ward_name, bed.id, bed.bed_no, today, erCase.chief_complaint, erCase.treatment_notes || 'Emergency Admission');

  db.prepare("UPDATE beds SET status = 'Occupied', current_patient_id = ?, current_patient_name = ? WHERE id = ?")
    .run(erCase.patient_id || null, erCase.patient_name, bed.id);
  db.prepare("UPDATE emergency_cases SET outcome = 'Admitted to IPD', status = 'Completed' WHERE id = ?").run(erCase.id);

  logAudit(actor.name, actor.role, 'Emergency', 'ER_TO_IPD', erCase.er_uid, `Admitted ${erCase.patient_name} to IPD ${admissionUid}`);
  res.status(201).json(db.prepare('SELECT * FROM ipd_admissions WHERE id = ?').get(Number(ins.lastInsertRowid)));
});

// 7. Pharmacy Dispense & Stock Deduction + Invoice (Module H)
workflowRouter.post('/pharmacy/dispense', (req, res) => {
  const actor = actorFromReq(req);
  const { patient_id, patient_name, opd_visit_id = null, items = [], discount = 0, payment_mode = 'Cash' } = req.body;
  if (!patient_name || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'patient_name and at least one medicine item are required' });
  }

  let subtotal = 0;
  let taxAmount = 0;
  const processedItems = [];

  for (const item of items) {
    const qty = Number(item.qty) || 1;
    const batch = db.prepare('SELECT * FROM medicine_batches WHERE id = ?').get(Number(item.batch_id));
    if (!batch) return res.status(404).json({ error: `Batch #${item.batch_id} not found` });
    if (batch.quantity < qty) return res.status(400).json({ error: `Insufficient stock for ${batch.medicine_name} (Batch ${batch.batch_no})` });

    const med = db.prepare('SELECT * FROM medicines WHERE id = ?').get(batch.medicine_id);
    const rate = Number(batch.selling_price || med?.unit_price || 0);
    const lineTotal = rate * qty;
    const gstRate = Number(med?.gst_percent ?? 12);
    subtotal += lineTotal;
    taxAmount += (lineTotal * gstRate) / 100;

    db.prepare('UPDATE medicine_batches SET quantity = quantity - ? WHERE id = ?').run(qty, batch.id);
    processedItems.push({ medicine_name: batch.medicine_name, batch_no: batch.batch_no, qty, price: rate, line_total: lineTotal });
  }

  const disc = Number(discount) || 0;
  const totalAmount = Math.max(0, Number((subtotal - disc + taxAmount).toFixed(2)));
  const saleUid = generateUid('pharmacy_sales', 'PHM-2026');

  const saleRes = db.prepare(`
    INSERT INTO pharmacy_sales (sale_uid, patient_id, patient_name, opd_visit_id, items_json, subtotal, discount, tax_amount, total_amount, payment_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Paid')
  `).run(saleUid, patient_id || null, patient_name, opd_visit_id, JSON.stringify(processedItems), subtotal, disc, Number(taxAmount.toFixed(2)), totalAmount);

  const invUid = generateUid('invoices', 'INV-2026');
  db.prepare(`
    INSERT INTO invoices (invoice_uid, patient_id, patient_name, department_type, reference_id, items_json, subtotal, discount_amount, tax_percent, tax_amount, total_amount, paid_amount, payment_status, payment_mode)
    VALUES (?, ?, ?, 'Pharmacy', ?, ?, ?, ?, 12, ?, ?, ?, 'Paid', ?)
  `).run(invUid, patient_id || null, patient_name, saleUid, JSON.stringify(processedItems.map(i => ({ item: `${i.medicine_name} (${i.batch_no})`, qty: i.qty, rate: i.price }))), subtotal, disc, Number(taxAmount.toFixed(2)), totalAmount, totalAmount, payment_mode);

  logAudit(actor.name, actor.role, 'Pharmacy', 'DISPENSE_SALE', saleUid, `Dispensed ${processedItems.length} items to ${patient_name} (Total: ${totalAmount})`);
  res.status(201).json(db.prepare('SELECT * FROM pharmacy_sales WHERE id = ?').get(Number(saleRes.lastInsertRowid)));
});

// 8. Laboratory LIS Pipeline (Module I)
workflowRouter.post('/lab/advance', (req, res) => {
  const actor = actorFromReq(req);
  const { order_id, action, result_value, is_abnormal = 0, technician_notes = '', approved_by = 'Dr. Sneha Joshi' } = req.body;
  const order = db.prepare('SELECT * FROM lab_orders WHERE id = ?').get(Number(order_id));
  if (!order) return res.status(404).json({ error: 'Lab order not found' });

  const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
  if (action === 'collect') {
    const barcode = order.sample_barcode || `SMP-${1000 + order.id}`;
    db.prepare("UPDATE lab_orders SET status = 'Sample Collected', sample_barcode = ?, collected_at = ? WHERE id = ?").run(barcode, now, order.id);
  } else if (action === 'process') {
    db.prepare("UPDATE lab_orders SET status = 'Processing', processed_at = ?, technician_notes = ? WHERE id = ?").run(now, technician_notes || order.technician_notes, order.id);
  } else if (action === 'result') {
    db.prepare("UPDATE lab_orders SET status = 'Completed', result_value = ?, is_abnormal = ?, technician_notes = ?, processed_at = COALESCE(processed_at, ?) WHERE id = ?")
      .run(result_value || '', is_abnormal ? 1 : 0, technician_notes || order.technician_notes, now, order.id);
  } else if (action === 'approve') {
    db.prepare("UPDATE lab_orders SET status = 'Approved', approved_by = ?, approved_at = ? WHERE id = ?").run(approved_by, now, order.id);
  }

  logAudit(actor.name, actor.role, 'Laboratory', `LAB_${String(action).toUpperCase()}`, order.order_uid, `Lab order ${order.order_uid} -> ${action}`);
  res.json(db.prepare('SELECT * FROM lab_orders WHERE id = ?').get(order.id));
});

// 9. Billing Payment / Refund (Module K)
workflowRouter.post('/billing/payment', (req, res) => {
  const actor = actorFromReq(req);
  const { invoice_id, amount, payment_mode = 'Cash', reference_no = '', payment_type = 'Payment', notes = '' } = req.body;
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(Number(invoice_id));
  if (!inv) return res.status(404).json({ error: 'Invoice not found' });

  const amt = Number(amount) || 0;
  if (amt <= 0) return res.status(400).json({ error: 'Amount must be greater than zero' });

  const rcptUid = generateUid('payments', 'RCPT-2026');
  db.prepare(`
    INSERT INTO payments (receipt_uid, invoice_id, invoice_uid, patient_name, amount, payment_mode, reference_no, payment_type, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(rcptUid, inv.id, inv.invoice_uid, inv.patient_name, amt, payment_mode, reference_no, payment_type, notes);

  let paid = Number(inv.paid_amount || 0);
  let refunded = Number(inv.refund_amount || 0);
  if (payment_type === 'Refund') {
    refunded += amt;
    paid = Math.max(0, paid - amt);
  } else {
    paid += amt;
  }

  let status = 'Pending';
  if (payment_type === 'Refund' && paid === 0) status = 'Refunded';
  else if (paid >= Number(inv.total_amount)) status = 'Paid';
  else if (paid > 0) status = 'Partial';

  db.prepare('UPDATE invoices SET paid_amount = ?, refund_amount = ?, payment_status = ?, payment_mode = ? WHERE id = ?')
    .run(paid, refunded, status, payment_mode, inv.id);

  logAudit(actor.name, actor.role, 'Billing', `RECORD_${payment_type.toUpperCase()}`, inv.invoice_uid, `${payment_type} of ${amt} via ${payment_mode}`);
  res.json(db.prepare('SELECT * FROM invoices WHERE id = ?').get(inv.id));
});

// 10. HR Monthly Payroll Run (Module O)
workflowRouter.post('/hr/run-payroll', (req, res) => {
  const actor = actorFromReq(req);
  const { month_year } = req.body;
  if (!month_year) return res.status(400).json({ error: 'month_year (e.g. 2026-12) is required' });

  const activeStaff = db.prepare("SELECT * FROM staff WHERE status = 'Active'").all();
  const created = [];

  for (const s of activeStaff) {
    const exists = db.prepare('SELECT id FROM payrolls WHERE staff_id = ? AND month_year = ?').get(s.id, month_year);
    if (exists) continue;

    const net = Number(s.basic_salary || 0) + Number(s.hra || 0) + Number(s.allowances || 0) - Number(s.deductions || 0);
    const uid = generateUid('payrolls', 'PAY-2026');
    const ins = db.prepare(`
      INSERT INTO payrolls (payslip_uid, staff_id, staff_name, department_name, month_year, basic_salary, hra, allowances, deductions, net_salary, present_days, leave_days, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 26, 0, 'Processed')
    `).run(uid, s.id, s.full_name, s.department_name, month_year, s.basic_salary, s.hra, s.allowances, s.deductions, net);
    created.push(db.prepare('SELECT * FROM payrolls WHERE id = ?').get(Number(ins.lastInsertRowid)));
  }

  logAudit(actor.name, actor.role, 'HR & Payroll', 'RUN_PAYROLL', month_year, `Generated ${created.length} payslips for ${month_year}`);
  res.status(201).json({ month_year, generated_count: created.length, payslips: created });
});

// 11. Inventory GRN & Stock Transfer (Module P)
workflowRouter.post('/inventory/receive-po', (req, res) => {
  const actor = actorFromReq(req);
  const { po_id } = req.body;
  const po = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(Number(po_id));
  if (!po) return res.status(404).json({ error: 'Purchase Order not found' });
  if (po.status === 'Received') return res.status(400).json({ error: 'PO already received' });

  const today = new Date().toISOString().slice(0, 10);
  db.prepare("UPDATE purchase_orders SET status = 'Received', received_at = ? WHERE id = ?").run(today, po.id);
  if (po.item_id) {
    db.prepare('UPDATE inventory_items SET stock_qty = stock_qty + ? WHERE id = ?').run(po.ordered_qty, po.item_id);
  }
  logAudit(actor.name, actor.role, 'Inventory', 'GRN_RECEIVE', po.po_uid, `Received ${po.ordered_qty} units of ${po.item_name}`);
  res.json(db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(po.id));
});

workflowRouter.post('/inventory/transfer', (req, res) => {
  const actor = actorFromReq(req);
  const { item_id, from_location, to_location, quantity, transferred_by } = req.body;
  const item = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(Number(item_id));
  if (!item) return res.status(404).json({ error: 'Inventory item not found' });
  const qty = Number(quantity) || 0;
  if (qty <= 0 || item.stock_qty < qty) return res.status(400).json({ error: 'Invalid transfer quantity or insufficient stock' });

  const uid = generateUid('stock_transfers', 'TRF-2026');
  const ins = db.prepare(`
    INSERT INTO stock_transfers (transfer_uid, item_id, item_name, from_location, to_location, quantity, transferred_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(uid, item.id, item.name, from_location || item.location, to_location, qty, transferred_by || actor.name);

  db.prepare('UPDATE inventory_items SET stock_qty = stock_qty - ? WHERE id = ?').run(qty, item.id);
  logAudit(actor.name, actor.role, 'Inventory', 'STOCK_TRANSFER', uid, `Transferred ${qty} ${item.name} from ${from_location} to ${to_location}`);
  res.status(201).json(db.prepare('SELECT * FROM stock_transfers WHERE id = ?').get(Number(ins.lastInsertRowid)));
});

// 12. Blood Bank Issue & Ambulance Dispatch (Modules R & S)
workflowRouter.post('/blood/issue', (req, res) => {
  const actor = actorFromReq(req);
  const { bag_id, patient_name } = req.body;
  const bag = db.prepare('SELECT * FROM blood_stock WHERE id = ?').get(Number(bag_id));
  if (!bag || bag.status !== 'Available') return res.status(400).json({ error: 'Blood bag is not available' });

  db.prepare("UPDATE blood_stock SET status = 'Issued', issued_to_patient = ? WHERE id = ?").run(patient_name, bag.id);
  logAudit(actor.name, actor.role, 'Blood Bank', 'ISSUE_BLOOD', bag.bag_uid, `Issued ${bag.blood_group} (${bag.component}) to ${patient_name}`);
  res.json(db.prepare('SELECT * FROM blood_stock WHERE id = ?').get(bag.id));
});

workflowRouter.post('/ambulance/dispatch', (req, res) => {
  const actor = actorFromReq(req);
  const { ambulance_id, patient_name, pickup_location, destination = 'Hospital ER', emergency_level = 'Critical' } = req.body;
  const amb = db.prepare('SELECT * FROM ambulances WHERE id = ?').get(Number(ambulance_id));
  if (!amb) return res.status(404).json({ error: 'Ambulance not found' });

  const uid = generateUid('ambulance_dispatches', 'AMB-2026');
  const ins = db.prepare(`
    INSERT INTO ambulance_dispatches (dispatch_uid, ambulance_id, vehicle_no, patient_name, pickup_location, destination, emergency_level, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'En Route')
  `).run(uid, amb.id, amb.vehicle_no, patient_name, pickup_location, destination, emergency_level);

  db.prepare("UPDATE ambulances SET status = 'Dispatched', current_location = ?, last_dispatch_at = datetime('now', 'localtime') WHERE id = ?")
    .run(pickup_location, amb.id);

  logAudit(actor.name, actor.role, 'Ambulance', 'DISPATCH_AMBULANCE', uid, `Dispatched ${amb.vehicle_no} to ${pickup_location}`);
  res.status(201).json(db.prepare('SELECT * FROM ambulance_dispatches WHERE id = ?').get(Number(ins.lastInsertRowid)));
});

// 13. Reports & Analytics (Module Q - All 10 categories)
workflowRouter.get('/reports/:type', (req, res) => {
  const { type } = req.params;
  switch (type) {
    case 'patients':
      return res.json({
        title: 'Patient Demographics & Status Report',
        rows: db.prepare('SELECT patient_uid, full_name, age, gender, blood_group, phone, status, created_at FROM patients ORDER BY id DESC').all(),
        summary: db.prepare('SELECT status, COUNT(*) as count FROM patients GROUP BY status').all()
      });
    case 'doctors':
      return res.json({
        title: 'Doctor Performance & Consultation Report',
        rows: db.prepare(`
          SELECT d.doctor_uid, d.full_name, d.specialization, d.department_name, d.opd_fee, d.rating,
                 COUNT(DISTINCT o.id) as opd_count, COALESCE(SUM(o.fee_amount), 0) as opd_revenue
          FROM doctors d
          LEFT JOIN opd_visits o ON o.doctor_name = d.full_name
          GROUP BY d.id
        `).all()
      });
    case 'appointments':
      return res.json({
        title: 'Appointment & Queue Report',
        rows: db.prepare('SELECT token_number, patient_name, doctor_name, department_name, appointment_date, time_slot, booking_type, status FROM appointments ORDER BY id DESC').all(),
        summary: db.prepare('SELECT status, COUNT(*) as count FROM appointments GROUP BY status').all()
      });
    case 'revenue':
      return res.json({
        title: 'Revenue & Collection Report',
        rows: db.prepare('SELECT invoice_uid, patient_name, department_type, subtotal, discount_amount, tax_amount, total_amount, paid_amount, refund_amount, payment_status, payment_mode, created_at FROM invoices ORDER BY id DESC').all(),
        summary: db.prepare('SELECT department_type, COALESCE(SUM(total_amount),0) as billed, COALESCE(SUM(paid_amount),0) as collected FROM invoices GROUP BY department_type').all()
      });
    case 'pharmacy':
      return res.json({
        title: 'Pharmacy Stock, Batch & Sales Report',
        rows: db.prepare(`
          SELECT m.sku, m.name, m.category, b.batch_no, b.expiry_date, b.quantity, b.selling_price, b.supplier_name
          FROM medicine_batches b
          LEFT JOIN medicines m ON m.id = b.medicine_id
          ORDER BY b.expiry_date ASC
        `).all()
      });
    case 'lab':
      return res.json({
        title: 'Laboratory Turnaround & Diagnostics Report',
        rows: db.prepare('SELECT order_uid, sample_barcode, patient_name, test_name, status, result_value, is_abnormal, approved_by, price FROM lab_orders ORDER BY id DESC').all(),
        summary: db.prepare('SELECT status, COUNT(*) as count FROM lab_orders GROUP BY status').all()
      });
    case 'occupancy':
      return res.json({
        title: 'Ward & Bed Occupancy Report',
        rows: db.prepare('SELECT bed_no, room_no, ward_name, status, current_patient_name FROM beds ORDER BY ward_name, bed_no').all(),
        summary: db.prepare('SELECT ward_name, COUNT(*) as total_beds, SUM(CASE WHEN status="Occupied" THEN 1 ELSE 0 END) as occupied_beds FROM beds GROUP BY ward_name').all()
      });
    case 'insurance':
      return res.json({
        title: 'Insurance Pre-Auth & Claim Settlement Report',
        rows: db.prepare('SELECT claim_uid, patient_name, company_name, claim_type, preauth_status, claimed_amount, settled_amount, claim_status, submitted_at FROM insurance_claims ORDER BY id DESC').all()
      });
    case 'staff':
      return res.json({
        title: 'Staff Directory & Payroll Summary Report',
        rows: db.prepare('SELECT emp_code, full_name, role_title, department_name, basic_salary, hra, allowances, deductions, (basic_salary + hra + allowances - deductions) as net_salary, status FROM staff ORDER BY id DESC').all()
      });
    default:
      return res.json({
        title: 'Executive Management Analytics',
        rows: db.prepare('SELECT module, action, actor_name, entity_id, details, created_at FROM audit_logs ORDER BY id DESC LIMIT 30').all()
      });
  }
});
