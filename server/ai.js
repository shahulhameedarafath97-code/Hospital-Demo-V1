import express from 'express';
import { db, logAudit } from './db.js';

export const aiRouter = express.Router();

function maskKey(k) {
  if (!k || k.length < 8) return k ? '••••' : '';
  return `${k.slice(0, 4)}••••${k.slice(-4)}`;
}

function getLiveHospitalContext(userMessage = '') {
  const q = String(userMessage).toLowerCase();
  const patients = db.prepare('SELECT id, patient_uid, full_name, age, gender, blood_group, phone, status FROM patients ORDER BY id DESC').all();
  const doctors = db.prepare('SELECT id, full_name, specialization, department_name, opd_fee, available_days, available_time, status FROM doctors').all();
  const beds = db.prepare('SELECT bed_no, ward_name, status, current_patient_name FROM beds').all();
  const appointments = db.prepare('SELECT token_number, patient_name, doctor_name, appointment_date, time_slot, status FROM appointments ORDER BY id DESC LIMIT 15').all();
  const erCases = db.prepare("SELECT er_uid, patient_name, triage_level, chief_complaint, assigned_doctor_name, status FROM emergency_cases WHERE status = 'Active'").all();
  const labPending = db.prepare("SELECT order_uid, patient_name, test_name, status FROM lab_orders WHERE status != 'Approved'").all();
  const invoices = db.prepare('SELECT invoice_uid, patient_name, department_type, total_amount, paid_amount, payment_status FROM invoices ORDER BY id DESC LIMIT 20').all();
  const claims = db.prepare('SELECT claim_uid, patient_name, company_name, claimed_amount, settled_amount, claim_status FROM insurance_claims').all();
  const lowMeds = db.prepare(`
    SELECT m.name, m.reorder_level, COALESCE(SUM(b.quantity), 0) as stock
    FROM medicines m LEFT JOIN medicine_batches b ON b.medicine_id = m.id
    GROUP BY m.id HAVING stock <= m.reorder_level
  `).all();
  const nearExpiry = db.prepare("SELECT medicine_name, batch_no, expiry_date, quantity FROM medicine_batches WHERE expiry_date <= '2027-06-30'").all();
  const lowInv = db.prepare('SELECT name, stock_qty, reorder_level, unit FROM inventory_items WHERE stock_qty <= reorder_level').all();
  const bloodStock = db.prepare("SELECT blood_group, component, COUNT(*) as bags, SUM(units_ml) as total_ml FROM blood_stock WHERE status = 'Available' GROUP BY blood_group, component").all();
  const ambulances = db.prepare('SELECT vehicle_no, driver_name, status, current_location FROM ambulances').all();

  // Check if user mentioned a specific patient
  const matchedPatient = patients.find((p) => q.includes(p.full_name.toLowerCase()) || q.includes(p.patient_uid.toLowerCase()));
  let patientDetail = null;
  if (matchedPatient) {
    patientDetail = {
      patient: matchedPatient,
      allergies: db.prepare('SELECT allergen, severity, reaction FROM patient_allergies WHERE patient_id = ?').all(matchedPatient.id),
      history: db.prepare('SELECT condition_name, status, notes FROM patient_medical_history WHERE patient_id = ?').all(matchedPatient.id),
      opd: db.prepare('SELECT visit_uid, visit_date, doctor_name, diagnosis, advice FROM opd_visits WHERE patient_id = ?').all(matchedPatient.id),
      ipd: db.prepare('SELECT admission_uid, ward_name, bed_label, status, diagnosis FROM ipd_admissions WHERE patient_id = ?').all(matchedPatient.id),
      invoices: db.prepare('SELECT invoice_uid, total_amount, paid_amount, payment_status FROM invoices WHERE patient_id = ?').all(matchedPatient.id)
    };
  }

  return {
    patients,
    doctors,
    beds,
    appointments,
    erCases,
    labPending,
    invoices,
    claims,
    lowMeds,
    nearExpiry,
    lowInv,
    bloodStock,
    ambulances,
    patientDetail
  };
}

