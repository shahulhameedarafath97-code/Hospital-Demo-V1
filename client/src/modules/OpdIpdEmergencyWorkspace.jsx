import React, { useEffect, useState } from 'react';
import { Stethoscope, Bed, Siren, Plus, ArrowRightLeft, LogOut, ClipboardCheck } from 'lucide-react';
import { api, formatCurrency } from '../api';
import { PageHeader, Tabs, DataTable, StatusBadge, Modal, DynamicFormFields, ResourceCrudPanel, StatCard } from '../components/ui';

export function OpdWorkspace({ onToast }) {
  const [visits, setVisits] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [rxRows, setRxRows] = useState([{ medicine: '', dosage: '1-0-1', days: 5 }]);
  const [form, setForm] = useState({ visit_date: new Date().toISOString().slice(0, 10), fee_amount: 800, generate_bill: 'yes' });

  const load = async () => {
    try {
      const [v, p, d, a] = await Promise.all([
        api.list('opd_visits'),
        api.list('patients'),
        api.list('doctors'),
        api.list('appointments')
      ]);
      setVisits(v);
      setPatients(p);
      setDoctors(d);
      setAppointments(a.filter((x) => x.status !== 'Cancelled'));
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveConsult = async (e) => {
    e.preventDefault();
    try {
      const pat = patients.find((p) => String(p.id) === String(form.patient_id));
      const doc = doctors.find((d) => String(d.id) === String(form.doctor_id));
      const cleanRx = rxRows.filter((r) => r.medicine.trim());
      const res = await api.postWorkflow('/opd/consult', {
        ...form,
        patient_id: pat?.id || null,
        patient_name: pat?.full_name || form.patient_name,
        doctor_id: doc?.id || null,
        doctor_name: doc?.full_name || form.doctor_name,
        fee_amount: Number(form.fee_amount || doc?.opd_fee || 500),
        prescription: cleanRx,
        generate_bill: form.generate_bill !== 'no'
      });
      onToast(`OPD Visit ${res.visit.visit_uid} saved${res.invoice ? ` & Invoice ${res.invoice.invoice_uid} generated` : ''}`);
      setModalOpen(false);
      setRxRows([{ medicine: '', dosage: '1-0-1', days: 5 }]);
      load();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="E. OPD — Outpatient Department"
        subtitle="OPD registration, vital signs, clinical diagnosis, digital e-prescription, follow-up & consultation billing"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Stethoscope size={15} /> New OPD Consultation
          </button>
        }
      />

      <div className="card">
        <DataTable
          rows={visits}
          searchPlaceholder="Search visit ID, patient, doctor, diagnosis..."
          columns={[
            { key: 'visit_uid', label: 'Visit ID', render: (r) => <strong>{r.visit_uid}</strong> },
            { key: 'visit_date', label: 'Date' },
            { key: 'patient_name', label: 'Patient' },
            { key: 'doctor_name', label: 'Doctor' },
            { key: 'bp', label: 'Vitals', render: (r) => `BP ${r.bp || '—'} | HR ${r.heart_rate || '—'} | SpO2 ${r.spo2 || '—'}` },
            { key: 'diagnosis', label: 'Diagnosis' },
            {
              key: 'prescription_json',
              label: 'Prescription',
              render: (r) => {
                try {
                  const arr = JSON.parse(r.prescription_json || '[]');
                  return arr.map((x) => `${x.medicine} (${x.dosage})`).join(', ') || '—';
                } catch { return '—'; }
              }
            },
            { key: 'followup_date', label: 'Follow-up' },
            { key: 'fee_amount', label: 'Fee', render: (r) => `${formatCurrency(r.fee_amount)} ${r.billed ? '✓' : ''}` }
          ]}
        />
      </div>

      <Modal
        open={modalOpen}
        large
        title="OPD Consultation, Vitals & E-Prescription"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="opd-form" className="btn btn-primary">Complete Consultation & Bill</button>
          </>
        }
      >
        <form id="opd-form" onSubmit={handleSaveConsult}>
          <DynamicFormFields
            form={form}
            setForm={(fn) => {
              setForm((prev) => {
                const next = typeof fn === 'function' ? fn(prev) : fn;
                if (next.doctor_id !== prev.doctor_id) {
                  const doc = doctors.find((d) => String(d.id) === String(next.doctor_id));
                  if (doc) next.fee_amount = doc.opd_fee;
                }
                return next;
              });
            }}
            fields={[
              { name: 'appointment_id', label: 'Link Appointment (Optional)', type: 'select', options: appointments.map((a) => ({ value: a.id, label: `${a.token_number} — ${a.patient_name}` })) },
              { name: 'patient_id', label: 'Patient', type: 'select', required: true, options: patients.map((p) => ({ value: p.id, label: `${p.full_name} (${p.patient_uid})` })) },
              { name: 'doctor_id', label: 'Consulting Doctor', type: 'select', required: true, options: doctors.map((d) => ({ value: d.id, label: `${d.full_name} (${formatCurrency(d.opd_fee)})` })) },
              { name: 'visit_date', label: 'Visit Date', type: 'date', required: true },
              { name: 'bp', label: 'BP (mmHg)', placeholder: '120/80' },
              { name: 'heart_rate', label: 'Heart Rate', placeholder: '74 bpm' },
              { name: 'temperature', label: 'Temp', placeholder: '98.6 F' },
              { name: 'spo2', label: 'SpO2', placeholder: '99%' },
              { name: 'weight_kg', label: 'Weight (kg)', type: 'number' },
              { name: 'height_cm', label: 'Height (cm)', type: 'number' },
              { name: 'chief_complaint', label: 'Chief Complaint', full: true },
              { name: 'diagnosis', label: 'Clinical Diagnosis', required: true, full: true },
              { name: 'advice', label: 'Clinical Advice / Diet', full: true },
              { name: 'followup_date', label: 'Follow-up Date', type: 'date' },
              { name: 'fee_amount', label: 'Consultation Fee', type: 'number' },
              { name: 'generate_bill', label: 'Auto-Generate OPD Bill', type: 'select', options: [{ value: 'yes', label: 'Yes, Generate Invoice' }, { value: 'no', label: 'No' }] }
            ]}
          />

          <div style={{ marginTop: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong>Prescription (Rx)</strong>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRxRows((r) => [...r, { medicine: '', dosage: '1-0-1', days: 5 }])}>
                <Plus size={13} /> Add Medicine
              </button>
            </div>
            {rxRows.map((row, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 80px', gap: 8, marginBottom: 6 }}>
                <input className="input" placeholder="Medicine name & strength" value={row.medicine} onChange={(e) => setRxRows((prev) => prev.map((x, i) => (i === idx ? { ...x, medicine: e.target.value } : x)))} />
                <input className="input" placeholder="Dosage (1-0-1)" value={row.dosage} onChange={(e) => setRxRows((prev) => prev.map((x, i) => (i === idx ? { ...x, dosage: e.target.value } : x)))} />
                <input className="input" type="number" placeholder="Days" value={row.days} onChange={(e) => setRxRows((prev) => prev.map((x, i) => (i === idx ? { ...x, days: Number(e.target.value) } : x)))} />
              </div>
            ))}
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function IpdWorkspace({ onToast }) {
  const [tab, setTab] = useState('admissions');
  const [admissions, setAdmissions] = useState([]);
  const [beds, setBeds] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [admitModal, setAdmitModal] = useState(false);
  const [transferTarget, setTransferTarget] = useState(null);
  const [dischargeTarget, setDischargeTarget] = useState(null);
  const [form, setForm] = useState({ admission_date: new Date().toISOString().slice(0, 10) });
  const [transferBedId, setTransferBedId] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [dischargeForm, setDischargeForm] = useState({ discharge_summary: '', discharge_advice: '' });

  const loadAll = async () => {
    try {
      const [adm, b, p, d] = await Promise.all([
        api.list('ipd_admissions'),
        api.list('beds'),
        api.list('patients'),
        api.list('doctors')
      ]);
      setAdmissions(adm);
      setBeds(b);
      setPatients(p);
      setDoctors(d);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const availableBeds = beds.filter((b) => b.status === 'Available');

  const handleAdmit = async (e) => {
    e.preventDefault();
    try {
      const pat = patients.find((p) => String(p.id) === String(form.patient_id));
      const doc = doctors.find((d) => String(d.id) === String(form.doctor_id));
      await api.postWorkflow('/ipd/admit', {
        ...form,
        patient_id: pat?.id || null,
        patient_name: pat?.full_name || form.patient_name,
        doctor_id: doc?.id || null,
        doctor_name: doc?.full_name || form.doctor_name
      });
      onToast('Patient admitted & bed allocated');
      setAdmitModal(false);
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const handleTransfer = async () => {
    try {
      await api.postWorkflow('/ipd/transfer', {
        admission_id: transferTarget.id,
        to_bed_id: transferBedId,
        transfer_reason: transferReason
      });
      onToast('Patient transferred & housekeeping alerted for vacated bed');
      setTransferTarget(null);
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const handleDischarge = async () => {
    try {
      await api.postWorkflow('/ipd/discharge', {
        admission_id: dischargeTarget.id,
        ...dischargeForm
      });
      onToast('Patient discharged & bed queued for sanitization');
      setDischargeTarget(null);
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="F. IPD — Inpatient, Ward & Bed Management"
        subtitle="Admissions, real-time ward/room/bed map, daily patient monitoring, doctor rounds, transfers & discharge"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setAdmitModal(true)}>
            <Bed size={15} /> Admit Patient to Bed
          </button>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'admissions', label: 'Admissions & Transfers' },
          { id: 'bedmap', label: 'Live Bed Allocation Map' },
          { id: 'monitoring', label: 'Daily Monitoring' },
          { id: 'rounds', label: 'Doctor Rounds' },
          { id: 'wards', label: 'Wards & Rooms' }
        ]}
      />

      {tab === 'admissions' && (
        <div className="card">
          <DataTable
            rows={admissions}
            columns={[
              { key: 'admission_uid', label: 'IPD ID', render: (r) => <strong>{r.admission_uid}</strong> },
              { key: 'patient_name', label: 'Patient' },
              { key: 'doctor_name', label: 'Attending Doctor' },
              { key: 'ward_name', label: 'Ward' },
              { key: 'bed_label', label: 'Bed', render: (r) => <span className="badge badge-info">{r.bed_label}</span> },
              { key: 'admission_date', label: 'Admitted' },
              { key: 'diagnosis', label: 'Diagnosis' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
              {
                key: '__act',
                label: 'Actions',
                render: (r) => r.status === 'Admitted' ? (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setTransferTarget(r); setTransferBedId(''); }}>
                      <ArrowRightLeft size={13} /> Transfer
                    </button>
                    <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => { setDischargeTarget(r); setDischargeForm({ discharge_summary: '', discharge_advice: '' }); }}>
                      <LogOut size={13} /> Discharge
                    </button>
                  </div>
                ) : (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Discharged {r.discharge_date}</span>
                )
              }
            ]}
          />
        </div>
      )}

      {tab === 'bedmap' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Hospital Bed Board ({beds.filter((b) => b.status === 'Available').length} Available / {beds.length} Total)</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <span className="badge badge-success">Available</span>
              <span className="badge badge-danger">Occupied</span>
              <span className="badge badge-warning">Cleaning</span>
            </div>
          </div>
          <div className="bed-grid">
            {beds.map((b) => (
              <div key={b.id} className={`bed-tile ${String(b.status).toLowerCase()}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{b.bed_no}</strong>
                  <StatusBadge value={b.status} />
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{b.ward_name} • Room {b.room_no}</div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{b.current_patient_name || 'Vacant'}</div>
                {b.status === 'Cleaning' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={async () => {
                      await api.update('beds', b.id, { status: 'Available' });
                      onToast(`Bed ${b.bed_no} marked Available`);
                      loadAll();
                    }}
                  >
                    Mark Clean & Available
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'monitoring' && (
        <ResourceCrudPanel
          resource="ipd_daily_monitoring"
          title="IPD Daily Patient Monitoring"
          addLabel="Record Daily Vitals"
          onToast={onToast}
          columns={[
            { key: 'recorded_at', label: 'Timestamp' },
            { key: 'patient_name', label: 'Patient' },
            { key: 'bp', label: 'BP' },
            { key: 'pulse', label: 'Pulse' },
            { key: 'temp', label: 'Temp' },
            { key: 'spo2', label: 'SpO2' },
            { key: 'intake_ml', label: 'Intake/Output', render: (r) => `${r.intake_ml || 0} / ${r.output_ml || 0} ml` },
            { key: 'notes', label: 'Notes' }
          ]}
          fields={[
            { name: 'patient_name', label: 'Patient Name', type: 'select', required: true, options: admissions.filter((a) => a.status === 'Admitted').map((a) => a.patient_name) },
            { name: 'bp', label: 'BP', placeholder: '120/80' },
            { name: 'pulse', label: 'Pulse' },
            { name: 'temp', label: 'Temperature' },
            { name: 'spo2', label: 'SpO2' },
            { name: 'intake_ml', label: 'Fluid Intake (ml)', type: 'number' },
            { name: 'output_ml', label: 'Urine Output (ml)', type: 'number' },
            { name: 'recorded_by', label: 'Recorded By' },
            { name: 'notes', label: 'Observation Notes', type: 'textarea', full: true }
          ]}
        />
      )}

      {tab === 'rounds' && (
        <ResourceCrudPanel
          resource="doctor_rounds"
          title="Doctor Ward Rounds"
          addLabel="Add Round Note"
          onToast={onToast}
          columns={[
            { key: 'round_time', label: 'Round Time' },
            { key: 'patient_name', label: 'Patient' },
            { key: 'doctor_name', label: 'Doctor' },
            { key: 'clinical_findings', label: 'Findings' },
            { key: 'orders', label: 'Orders / Plan' }
          ]}
          fields={[
            { name: 'patient_name', label: 'Inpatient', type: 'select', required: true, options: admissions.map((a) => a.patient_name) },
            { name: 'doctor_name', label: 'Doctor', type: 'select', required: true, options: doctors.map((d) => d.full_name) },
            { name: 'clinical_findings', label: 'Clinical Findings', type: 'textarea', required: true, full: true },
            { name: 'orders', label: 'Treatment / Investigation Orders', type: 'textarea', full: true }
          ]}
        />
      )}

      {tab === 'wards' && (
        <div className="grid-2">
          <ResourceCrudPanel
            resource="wards"
            title="Ward Management"
            addLabel="Add Ward"
            onToast={onToast}
            defaults={{ branch_name: 'Main Campus', charge_per_day: 2500 }}
            columns={[
              { key: 'name', label: 'Ward Name' },
              { key: 'ward_type', label: 'Type' },
              { key: 'floor', label: 'Floor' },
              { key: 'charge_per_day', label: 'Daily Charge', render: (r) => formatCurrency(r.charge_per_day) }
            ]}
            fields={[
              { name: 'name', label: 'Ward Name', required: true },
              { name: 'ward_type', label: 'Ward Type', type: 'select', required: true, options: ['ICU', 'General', 'Private', 'NICU', 'Maternity'] },
              { name: 'floor', label: 'Floor' },
              { name: 'charge_per_day', label: 'Charge / Day', type: 'number' }
            ]}
          />
          <ResourceCrudPanel
            resource="beds"
            title="Bed Master"
            addLabel="Add Bed"
            onToast={onToast}
            onAfterChange={loadAll}
            defaults={{ status: 'Available' }}
            columns={[
              { key: 'bed_no', label: 'Bed No' },
              { key: 'room_no', label: 'Room' },
              { key: 'ward_name', label: 'Ward' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
            ]}
            fields={[
              { name: 'bed_no', label: 'Bed Number', required: true },
              { name: 'room_no', label: 'Room No', required: true },
              { name: 'ward_name', label: 'Ward Name', required: true },
              { name: 'status', label: 'Status', type: 'select', options: ['Available', 'Occupied', 'Cleaning', 'Maintenance'] }
            ]}
          />
        </div>
      )}

      <Modal
        open={admitModal}
        title="IPD Patient Admission & Bed Allocation"
        onClose={() => setAdmitModal(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setAdmitModal(false)}>Cancel</button>
            <button type="submit" form="admit-form" className="btn btn-primary">Confirm Admission</button>
          </>
        }
      >
        <form id="admit-form" onSubmit={handleAdmit}>
          <DynamicFormFields
            form={form}
            setForm={setForm}
            fields={[
              { name: 'patient_id', label: 'Patient', type: 'select', required: true, options: patients.map((p) => ({ value: p.id, label: `${p.full_name} (${p.patient_uid})` })) },
              { name: 'doctor_id', label: 'Admitting Doctor', type: 'select', required: true, options: doctors.map((d) => ({ value: d.id, label: d.full_name })) },
              { name: 'bed_id', label: 'Allocate Available Bed', type: 'select', required: true, options: availableBeds.map((b) => ({ value: b.id, label: `${b.bed_no} — ${b.ward_name}` })) },
              { name: 'admission_date', label: 'Admission Date', type: 'date', required: true },
              { name: 'admission_reason', label: 'Reason for Admission', full: true },
              { name: 'diagnosis', label: 'Provisional Diagnosis', full: true }
            ]}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(transferTarget)}
        title={`Transfer Patient: ${transferTarget?.patient_name || ''}`}
        onClose={() => setTransferTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setTransferTarget(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={handleTransfer}>Confirm Transfer</button>
          </>
        }
      >
        <div className="form-grid">
          <div className="form-field">
            <label>Current Bed</label>
            <input className="input" disabled value={transferTarget?.bed_label || ''} />
          </div>
          <div className="form-field">
            <label>Target Available Bed</label>
            <select className="select" value={transferBedId} onChange={(e) => setTransferBedId(e.target.value)}>
              <option value="">Select target bed...</option>
              {availableBeds.map((b) => <option key={b.id} value={b.id}>{b.bed_no} — {b.ward_name}</option>)}
            </select>
          </div>
          <div className="form-field" style={{ gridColumn: '1 / -1' }}>
            <label>Transfer Reason</label>
            <input className="input" value={transferReason} onChange={(e) => setTransferReason(e.target.value)} placeholder="Step down from ICU to Private suite..." />
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(dischargeTarget)}
        title={`Discharge Patient: ${dischargeTarget?.patient_name || ''}`}
        onClose={() => setDischargeTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setDischargeTarget(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={handleDischarge}>Finalize Discharge</button>
          </>
        }
      >
        <DynamicFormFields
          form={dischargeForm}
          setForm={setDischargeForm}
          fields={[
            { name: 'discharge_summary', label: 'Clinical Discharge Summary', type: 'textarea', full: true },
            { name: 'discharge_advice', label: 'Medications & Follow-up Advice', type: 'textarea', full: true }
          ]}
        />
      </Modal>
    </div>
  );
}

export function EmergencyWorkspace({ onToast }) {
  const [cases, setCases] = useState([]);
  const [beds, setBeds] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [ambulances, setAmbulances] = useState([]);
  const [erModal, setErModal] = useState(false);
  const [admitCase, setAdmitCase] = useState(null);
  const [targetBedId, setTargetBedId] = useState('');
  const [form, setForm] = useState({ triage_level: 'Red - Resuscitation', status: 'Active', outcome: 'Under Observation' });

  const loadAll = async () => {
    try {
      const [c, b, d, a] = await Promise.all([
        api.list('emergency_cases'),
        api.list('beds'),
        api.list('doctors'),
        api.list('ambulances')
      ]);
      setCases(c);
      setBeds(b.filter((x) => x.status === 'Available'));
      setDoctors(d);
      setAmbulances(a);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const createErCase = async (e) => {
    e.preventDefault();
    try {
      await api.create('emergency_cases', form);
      onToast('Emergency triage case registered');
      setErModal(false);
      setForm({ triage_level: 'Red - Resuscitation', status: 'Active', outcome: 'Under Observation' });
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const admitToIpd = async () => {
    try {
      await api.postWorkflow('/emergency/admit-to-ipd', {
        emergency_id: admitCase.id,
        bed_id: targetBedId
      });
      onToast(`Admitted ${admitCase.patient_name} from ER to IPD`);
      setAdmitCase(null);
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="G. Emergency & Trauma Department"
        subtitle="Rapid ER registration, color-coded triage, doctor assignment, treatment notes, IPD transfer & ambulance link"
        actions={
          <button type="button" className="btn btn-danger" onClick={() => setErModal(true)}>
            <Siren size={15} /> Register Emergency Arrival
          </button>
        }
      />

      <div className="grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Active ER Cases" value={cases.filter((c) => c.status === 'Active').length} icon={Siren} tone="danger" />
        <StatCard label="Red (Resuscitation)" value={cases.filter((c) => String(c.triage_level).startsWith('Red')).length} icon={ClipboardCheck} tone="danger" />
        <StatCard label="Orange (Emergent)" value={cases.filter((c) => String(c.triage_level).startsWith('Orange')).length} icon={ClipboardCheck} tone="warning" />
        <StatCard label="Available Ambulances" value={ambulances.filter((a) => a.status === 'Available').length} icon={Siren} tone="info" />
      </div>

      <div className="card">
        <DataTable
          rows={cases}
          columns={[
            { key: 'er_uid', label: 'ER Case', render: (r) => <strong>{r.er_uid}</strong> },
            { key: 'patient_name', label: 'Patient' },
            { key: 'triage_level', label: 'Triage Priority', render: (r) => <StatusBadge value={r.triage_level} /> },
            { key: 'chief_complaint', label: 'Chief Complaint' },
            { key: 'vitals_summary', label: 'ER Vitals' },
            { key: 'assigned_doctor_name', label: 'ER Physician' },
            { key: 'treatment_notes', label: 'Treatment Record' },
            { key: 'outcome', label: 'Outcome', render: (r) => <StatusBadge value={r.outcome} /> },
            {
              key: '__act',
              label: 'Actions',
              render: (r) => r.status === 'Active' && (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => { setAdmitCase(r); setTargetBedId(''); }}>
                  Admit to IPD
                </button>
              )
            }
          ]}
        />
      </div>

      <Modal
        open={erModal}
        title="Register Emergency & Triage Case"
        onClose={() => setErModal(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setErModal(false)}>Cancel</button>
            <button type="submit" form="er-case-form" className="btn btn-danger">Log ER Case</button>
          </>
        }
      >
        <form id="er-case-form" onSubmit={createErCase}>
          <DynamicFormFields
            form={form}
            setForm={setForm}
            fields={[
              { name: 'patient_name', label: 'Patient Name', required: true },
              { name: 'triage_level', label: 'Triage Level', type: 'select', required: true, options: ['Red - Resuscitation', 'Orange - Emergent', 'Yellow - Urgent', 'Green - Non-Urgent'] },
              { name: 'assigned_doctor_name', label: 'Assign ER Doctor', type: 'select', options: doctors.map((d) => d.full_name) },
              { name: 'ambulance_id', label: 'Linked Ambulance', type: 'select', options: ambulances.map((a) => ({ value: a.id, label: `${a.vehicle_no} (${a.driver_name})` })) },
              { name: 'chief_complaint', label: 'Presenting Trauma / Complaint', full: true },
              { name: 'vitals_summary', label: 'Initial Triage Vitals', full: true },
              { name: 'treatment_notes', label: 'Emergency Interventions', type: 'textarea', full: true }
            ]}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(admitCase)}
        title={`Convert ${admitCase?.er_uid || ''} to IPD Admission`}
        onClose={() => setAdmitCase(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setAdmitCase(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={admitToIpd} disabled={!targetBedId}>Admit Patient</button>
          </>
        }
      >
        <div className="form-field">
          <label>Select Available Inpatient Bed</label>
          <select className="select" value={targetBedId} onChange={(e) => setTargetBedId(e.target.value)}>
            <option value="">Choose bed...</option>
            {beds.map((b) => <option key={b.id} value={b.id}>{b.bed_no} — {b.ward_name}</option>)}
          </select>
        </div>
      </Modal>
    </div>
  );
}
