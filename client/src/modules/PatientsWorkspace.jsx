import React, { useEffect, useState } from 'react';
import { UserPlus, AlertCircle, FileText, HeartPulse, Printer, Eye } from 'lucide-react';
import { api, formatCurrency } from '../api';
import { PageHeader, DataTable, StatusBadge, Modal, Tabs, DynamicFormFields, PrintButton } from '../components/ui';

export function PatientsWorkspace({ onToast }) {
  const [patients, setPatients] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [profile360, setProfile360] = useState(null);
  const [profileTab, setProfileTab] = useState('overview');
  const [regModal, setRegModal] = useState(false);
  const [erModal, setErModal] = useState(false);
  const [form, setForm] = useState({ gender: 'Male', blood_group: 'O+', status: 'Active' });

  const [subForm, setSubForm] = useState({});

  const loadPatients = async () => {
    try {
      const data = await api.list('patients');
      setPatients(data);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const load360 = async (id) => {
    try {
      const data = await api.getWorkflow(`/patient-360/${id}`);
      setProfile360(data);
      setSelectedId(id);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadPatients();
  }, []);

  const registerPatient = async (e, isEmergency = false) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        is_emergency: isEmergency ? 1 : 0,
        status: isEmergency ? 'Emergency' : (form.status || 'Active')
      };
      const created = await api.create('patients', payload);
      onToast(`Registered ${created.full_name} (${created.patient_uid})`);
      setRegModal(false);
      setErModal(false);
      setForm({ gender: 'Male', blood_group: 'O+', status: 'Active' });
      await loadPatients();
      load360(created.id);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const addHistory = async (e) => {
    e.preventDefault();
    try {
      await api.create('patient_medical_history', {
        patient_id: profile360.patient.id,
        patient_name: profile360.patient.full_name,
        ...subForm
      });
      setSubForm({});
      onToast('Medical history recorded');
      load360(profile360.patient.id);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const addAllergy = async (e) => {
    e.preventDefault();
    try {
      await api.create('patient_allergies', {
        patient_id: profile360.patient.id,
        patient_name: profile360.patient.full_name,
        ...subForm
      });
      setSubForm({});
      onToast('Allergy alert added');
      load360(profile360.patient.id);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const addDocument = async (e) => {
    e.preventDefault();
    try {
      await api.create('patient_documents', {
        patient_id: profile360.patient.id,
        patient_name: profile360.patient.full_name,
        ...subForm
      });
      setSubForm({});
      onToast('Document indexed');
      load360(profile360.patient.id);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="B. Patient Management & Electronic Health Record"
        subtitle="Patient registration, auto UHID generation, medical history, allergies, documents & discharge summaries"
        actions={
          <>
            <button type="button" className="btn btn-danger" onClick={() => { setForm({ gender: 'Male', blood_group: 'Unknown', full_name: '' }); setErModal(true); }}>
              <AlertCircle size={15} /> Emergency Quick Registration
            </button>
            <button type="button" className="btn btn-primary" onClick={() => { setForm({ gender: 'Male', blood_group: 'O+', status: 'Active' }); setRegModal(true); }}>
              <UserPlus size={15} /> New Patient Registration
            </button>
          </>
        }
      />

      <div className="card" style={{ marginBottom: 16 }}>
        <DataTable
          rows={patients}
          searchPlaceholder="Search by Patient ID, Name, Phone, Blood Group..."
          columns={[
            { key: 'patient_uid', label: 'Patient ID', render: (r) => <strong>{r.patient_uid}</strong> },
            { key: 'full_name', label: 'Full Name' },
            { key: 'age', label: 'Age / Sex', render: (r) => `${r.age || '—'} / ${r.gender || '—'}` },
            { key: 'blood_group', label: 'Blood', render: (r) => <span className="badge badge-info">{r.blood_group || '—'}</span> },
            { key: 'phone', label: 'Phone' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
            {
              key: '__view',
              label: 'Profile 360',
              render: (r) => (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => load360(r.id)}>
                  <Eye size={13} /> Open EHR
                </button>
              )
            }
          ]}
        />
      </div>

      {profile360 && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 700 }}>{profile360.patient.patient_uid}</div>
              <h2 style={{ margin: '2px 0' }}>{profile360.patient.full_name}</h2>
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                {profile360.patient.age} yrs • {profile360.patient.gender} • Blood Group: <strong>{profile360.patient.blood_group}</strong> • Phone: {profile360.patient.phone}
              </div>
              {profile360.allergies.length > 0 && (
                <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {profile360.allergies.map((a) => (
                    <span key={a.id} className="badge badge-danger">Allergy: {a.allergen} ({a.severity})</span>
                  ))}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <StatusBadge value={profile360.patient.status} />
              <PrintButton label="Print Summary" />
            </div>
          </div>

          <Tabs
            active={profileTab}
            onChange={(t) => { setProfileTab(t); setSubForm({}); }}
            tabs={[
              { id: 'overview', label: 'Profile Overview' },
              { id: 'history', label: 'Medical History', count: profile360.history.length },
              { id: 'allergies', label: 'Allergies', count: profile360.allergies.length },
              { id: 'documents', label: 'Documents', count: profile360.documents.length },
              { id: 'discharge', label: 'Discharge Summary' }
            ]}
          />

          {profileTab === 'overview' && (
            <div className="grid-3">
              <div className="card" style={{ background: 'var(--surface-alt)' }}>
                <strong>Demographics & Contact</strong>
                <div style={{ marginTop: 8, fontSize: 13 }}>
                  <div>DOB: {profile360.patient.dob || '—'}</div>
                  <div>Email: {profile360.patient.email || '—'}</div>
                  <div>Address: {profile360.patient.address || '—'}</div>
                  <div>Emergency Contact: {profile360.patient.emergency_contact_name || '—'} ({profile360.patient.emergency_contact_phone || '—'})</div>
                </div>
              </div>
              <div className="card" style={{ background: 'var(--surface-alt)' }}>
                <strong>Clinical Encounters</strong>
                <div style={{ marginTop: 8, fontSize: 13 }}>
                  <div>Appointments: {profile360.appointments.length}</div>
                  <div>OPD Visits: {profile360.opdVisits.length}</div>
                  <div>IPD Admissions: {profile360.ipdAdmissions.length}</div>
                  <div>Lab Orders: {profile360.labOrders.length}</div>
                  <div>Radiology Studies: {profile360.radiologyOrders.length}</div>
                </div>
              </div>
              <div className="card" style={{ background: 'var(--surface-alt)' }}>
                <strong>Financial & Insurance</strong>
                <div style={{ marginTop: 8, fontSize: 13 }}>
                  <div>Invoices: {profile360.invoices.length}</div>
                  <div>Total Billed: {formatCurrency(profile360.invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0))}</div>
                  <div>Policies on File: {profile360.insurances.length}</div>
                </div>
              </div>
            </div>
          )}

          {profileTab === 'history' && (
            <div className="grid-2">
              <div>
                <DataTable
                  rows={profile360.history}
                  columns={[
                    { key: 'condition_name', label: 'Condition' },
                    { key: 'diagnosed_year', label: 'Year' },
                    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
                    { key: 'notes', label: 'Notes' }
                  ]}
                />
              </div>
              <form className="card" style={{ background: 'var(--surface-alt)' }} onSubmit={addHistory}>
                <h4 style={{ margin: '0 0 10px' }}><HeartPulse size={15} /> Add Medical History</h4>
                <DynamicFormFields
                  form={subForm}
                  setForm={setSubForm}
                  fields={[
                    { name: 'condition_name', label: 'Condition / Diagnosis', required: true },
                    { name: 'diagnosed_year', label: 'Diagnosed Year' },
                    { name: 'status', label: 'Status', type: 'select', options: ['Ongoing', 'Controlled', 'Resolved'] },
                    { name: 'recorded_by', label: 'Recorded By' },
                    { name: 'notes', label: 'Clinical Notes', type: 'textarea', full: true }
                  ]}
                />
                <button type="submit" className="btn btn-primary" style={{ marginTop: 10 }}>Save History</button>
              </form>
            </div>
          )}

          {profileTab === 'allergies' && (
            <div className="grid-2">
              <DataTable
                rows={profile360.allergies}
                columns={[
                  { key: 'allergen', label: 'Allergen' },
                  { key: 'reaction', label: 'Reaction' },
                  { key: 'severity', label: 'Severity', render: (r) => <StatusBadge value={r.severity} /> },
                  { key: 'notes', label: 'Notes' }
                ]}
              />
              <form className="card" style={{ background: 'var(--surface-alt)' }} onSubmit={addAllergy}>
                <h4 style={{ margin: '0 0 10px' }}>Record Allergy</h4>
                <DynamicFormFields
                  form={subForm}
                  setForm={setSubForm}
                  fields={[
                    { name: 'allergen', label: 'Allergen (Drug/Food/Env)', required: true },
                    { name: 'severity', label: 'Severity', type: 'select', options: ['Mild', 'Moderate', 'Severe'] },
                    { name: 'reaction', label: 'Observed Reaction', full: true },
                    { name: 'notes', label: 'Precautions', full: true }
                  ]}
                />
                <button type="submit" className="btn btn-danger" style={{ marginTop: 10 }}>Add Allergy Alert</button>
              </form>
            </div>
          )}

          {profileTab === 'documents' && (
            <div className="grid-2">
              <DataTable
                rows={profile360.documents}
                columns={[
                  { key: 'title', label: 'Document Title' },
                  { key: 'category', label: 'Category' },
                  { key: 'file_name', label: 'File' },
                  { key: 'uploaded_at', label: 'Uploaded' }
                ]}
              />
              <form className="card" style={{ background: 'var(--surface-alt)' }} onSubmit={addDocument}>
                <h4 style={{ margin: '0 0 10px' }}><FileText size={15} /> Attach Patient Document</h4>
                <DynamicFormFields
                  form={subForm}
                  setForm={setSubForm}
                  fields={[
                    { name: 'title', label: 'Document Title', required: true },
                    { name: 'category', label: 'Category', type: 'select', options: ['Clinical Report', 'Cardiac Report', 'Lab Scan', 'Consent Form', 'ID Proof'] },
                    { name: 'file_name', label: 'File Name / Reference', placeholder: 'e.g., report_scan.pdf' },
                    { name: 'notes', label: 'Summary Notes', type: 'textarea', full: true }
                  ]}
                />
                <button type="submit" className="btn btn-primary" style={{ marginTop: 10 }}>Upload Record</button>
              </form>
            </div>
          )}

          {profileTab === 'discharge' && (
            <div className="print-sheet">
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid var(--navy)', paddingBottom: 10, marginBottom: 14 }}>
                <div>
                  <h3 style={{ margin: 0 }}>PATIENT DISCHARGE & CLINICAL SUMMARY</h3>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Aurelia Apex Multi-Specialty Hospital</div>
                </div>
                <PrintButton label="Print Discharge Summary" />
              </div>
              <div className="grid-2" style={{ marginBottom: 14 }}>
                <div>
                  <strong>Patient:</strong> {profile360.patient.full_name} ({profile360.patient.patient_uid})<br />
                  <strong>Age/Gender:</strong> {profile360.patient.age} / {profile360.patient.gender}<br />
                  <strong>Blood Group:</strong> {profile360.patient.blood_group}
                </div>
                <div>
                  <strong>Known Allergies:</strong> {profile360.allergies.map((a) => a.allergen).join(', ') || 'None recorded'}<br />
                  <strong>Chronic Conditions:</strong> {profile360.history.map((h) => h.condition_name).join(', ') || 'None'}
                </div>
              </div>
              <h4>IPD Admissions & Discharge Notes</h4>
              {profile360.ipdAdmissions.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>No inpatient admissions recorded for this patient yet.</p>
              ) : (
                profile360.ipdAdmissions.map((adm) => (
                  <div key={adm.id} style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 6, marginBottom: 8 }}>
                    <strong>{adm.admission_uid}</strong> — {adm.ward_name} ({adm.bed_label}) • Admitted: {adm.admission_date} • Discharged: {adm.discharge_date || 'Currently Admitted'}<br />
                    <strong>Diagnosis:</strong> {adm.diagnosis || adm.admission_reason}<br />
                    <strong>Summary:</strong> {adm.discharge_summary || 'Pending discharge clearance'}<br />
                    <strong>Follow-up Advice:</strong> {adm.discharge_advice || '—'}
                  </div>
                ))
              )}
              <h4>Recent OPD Consultations</h4>
              {profile360.opdVisits.map((v) => (
                <div key={v.id} style={{ padding: 8, borderBottom: '1px solid var(--border)' }}>
                  <strong>{v.visit_uid}</strong> ({v.visit_date}) — {v.doctor_name} | Dx: {v.diagnosis} | Advice: {v.advice}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal
        open={regModal}
        title="New Patient Registration (Auto UHID)"
        onClose={() => setRegModal(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setRegModal(false)}>Cancel</button>
            <button type="submit" form="pat-reg-form" className="btn btn-primary">Register Patient</button>
          </>
        }
      >
        <form id="pat-reg-form" onSubmit={(e) => registerPatient(e, false)}>
          <DynamicFormFields
            form={form}
            setForm={setForm}
            fields={[
              { name: 'full_name', label: 'Full Name', required: true },
              { name: 'dob', label: 'Date of Birth', type: 'date' },
              { name: 'age', label: 'Age', type: 'number' },
              { name: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other'] },
              { name: 'blood_group', label: 'Blood Group', type: 'select', options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
              { name: 'phone', label: 'Mobile Number' },
              { name: 'email', label: 'Email' },
              { name: 'emergency_contact_name', label: 'Emergency Contact Name' },
              { name: 'emergency_contact_phone', label: 'Emergency Contact Phone' },
              { name: 'address', label: 'Residential Address', full: true }
            ]}
          />
        </form>
      </Modal>

      <Modal
        open={erModal}
        title="Emergency Fast-Track Patient Registration"
        onClose={() => setErModal(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setErModal(false)}>Cancel</button>
            <button type="submit" form="er-reg-form" className="btn btn-danger">Register Emergency Patient</button>
          </>
        }
      >
        <form id="er-reg-form" onSubmit={(e) => registerPatient(e, true)}>
          <DynamicFormFields
            form={form}
            setForm={setForm}
            fields={[
              { name: 'full_name', label: 'Patient Name (or Unknown / John Doe)', required: true },
              { name: 'age', label: 'Approx. Age', type: 'number' },
              { name: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other'] },
              { name: 'blood_group', label: 'Blood Group', type: 'select', options: ['Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
              { name: 'phone', label: 'Attendant Phone' },
              { name: 'emergency_contact_name', label: 'Brought By / Police / Ambulance' }
            ]}
          />
        </form>
      </Modal>
    </div>
  );
}