function buildSuggestedActions(text) {
  const t = text.toLowerCase();
  const actions = [];
  if (/(bed|ward|ipd|admit|icu)/.test(t)) actions.push({ label: 'Open IPD & Bed Map', module: 'ipd' });
  if (/(patient|ehr|allerg|history|uhid)/.test(t)) actions.push({ label: 'Open Patient Management', module: 'patients' });
  if (/(appointment|token|queue|book|schedule)/.test(t)) actions.push({ label: 'Open Appointments & Queue', module: 'appointments' });
  if (/(medicine|pharmacy|stock|expiry|batch|rx)/.test(t)) actions.push({ label: 'Open Pharmacy', module: 'pharmacy' });
  if (/(bill|invoice|revenue|payment|gst|refund|collection)/.test(t)) actions.push({ label: 'Open Billing & Finance', module: 'billing' });
  if (/(lab|sample|test|pathology)/.test(t)) actions.push({ label: 'Open Laboratory (LIS)', module: 'lab' });
  if (/(er|emergency|triage|chest pain|trauma|ambulance)/.test(t)) actions.push({ label: 'Open Emergency & Triage', module: 'emergency' });
  if (/(blood|donor)/.test(t)) actions.push({ label: 'Open Blood Bank', module: 'blood' });
  if (/(claim|insurance|tpa)/.test(t)) actions.push({ label: 'Open Insurance & TPA', module: 'insurance' });
  if (/(sms|whatsapp|email|remind|notify)/.test(t)) actions.push({ label: 'Open Communication Hub', module: 'communication' });
  if (actions.length === 0) actions.push({ label: 'Open Super Admin Dashboard', module: 'admin' });
  return actions.slice(0, 3);
}

function runBuiltinCopilot(message, ctx, activeModule = 'admin') {
  const q = message.toLowerCase();

  // 1. Specific Patient Lookup
  if (ctx.patientDetail) {
    const { patient, allergies, history, opd, ipd, invoices } = ctx.patientDetail;
    const due = invoices.reduce((s, i) => s + Math.max(0, Number(i.total_amount) - Number(i.paid_amount)), 0);
    return {
      reply: [
        `**Patient Summary: ${patient.full_name} (${patient.patient_uid})**`,
        `• Demographics: ${patient.age} yrs, ${patient.gender}, Blood Group **${patient.blood_group}**, Status: **${patient.status}**`,
        `• Allergies: ${allergies.length ? allergies.map((a) => `${a.allergen} (${a.severity})`).join(', ') : 'None recorded'}`,
        `• Medical History: ${history.length ? history.map((h) => `${h.condition_name} [${h.status}]`).join(', ') : 'None recorded'}`,
        `• Encounters: ${opd.length} OPD visits, ${ipd.length} IPD admissions${ipd[0] ? ` (Latest: ${ipd[0].ward_name} / ${ipd[0].bed_label} - ${ipd[0].status})` : ''}`,
        `• Billing Balance Due: ₹${due.toLocaleString('en-IN')}`
      ].join('\n'),
      actions: [{ label: 'Open Patient EHR', module: 'patients' }, { label: 'Open Billing', module: 'billing' }]
    };
  }

  // 2. Bed Availability / IPD
  if (/(bed|ward|icu|occupancy|admit)/.test(q)) {
    const avail = ctx.beds.filter((b) => b.status === 'Available');
    const occ = ctx.beds.filter((b) => b.status === 'Occupied');
    const clean = ctx.beds.filter((b) => b.status === 'Cleaning');
    return {
      reply: [
        `**Live Bed & Ward Status (${avail.length} Available / ${ctx.beds.length} Total)**`,
        `• Available Beds: ${avail.map((b) => `${b.bed_no} (${b.ward_name})`).join(', ') || 'None'}`,
        `• Occupied Beds (${occ.length}): ${occ.map((b) => `${b.bed_no} → ${b.current_patient_name}`).join(', ') || 'None'}`,
        `• Cleaning / Turnaround (${clean.length}): ${clean.map((b) => b.bed_no).join(', ') || 'None'}`
      ].join('\n'),
      actions: [{ label: 'Open IPD & Bed Map', module: 'ipd' }, { label: 'Open Housekeeping', module: 'housekeeping' }]
    };
  }

  // 3. Pharmacy / Inventory / Expiry
  if (/(stock|expiry|expire|pharmacy|medicine|inventory|reorder)/.test(q)) {
    return {
      reply: [
        `**Pharmacy & Store Alerts**`,
        `• Low-Stock Medicines: ${ctx.lowMeds.length ? ctx.lowMeds.map((m) => `${m.name} (${m.stock} left, reorder ≤ ${m.reorder_level})`).join(', ') : 'All medicines adequately stocked'}`,
        `• Near-Expiry Batches (≤ 2027-06): ${ctx.nearExpiry.length ? ctx.nearExpiry.map((b) => `${b.medicine_name} [${b.batch_no}] exp ${b.expiry_date} (${b.quantity} units)`).join('; ') : 'No immediate expiry alerts'}`,
        `• Store Low Inventory: ${ctx.lowInv.length ? ctx.lowInv.map((i) => `${i.name} (${i.stock_qty} ${i.unit})`).join(', ') : 'Store stock healthy'}`
      ].join('\n'),
      actions: [{ label: 'Open Pharmacy', module: 'pharmacy' }, { label: 'Open Inventory', module: 'inventory' }]
    };
  }

  // 4. Billing / Revenue / Insurance
  if (/(revenue|bill|invoice|payment|pending|money|finance|claim|insurance)/.test(q)) {
    const totalBilled = ctx.invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0);
    const totalPaid = ctx.invoices.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
    const pendingInvs = ctx.invoices.filter((i) => i.payment_status !== 'Paid');
    const openClaims = ctx.claims.filter((c) => c.claim_status !== 'Settled');
    return {
      reply: [
        `**Financial & Insurance Summary**`,
        `• Total Billed: ₹${totalBilled.toLocaleString('en-IN')} | Collected: ₹${totalPaid.toLocaleString('en-IN')} | Outstanding: ₹${Math.max(0, totalBilled - totalPaid).toLocaleString('en-IN')}`,
        `• Pending/Partial Invoices (${pendingInvs.length}): ${pendingInvs.map((i) => `${i.invoice_uid} (${i.patient_name}: ₹${Number(i.total_amount) - Number(i.paid_amount)} due)`).join(', ') || 'None'}`,
        `• Open Insurance Claims (${openClaims.length}): ${openClaims.map((c) => `${c.claim_uid} (${c.company_name} - ${c.claim_status})`).join(', ') || 'All settled'}`
      ].join('\n'),
      actions: [{ label: 'Open Billing & Finance', module: 'billing' }, { label: 'Open Insurance & TPA', module: 'insurance' }]
    };
  }

  // 5. Blood Bank & Ambulance
  if (/(blood|donor|ambulance|dispatch)/.test(q)) {
    return {
      reply: [
        `**Blood Bank & Ambulance Readiness**`,
        `• Blood Units Available: ${ctx.bloodStock.map((b) => `${b.blood_group} ${b.component}: ${b.bags} bag(s) (${b.total_ml} ml)`).join(' | ') || 'None'}`,
        `• Ambulance Fleet: ${ctx.ambulances.map((a) => `${a.vehicle_no} (${a.status} @ ${a.current_location})`).join(' | ')}`
      ].join('\n'),
      actions: [{ label: 'Open Blood Bank', module: 'blood' }, { label: 'Open Ambulance', module: 'ambulance' }]
    };
  }

  // 6. Queue / ER / Lab / Doctors
  if (/(queue|appointment|token|er|emergency|lab|doctor)/.test(q)) {
    const waiting = ctx.appointments.filter((a) => a.status === 'Waiting' || a.status === 'In Consultation');
    return {
      reply: [
        `**Clinical Queues & Active Operations**`,
        `• OPD Queue (${waiting.length}): ${waiting.map((a) => `${a.token_number} ${a.patient_name} → ${a.doctor_name} [${a.status}]`).join(' | ') || 'Queue clear'}`,
        `• Active ER Cases (${ctx.erCases.length}): ${ctx.erCases.map((e) => `${e.er_uid} ${e.patient_name} (${e.triage_level})`).join(' | ') || 'No active ER cases'}`,
        `• Pending Lab Tests (${ctx.labPending.length}): ${ctx.labPending.map((l) => `${l.order_uid} ${l.test_name} [${l.status}]`).join(' | ') || 'All approved'}`,
        `• Active Doctors (${ctx.doctors.length}): ${ctx.doctors.map((d) => `${d.full_name} (${d.specialization})`).join(', ')}`
      ].join('\n'),
      actions: [{ label: 'Open Appointments', module: 'appointments' }, { label: 'Open Emergency', module: 'emergency' }, { label: 'Open Lab LIS', module: 'lab' }]
    };
  }

  // 7. Symptom Triage / Clinical Routing Helper
  if (/(symptom|triage|chest pain|fever|headache|fracture|breathe|recommend)/.test(q)) {
    let dept = 'General Medicine';
    let level = 'Yellow - Urgent';
    if (/(chest pain|breath|unconscious|bleed|stroke|cardiac)/.test(q)) {
      dept = 'Cardiology / Emergency & Trauma';
      level = 'Red - Resuscitation';
    } else if (/(migraine|headache|seizure|dizzy)/.test(q)) {
      dept = 'Neurology';
    } else if (/(fracture|bone|joint|trauma)/.test(q)) {
      dept = 'Orthopedics';
      level = 'Orange - Emergent';
    }
    const matchingDocs = ctx.doctors.filter((d) => dept.toLowerCase().includes(d.department_name?.toLowerCase() || 'general'));
    return {
      reply: [
        `**AI Triage & Routing Guidance** *(Advisory — verify clinically)*`,
        `• Suggested Triage Priority: **${level}**`,
        `• Recommended Department: **${dept}**`,
        `• Available Specialists: ${matchingDocs.length ? matchingDocs.map((d) => `${d.full_name} (${d.available_days} ${d.available_time}, Fee ₹${d.opd_fee})`).join(', ') : ctx.doctors.slice(0, 2).map((d) => d.full_name).join(', ')}`
      ].join('\n'),
      actions: [{ label: 'Book Appointment', module: 'appointments' }, { label: 'Log ER Triage', module: 'emergency' }]
    };
  }

  // 8. Message / Summary Drafting
  if (/(draft|whatsapp|sms|reminder|template|help)/.test(q)) {
    return {
      reply: [
        `**Drafted Patient Notification & Quick Help**`,
        `Sample WhatsApp/SMS Message:\n*"Dear Patient, this is a reminder from Aurelia Apex Multi-Specialty Hospital regarding your upcoming consultation. Please arrive 15 minutes early with your UHID. Reply HELP for assistance."*`,
        `\n**What I can help you with right now (Active Module: ${activeModule.toUpperCase()}):**`,
        `• Ask about **bed availability**, **patient summaries** (e.g., *"Show patient Aarav Sharma"*), **low stock & expiry**, **revenue & pending bills**, **ER/OPD/Lab queues**, **blood bank**, or **symptom triage routing**.`,
        `• Click the **Gear icon** above to connect your own **Google Gemini**, **OpenAI**, or **Local Ollama** LLM!`
      ].join('\n'),
      actions: [{ label: 'Open Communication Hub', module: 'communication' }]
    };
  }

  // Default Overview
  const availBeds = ctx.beds.filter((b) => b.status === 'Available').length;
  return {
    reply: [
      `**Aurelia HMS AI Copilot** *(Live Database Snapshot)*`,
      `• Patients: **${ctx.patients.length}** | Active ER: **${ctx.erCases.length}** | Available Beds: **${availBeds}/${ctx.beds.length}**`,
      `• Waiting OPD Tokens: **${ctx.appointments.filter((a) => a.status === 'Waiting').length}** | Pending Lab Orders: **${ctx.labPending.length}**`,
      `• Alerts: **${ctx.lowMeds.length}** low-stock meds, **${ctx.nearExpiry.length}** near-expiry batches, **${ctx.lowInv.length}** store items below reorder.`,
      `\nTry asking: *"Show patient Meera Krishnan"*, *"Check bed availability"*, *"Pending bills & claims"*, or *"Triage chest pain patient"*.`
    ].join('\n'),
    actions: buildSuggestedActions(message)
  };
}

async function callExternalProvider(cfg, systemPrompt, history, userMessage) {
  if (cfg.provider === 'gemini') {
    const model = cfg.model || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.api_key)}`;
    const contents = [
      ...history.slice(-6).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      })),
      { role: 'user', parts: [{ text: userMessage }] }
    ];
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: Number(cfg.temperature ?? 0.3) }
      })
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error?.message || `Gemini HTTP ${resp.status}`);
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
    if (!text) throw new Error('Empty response from Gemini');
    return text;
  }

  // OpenAI or Custom OpenAI-compatible (Ollama, LM Studio, Groq, etc.)
  const base = (cfg.base_url || (cfg.provider === 'openai' ? 'https://api.openai.com/v1' : 'http://localhost:11434/v1')).replace(/\/+$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (cfg.api_key) headers.Authorization = `Bearer ${cfg.api_key}`;

  const resp = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: cfg.model || (cfg.provider === 'openai' ? 'gpt-4o-mini' : 'llama3.2'),
      temperature: Number(cfg.temperature ?? 0.3),
      messages: [
        { role: 'system', content: systemPrompt },
        ...history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: userMessage }
      ]
    })
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error?.message || `LLM HTTP ${resp.status}`);
  const text = data.choices?.[0]?.message?.content || '';
  if (!text) throw new Error('Empty response from LLM provider');
  return text;
}

aiRouter.get('/config', (_req, res) => {
  const cfg = db.prepare('SELECT id, provider, model, api_key, base_url, temperature, updated_at FROM ai_settings WHERE id = 1').get();
  res.json({
    ...cfg,
    has_api_key: Boolean(cfg?.api_key),
    api_key_masked: maskKey(cfg?.api_key),
    api_key: ''
  });
});

aiRouter.post('/config', (req, res) => {
  const { provider = 'builtin', model = 'hms-local-copilot', api_key, base_url = '', temperature = 0.3 } = req.body;
  const existing = db.prepare('SELECT api_key FROM ai_settings WHERE id = 1').get();
  const nextKey = api_key !== undefined && api_key !== '' ? api_key : (existing?.api_key || '');

  db.prepare(`
    UPDATE ai_settings
    SET provider = ?, model = ?, api_key = ?, base_url = ?, temperature = ?, updated_at = datetime('now', 'localtime')
    WHERE id = 1
  `).run(provider, model, nextKey, base_url, Number(temperature ?? 0.3));

  logAudit(req.headers['x-actor-name'], req.headers['x-actor-role'], 'AI Assistant', 'UPDATE_AI_CONFIG', provider, `Configured AI provider: ${provider} (${model})`);
  const updated = db.prepare('SELECT id, provider, model, api_key, base_url, temperature, updated_at FROM ai_settings WHERE id = 1').get();
  res.json({ ...updated, has_api_key: Boolean(updated.api_key), api_key_masked: maskKey(updated.api_key), api_key: '' });
});

aiRouter.post('/test', async (_req, res) => {
  const cfg = db.prepare('SELECT * FROM ai_settings WHERE id = 1').get();
  if (!cfg || cfg.provider === 'builtin') {
    return res.json({ ok: true, message: 'Built-in HMS AI Copilot is active and connected to live SQLite database.' });
  }
  try {
    const reply = await callExternalProvider(cfg, 'You are an AI assistant. Reply briefly with OK.', [], 'Reply with: Connection verified.');
    res.json({ ok: true, message: `Connected to ${cfg.provider} (${cfg.model}): ${reply.slice(0, 80)}` });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

aiRouter.get('/history', (_req, res) => {
  const rows = db.prepare('SELECT * FROM ai_chat_history ORDER BY id ASC LIMIT 60').all();
  res.json(rows.map((r) => ({ ...r, actions: JSON.parse(r.actions_json || '[]') })));
});

aiRouter.delete('/history', (_req, res) => {
  db.prepare('DELETE FROM ai_chat_history').run();
  res.json({ cleared: true });
});

aiRouter.post('/chat', async (req, res) => {
  const { message, activeModule = 'admin', actorRole = 'Super Admin' } = req.body;
  const actorName = req.headers['x-actor-name'] || 'Admin User';
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'Message is required' });
  }

  const cfg = db.prepare('SELECT * FROM ai_settings WHERE id = 1').get();
  const ctx = getLiveHospitalContext(message);
  const history = db.prepare('SELECT role, content FROM ai_chat_history ORDER BY id DESC LIMIT 8').all().reverse();

  db.prepare('INSERT INTO ai_chat_history (role, content, actor_name) VALUES (?, ?, ?)').run('user', message.trim(), actorName);

  let reply = '';
  let actions = buildSuggestedActions(message);
  let providerUsed = 'Built-in HMS AI';
  let fallbackWarning = null;

  if (cfg && cfg.provider !== 'builtin' && (cfg.api_key || cfg.provider === 'custom')) {
    const systemPrompt = [
      `You are Aurelia HMS AI Copilot inside an enterprise Hospital Management System (Modules A-Z).`,
      `Current user role: ${actorRole}. Current screen module: ${activeModule}.`,
      `Answer concisely, clearly, and accurately using ONLY the live hospital database snapshot below. Never invent patient or billing numbers.`,
      `LIVE HOSPITAL SNAPSHOT JSON:\n${JSON.stringify(ctx)}`
    ].join('\n\n');

    try {
      reply = await callExternalProvider(cfg, systemPrompt, history, message.trim());
      providerUsed = `${cfg.provider} (${cfg.model})`;
    } catch (err) {
      fallbackWarning = err.message;
      const localRes = runBuiltinCopilot(message, ctx, activeModule);
      reply = `*(External AI fallback — ${err.message})*\n\n${localRes.reply}`;
      actions = localRes.actions;
      providerUsed = 'Built-in HMS AI (Fallback)';
    }
  } else {
    const localRes = runBuiltinCopilot(message, ctx, activeModule);
    reply = localRes.reply;
    actions = localRes.actions;
  }

  const ins = db.prepare('INSERT INTO ai_chat_history (role, content, provider_used, actions_json, actor_name) VALUES (?, ?, ?, ?, ?)')
    .run('assistant', reply, providerUsed, JSON.stringify(actions), actorName);

  res.json({
    id: Number(ins.lastInsertRowid),
    role: 'assistant',
    content: reply,
    provider_used: providerUsed,
    actions,
    fallbackWarning
  });
});
