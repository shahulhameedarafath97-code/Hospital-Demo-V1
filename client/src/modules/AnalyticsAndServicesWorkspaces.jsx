import React, { useEffect, useState } from 'react';
import { BarChart3, Download, Truck, Droplet, Utensils, Sparkles, Wrench, Archive, UserCheck, Video, Send, Mic, MicOff, VideoOff, PhoneOff } from 'lucide-react';
import { api, formatCurrency } from '../api';
import { PageHeader, Tabs, DataTable, StatusBadge, Modal, DynamicFormFields, ResourceCrudPanel, PrintButton } from '../components/ui';

export function ReportsWorkspace({ onToast }) {
  const REPORT_TYPES = [
    { id: 'patients', label: '1. Patient Reports' },
    { id: 'doctors', label: '2. Doctor Reports' },
    { id: 'appointments', label: '3. Appointment Reports' },
    { id: 'revenue', label: '4. Revenue Reports' },
    { id: 'pharmacy', label: '5. Pharmacy Reports' },
    { id: 'lab', label: '6. Lab Reports' },
    { id: 'occupancy', label: '7. Bed Occupancy Reports' },
    { id: 'insurance', label: '8. Insurance Reports' },
    { id: 'staff', label: '9. Staff Reports' },
    { id: 'management', label: '10. Management Analytics' }
  ];

  const [type, setType] = useState('revenue');
  const [report, setReport] = useState(null);

  const loadReport = async (t) => {
    try {
      setReport(await api.getWorkflow(`/reports/${t}`));
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => { loadReport(type); }, [type]);

  const exportCsv = () => {
    if (!report?.rows?.length) return;
    const keys = Object.keys(report.rows[0]);
    const lines = [
      keys.join(','),
      ...report.rows.map((r) => keys.map((k) => `"${String(r[k] ?? '').replace(/"/g, '""')}"`).join(','))
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hms_${type}_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Exported ${type} report CSV`);
  };

  const cols = report?.rows?.length
    ? Object.keys(report.rows[0]).map((k) => ({ key: k, label: k.replace(/_/g, ' ').toUpperCase() }))
    : [{ key: 'empty', label: 'Info' }];

  return (
    <div>
      <PageHeader
        title="Q. Reports & Management Analytics"
        subtitle="All 10 hospital operational, clinical, financial & occupancy reports with CSV export and print"
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportCsv}>
              <Download size={15} /> Export CSV
            </button>
            <PrintButton label="Print Report" />
          </>
        }
      />

      <Tabs active={type} onChange={setType} tabs={REPORT_TYPES} />

      {report?.summary && report.summary.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
            <BarChart3 size={16} /> Visual Summary — {report.title}
          </h3>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            {report.summary.map((s, idx) => {
              const label = s.status || s.department_type || s.ward_name || `Group ${idx + 1}`;
              const val = s.collected ?? s.count ?? s.occupied_beds ?? 0;
              return (
                <div key={label} style={{ minWidth: 160, padding: '10px 14px', borderRadius: 8, background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</div>
                  <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>
                    {s.collected !== undefined ? formatCurrency(val) : val}
                    {s.total_beds !== undefined ? ` / ${s.total_beds} beds` : ''}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="card">
        <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>{report?.title || 'Loading Report...'}</h3>
        <DataTable rows={report?.rows || []} columns={cols} />
      </div>
    </div>
  );
}

export function ServicesWorkspace({ onToast, initialTab = 'ambulance' }) {
  const [tab, setTab] = useState(initialTab);
  const [ambulances, setAmbulances] = useState([]);
  const [dispatchModal, setDispatchModal] = useState(false);
  const [dispatchForm, setDispatchForm] = useState({ emergency_level: 'Critical', destination: 'Aurelia Hospital ER' });
  const [issueBag, setIssueBag] = useState(null);
  const [issuePatient, setIssuePatient] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadAmbulances = async () => {
    try { setAmbulances(await api.list('ambulances')); } catch (err) { onToast(err.message, 'error'); }
  };

  useEffect(() => { loadAmbulances(); }, []);

  const handleDispatch = async (e) => {
    e.preventDefault();
    try {
      await api.postWorkflow('/ambulance/dispatch', dispatchForm);
      onToast('Ambulance dispatched!');
      setDispatchModal(false);
      loadAmbulances();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="R–W. Hospital Support Services"
        subtitle="Ambulance dispatch, Blood Bank, Dietary & Kitchen, Housekeeping, Equipment Maintenance & Mortuary"
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'ambulance', label: 'R. Ambulance' },
          { id: 'blood', label: 'S. Blood Bank' },
          { id: 'dietary', label: 'T. Dietary & Kitchen' },
          { id: 'housekeeping', label: 'U. Housekeeping' },
          { id: 'maintenance', label: 'V. Maintenance' },
          { id: 'mortuary', label: 'W. Mortuary' }
        ]}
      />

      {tab === 'ambulance' && (
        <div className="grid-2">
          <ResourceCrudPanel
            resource="ambulances"
            title="Ambulance Fleet & Drivers"
            addLabel="Add Ambulance"
            onToast={onToast}
            onAfterChange={loadAmbulances}
            defaults={{ status: 'Available' }}
            extraToolbar={
              <button type="button" className="btn btn-danger" onClick={() => setDispatchModal(true)}>
                <Truck size={15} /> Emergency Dispatch
              </button>
            }
            columns={[
              { key: 'vehicle_no', label: 'Vehicle #' },
              { key: 'model', label: 'Type / Model' },
              { key: 'driver_name', label: 'Driver' },
              { key: 'driver_phone', label: 'Phone' },
              { key: 'current_location', label: 'Location' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
            ]}
            fields={[
              { name: 'vehicle_no', label: 'Vehicle Number', required: true },
              { name: 'model', label: 'Model (ALS/BLS)' },
              { name: 'driver_name', label: 'Driver Name', required: true },
              { name: 'driver_phone', label: 'Driver Phone' },
              { name: 'current_location', label: 'Current Location' },
              { name: 'status', label: 'Status', type: 'select', options: ['Available', 'Dispatched', 'Maintenance'] }
            ]}
          />
          <ResourceCrudPanel
            resource="ambulance_dispatches"
            title="Dispatch Log"
            allowCreate={false}
            onToast={onToast}
            columns={[
              { key: 'dispatch_uid', label: 'Dispatch #' },
              { key: 'vehicle_no', label: 'Vehicle' },
              { key: 'patient_name', label: 'Caller / Patient' },
              { key: 'pickup_location', label: 'Pickup' },
              { key: 'emergency_level', label: 'Priority', render: (r) => <StatusBadge value={r.emergency_level} /> },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
            ]}
            fields={[
              { name: 'status', label: 'Status', type: 'select', options: ['En Route', 'Picked Up', 'Arrived at ER', 'Completed'] }
            ]}
          />
        </div>
      )}

      {tab === 'blood' && (
        <div className="grid-2">
          <ResourceCrudPanel
            resource="blood_stock"
            title="Blood Bank Inventory & Issue"
            addLabel="Add Blood Bag"
            onToast={onToast}
            defaults={{ component: 'Packed RBC', units_ml: 350, status: 'Available' }}
            columns={[
              { key: 'bag_uid', label: 'Bag ID' },
              { key: 'blood_group', label: 'Group', render: (r) => <span className="badge badge-danger">{r.blood_group}</span> },
              { key: 'component', label: 'Component' },
              { key: 'units_ml', label: 'Volume (ml)' },
              { key: 'expiry_date', label: 'Expiry' },
              { key: 'issued_to_patient', label: 'Issued To' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
            ]}
            extraRowActions={(r, reload) => r.status === 'Available' && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => { setIssueBag({ bag: r, reload }); setIssuePatient(''); }}>
                <Droplet size={13} /> Issue
              </button>
            )}
            fields={[
              { name: 'blood_group', label: 'Blood Group', type: 'select', required: true, options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
              { name: 'donor_name', label: 'Donor Name' },
              { name: 'component', label: 'Component', type: 'select', options: ['Whole Blood', 'Packed RBC', 'Fresh Frozen Plasma', 'Platelets'] },
              { name: 'units_ml', label: 'Volume (ml)', type: 'number' },
              { name: 'collected_date', label: 'Collected Date', type: 'date' },
              { name: 'expiry_date', label: 'Expiry Date', type: 'date' }
            ]}
          />
          <ResourceCrudPanel
            resource="blood_donors"
            title="Registered Blood Donors"
            addLabel="Register Donor"
            onToast={onToast}
            defaults={{ status: 'Eligible' }}
            columns={[
              { key: 'donor_uid', label: 'Donor ID' },
              { key: 'full_name', label: 'Name' },
              { key: 'blood_group', label: 'Group', render: (r) => <span className="badge badge-danger">{r.blood_group}</span> },
              { key: 'phone', label: 'Phone' },
              { key: 'last_donation_date', label: 'Last Donated' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
            ]}
            fields={[
              { name: 'full_name', label: 'Donor Name', required: true },
              { name: 'blood_group', label: 'Blood Group', type: 'select', required: true, options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
              { name: 'phone', label: 'Phone' },
              { name: 'age', label: 'Age', type: 'number' },
              { name: 'last_donation_date', label: 'Last Donation Date', type: 'date' },
              { name: 'status', label: 'Status', type: 'select', options: ['Eligible', 'Deferred'] }
            ]}
          />
        </div>
      )}

      {tab === 'dietary' && (
        <ResourceCrudPanel
          resource="dietary_plans"
          title="Patient Diet Plans & Kitchen Orders"
          addLabel="Add Diet Plan"
          onToast={onToast}
          defaults={{ meal_slot: 'Lunch', kitchen_status: 'Preparing', calories_kcal: 1800 }}
          columns={[
            { key: 'patient_name', label: 'Patient' },
            { key: 'ward_bed', label: 'Ward / Bed' },
            { key: 'diet_type', label: 'Therapeutic Diet' },
            { key: 'calories_kcal', label: 'Calories' },
            { key: 'allergies_note', label: 'Restrictions / Allergies' },
            { key: 'meal_slot', label: 'Meal' },
            { key: 'kitchen_status', label: 'Kitchen Status', render: (r) => <StatusBadge value={r.kitchen_status} /> }
          ]}
          fields={[
            { name: 'patient_name', label: 'Patient Name', required: true },
            { name: 'ward_bed', label: 'Ward / Bed' },
            { name: 'diet_type', label: 'Diet Type', type: 'select', required: true, options: ['Regular Balanced', 'Diabetic Low-Sugar', 'Cardiac Low-Sodium', 'Diabetic Cardiac Low-Sodium', 'Soft / Liquid', 'Renal', 'NPO (Nil By Mouth)'] },
            { name: 'calories_kcal', label: 'Target Kcal', type: 'number' },
            { name: 'meal_slot', label: 'Meal Slot', type: 'select', options: ['Breakfast', 'Lunch', 'Evening Snack', 'Dinner'] },
            { name: 'kitchen_status', label: 'Kitchen Status', type: 'select', options: ['Preparing', 'Prepared', 'Delivered'] },
            { name: 'allergies_note', label: 'Allergies / Special Instructions', full: true }
          ]}
        />
      )}

      {tab === 'housekeeping' && (
        <ResourceCrudPanel
          resource="housekeeping_tasks"
          title="Housekeeping Schedules & Room Sanitization Status"
          addLabel="Schedule Cleaning"
          onToast={onToast}
          defaults={{ task_type: 'Sanitization', priority: 'Normal', status: 'Dirty' }}
          columns={[
            { key: 'room_label', label: 'Room / Bed' },
            { key: 'ward_name', label: 'Ward' },
            { key: 'task_type', label: 'Task' },
            { key: 'assigned_to', label: 'Staff' },
            { key: 'priority', label: 'Priority', render: (r) => <StatusBadge value={r.priority} /> },
            { key: 'status', label: 'Room Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'room_label', label: 'Room / Bed Label', required: true },
            { name: 'ward_name', label: 'Ward' },
            { name: 'task_type', label: 'Task Type', type: 'select', options: ['Sanitization', 'Deep Sanitization', 'Daily Linen & Mop', 'Bio-Waste Clearance'] },
            { name: 'assigned_to', label: 'Assigned Staff' },
            { name: 'priority', label: 'Priority', type: 'select', options: ['Normal', 'High', 'Urgent'] },
            { name: 'status', label: 'Room Status', type: 'select', options: ['Dirty', 'In Progress', 'Clean'] }
          ]}
        />
      )}

      {tab === 'maintenance' && (
        <ResourceCrudPanel
          resource="maintenance_tickets"
          title="Biomedical Equipment & Facility Maintenance"
          addLabel="Log Maintenance Ticket"
          onToast={onToast}
          defaults={{ issue_type: 'Preventive', priority: 'Medium', status: 'Open' }}
          columns={[
            { key: 'asset_code', label: 'Asset Code' },
            { key: 'equipment_name', label: 'Equipment' },
            { key: 'department_name', label: 'Department' },
            { key: 'issue_type', label: 'Type' },
            { key: 'technician_name', label: 'Technician' },
            { key: 'scheduled_date', label: 'Scheduled' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'asset_code', label: 'Asset Code', required: true },
            { name: 'equipment_name', label: 'Equipment Name', required: true },
            { name: 'department_name', label: 'Department' },
            { name: 'issue_type', label: 'Maintenance Type', type: 'select', options: ['Preventive', 'Breakdown Repair', 'Calibration'] },
            { name: 'technician_name', label: 'Biomed Technician' },
            { name: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High', 'Critical'] },
            { name: 'status', label: 'Status', type: 'select', options: ['Open', 'Scheduled', 'In Progress', 'Resolved'] },
            { name: 'scheduled_date', label: 'Target Date', type: 'date' },
            { name: 'description', label: 'Issue / Service Details', type: 'textarea', full: true }
          ]}
        />
      )}

      {tab === 'mortuary' && (
        <ResourceCrudPanel
          resource="mortuary_records"
          title="Mortuary Registration & Chamber Records"
          addLabel="Register Record"
          onToast={onToast}
          defaults={{ gender: 'Male', status: 'In Chamber', date_of_death: new Date().toISOString().slice(0, 10) }}
          columns={[
            { key: 'record_uid', label: 'Record #' },
            { key: 'deceased_name', label: 'Name' },
            { key: 'age', label: 'Age / Sex', render: (r) => `${r.age || '—'} / ${r.gender || '—'}` },
            { key: 'date_of_death', label: 'Date of Death' },
            { key: 'chamber_no', label: 'Chamber' },
            { key: 'relative_name', label: 'Next of Kin' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'deceased_name', label: 'Deceased Name', required: true },
            { name: 'age', label: 'Age', type: 'number' },
            { name: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other'] },
            { name: 'date_of_death', label: 'Date of Death', type: 'date', required: true },
            { name: 'cause_of_death', label: 'Certified Cause' },
            { name: 'chamber_no', label: 'Chamber #' },
            { name: 'relative_name', label: 'Relative / Claimant Name' },
            { name: 'relative_phone', label: 'Relative Phone' },
            { name: 'status', label: 'Status', type: 'select', options: ['In Chamber', 'Released'] }
          ]}
        />
      )}

      <Modal open={dispatchModal} title="Emergency Ambulance Dispatch" onClose={() => setDispatchModal(false)} footer={<><button type="button" className="btn btn-secondary" onClick={() => setDispatchModal(false)}>Cancel</button><button type="submit" form="amb-disp-form" className="btn btn-danger">Dispatch Now</button></>}>
        <form id="amb-disp-form" onSubmit={handleDispatch}>
          <DynamicFormFields
            form={dispatchForm}
            setForm={setDispatchForm}
            fields={[
              { name: 'ambulance_id', label: 'Select Ambulance', type: 'select', required: true, options: ambulances.map((a) => ({ value: a.id, label: `${a.vehicle_no} (${a.status} — ${a.driver_name})` })) },
              { name: 'patient_name', label: 'Patient / Caller Name', required: true },
              { name: 'pickup_location', label: 'Pickup Address / Landmark', required: true, full: true },
              { name: 'destination', label: 'Destination' },
              { name: 'emergency_level', label: 'Priority', type: 'select', options: ['Critical', 'High', 'Standard'] }
            ]}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(issueBag)}
        title={`Issue Blood Bag ${issueBag?.bag?.bag_uid || ''} (${issueBag?.bag?.blood_group || ''})`}
        onClose={() => setIssueBag(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setIssueBag(null)}>Cancel</button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                await api.postWorkflow('/blood/issue', { bag_id: issueBag.bag.id, patient_name: issuePatient });
                onToast('Blood bag issued');
                issueBag.reload?.();
                setIssueBag(null);
              }}
            >
              Confirm Issue
            </button>
          </>
        }
      >
        <div className="form-field">
          <label>Recipient Patient Name</label>
          <input className="input" value={issuePatient} onChange={(e) => setIssuePatient(e.target.value)} placeholder="Patient name & Ward..." />
        </div>
      </Modal>
    </div>
  );
}

export function PatientPortalWorkspace({ onToast }) {
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [activePatientId, setActivePatientId] = useState('');
  const [portalData, setPortalData] = useState(null);
  const [bookModal, setBookModal] = useState(false);
  const [bookForm, setBookForm] = useState({ appointment_date: new Date().toISOString().slice(0, 10), time_slot: '11:00 AM', reason: '' });

  useEffect(() => {
    Promise.all([api.list('patients'), api.list('doctors')]).then(([p, d]) => {
      setPatients(p);
      setDoctors(d);
      if (p[0]) setActivePatientId(String(p[0].id));
    }).catch((err) => onToast(err.message, 'error'));
  }, []);

  useEffect(() => {
    if (!activePatientId) return;
    api.getWorkflow(`/patient-360/${activePatientId}`).then(setPortalData).catch((err) => onToast(err.message, 'error'));
  }, [activePatientId]);

  const bookOnline = async (e) => {
    e.preventDefault();
    try {
      const doc = doctors.find((d) => String(d.id) === String(bookForm.doctor_id));
      const pat = portalData.patient;
      const created = await api.postWorkflow('/appointments/book', {
        patient_id: pat.id,
        patient_name: pat.full_name,
        doctor_id: doc?.id || null,
        doctor_name: doc?.full_name || 'Dr. Vikram Sethi',
        department_name: doc?.department_name || 'Cardiology',
        appointment_date: bookForm.appointment_date,
        time_slot: bookForm.time_slot,
        booking_type: 'Online',
        reason: bookForm.reason,
        send_channel: 'WhatsApp'
      });
      onToast(`Online Appointment Booked! Token: ${created.token_number}`);
      setBookModal(false);
      setPortalData(await api.getWorkflow(`/patient-360/${activePatientId}`));
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="X. Patient Self-Service Portal"
        subtitle="Patient view for online appointments, diagnostic lab/radiology reports & billing statements"
        actions={
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <select className="select" style={{ width: 240 }} value={activePatientId} onChange={(e) => setActivePatientId(e.target.value)}>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.patient_uid})</option>)}
            </select>
            <button type="button" className="btn btn-primary" onClick={() => setBookModal(true)}>Book Online Appointment</button>
          </div>
        }
      />

      {portalData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ background: 'linear-gradient(135deg, #0f766e, #0f172a)', color: '#fff' }}>
            <div style={{ fontSize: 12, opacity: 0.85 }}>PATIENT PORTAL • {portalData.patient.patient_uid}</div>
            <h2 style={{ margin: '4px 0' }}>Welcome, {portalData.patient.full_name}</h2>
            <div style={{ fontSize: 13, opacity: 0.9 }}>
              Blood Group: {portalData.patient.blood_group} • Allergies: {portalData.allergies.map((a) => a.allergen).join(', ') || 'None'}
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>My Appointments</h3>
              <DataTable
                rows={portalData.appointments}
                columns={[
                  { key: 'token_number', label: 'Token' },
                  { key: 'doctor_name', label: 'Doctor' },
                  { key: 'appointment_date', label: 'Date' },
                  { key: 'time_slot', label: 'Slot' },
                  { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
                ]}
              />
            </div>

            <div className="card">
              <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>My Bills & Invoices</h3>
              <DataTable
                rows={portalData.invoices}
                columns={[
                  { key: 'invoice_uid', label: 'Invoice #' },
                  { key: 'department_type', label: 'Dept' },
                  { key: 'total_amount', label: 'Total', render: (r) => formatCurrency(r.total_amount) },
                  { key: 'paid_amount', label: 'Paid', render: (r) => formatCurrency(r.paid_amount) },
                  { key: 'payment_status', label: 'Status', render: (r) => <StatusBadge value={r.payment_status} /> }
                ]}
              />
            </div>
          </div>

          <div className="card">
            <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>My Lab & Radiology Reports</h3>
            <DataTable
              rows={[
                ...portalData.labOrders.map((l) => ({ id: `L-${l.id}`, type: 'Lab', name: l.test_name, result: l.result_value || 'Pending', status: l.status })),
                ...portalData.radiologyOrders.map((r) => ({ id: `R-${r.id}`, type: r.modality, name: r.study_name, result: r.impression || 'Pending', status: r.status }))
              ]}
              columns={[
                { key: 'type', label: 'Type' },
                { key: 'name', label: 'Test / Study' },
                { key: 'result', label: 'Result / Impression' },
                { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
              ]}
            />
          </div>
        </div>
      )}

      <Modal open={bookModal} title="Book Online Appointment" onClose={() => setBookModal(false)} footer={<><button type="button" className="btn btn-secondary" onClick={() => setBookModal(false)}>Cancel</button><button type="submit" form="portal-book-form" className="btn btn-primary">Confirm Booking</button></>}>
        <form id="portal-book-form" onSubmit={bookOnline}>
          <DynamicFormFields
            form={bookForm}
            setForm={setBookForm}
            fields={[
              { name: 'doctor_id', label: 'Choose Doctor', type: 'select', required: true, options: doctors.map((d) => ({ value: d.id, label: `${d.full_name} — ${d.specialization} (${formatCurrency(d.opd_fee)})` })) },
              { name: 'appointment_date', label: 'Date', type: 'date', required: true },
              { name: 'time_slot', label: 'Time Slot', type: 'select', options: ['09:30 AM', '11:00 AM', '03:00 PM', '05:00 PM'] },
              { name: 'reason', label: 'Reason for Visit', full: true }
            ]}
          />
        </form>
      </Modal>
    </div>
  );
}

export function TelemedicineWorkspace({ onToast }) {
  const [sessions, setSessions] = useState([]);
  const [activeCall, setActiveCall] = useState(null);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [rxNote, setRxNote] = useState('');

  const load = async () => {
    try {
      const data = await api.list('telemedicine_sessions');
      setSessions(data);
      if (activeCall) {
        const updated = data.find((x) => x.id === activeCall.id);
        if (updated) setActiveCall(updated);
      }
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => { load(); }, []);

  const sendChat = async () => {
    if (!chatInput.trim() || !activeCall) return;
    let logs = [];
    try { logs = JSON.parse(activeCall.chat_log_json || '[]'); } catch { logs = []; }
    logs.push({ sender: 'Doctor', text: chatInput.trim() });
    await api.update('telemedicine_sessions', activeCall.id, { chat_log_json: JSON.stringify(logs), status: 'In Progress' });
    setChatInput('');
    load();
  };

  const saveRx = async () => {
    await api.update('telemedicine_sessions', activeCall.id, { prescription_notes: rxNote, status: 'Completed' });
    onToast('Telemedicine consultation completed & e-Rx saved');
    load();
  };

  return (
    <div>
      <PageHeader
        title="Y. Telemedicine & Video Consultations"
        subtitle="Virtual consultation queue, live video call room, patient chat & online follow-up e-prescription"
      />

      <div className="grid-2">
        <ResourceCrudPanel
          resource="telemedicine_sessions"
          title="Telemedicine Sessions"
          addLabel="Schedule Video Consult"
          onToast={onToast}
          onAfterChange={load}
          defaults={{ status: 'Scheduled', scheduled_at: `${new Date().toISOString().slice(0, 10)} 17:00`, meeting_link: 'https://meet.aureliahospital.org/room/live' }}
          columns={[
            { key: 'session_uid', label: 'Session #' },
            { key: 'patient_name', label: 'Patient' },
            { key: 'doctor_name', label: 'Doctor' },
            { key: 'scheduled_at', label: 'Scheduled' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          extraRowActions={(r) => (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => { setActiveCall(r); setRxNote(r.prescription_notes || ''); }}>
              <Video size={13} /> Join Room
            </button>
          )}
          fields={[
            { name: 'patient_name', label: 'Patient Name', required: true },
            { name: 'doctor_name', label: 'Doctor Name', required: true },
            { name: 'scheduled_at', label: 'Date & Time', required: true },
            { name: 'status', label: 'Status', type: 'select', options: ['Scheduled', 'In Progress', 'Completed'] },
            { name: 'prescription_notes', label: 'Follow-up / Rx Notes', full: true }
          ]}
        />

        <div className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Live Video Consultation Room</h3>
          {!activeCall ? (
            <p style={{ color: 'var(--text-muted)' }}>Select "Join Room" on any telemedicine session to launch the video consultation workspace.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ background: '#0f172a', color: '#fff', borderRadius: 10, padding: 20, textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>{activeCall.session_uid} • {activeCall.doctor_name} ↔ {activeCall.patient_name}</div>
                <div style={{ padding: '28px 0', fontSize: 16, fontWeight: 600 }}>
                  {camOff ? 'Camera Paused' : `Connected HD Video Feed — ${activeCall.patient_name}`}
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMuted((m) => !m)}>
                    {muted ? <MicOff size={14} /> : <Mic size={14} />} {muted ? 'Unmute' : 'Mute'}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCamOff((c) => !c)}>
                    {camOff ? <VideoOff size={14} /> : <Video size={14} />} {camOff ? 'Start Cam' : 'Stop Cam'}
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => setActiveCall(null)}>
                    <PhoneOff size={14} /> Leave
                  </button>
                </div>
              </div>

              <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10, maxHeight: 150, overflowY: 'auto', background: 'var(--surface-alt)' }}>
                {(() => {
                  try {
                    const logs = JSON.parse(activeCall.chat_log_json || '[]');
                    return logs.map((m, i) => <div key={i} style={{ marginBottom: 6 }}><strong>{m.sender}:</strong> {m.text}</div>);
                  } catch { return null; }
                })()}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <input className="input" value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Type message to patient..." />
                <button type="button" className="btn btn-secondary" onClick={sendChat}><Send size={14} /></button>
              </div>

              <div className="form-field">
                <label>Online E-Prescription & Follow-up Advice</label>
                <textarea className="textarea" rows={2} value={rxNote} onChange={(e) => setRxNote(e.target.value)} />
                <button type="button" className="btn btn-primary" style={{ marginTop: 8 }} onClick={saveRx}>Save E-Rx & End Consult</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CommunicationWorkspace({ onToast }) {
  const [form, setForm] = useState({ channel: 'WhatsApp', template_name: 'APT_REMINDER', subject: 'Hospital Notification', message_body: '' });
  const [refreshKey, setRefreshKey] = useState(0);

  const TEMPLATES = {
    APT_CONFIRM: 'Dear Patient, your appointment at Aurelia Hospital is confirmed. Please arrive 15 minutes prior.',
    APT_REMINDER: 'Reminder: Your follow-up consultation is scheduled today. Reply YES to confirm.',
    LAB_READY: 'Your laboratory diagnostic report is verified and available on the Aurelia Patient Portal.',
    BILL_RECEIPT: 'Thank you for your payment at Aurelia Hospital. Your digital receipt has been generated.'
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    try {
      await api.create('communications', { ...form, status: 'Delivered' });
      onToast(`${form.channel} notification delivered to ${form.recipient_name}`);
      setForm({ channel: 'WhatsApp', template_name: 'APT_REMINDER', subject: 'Hospital Notification', message_body: '' });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Z. Communication Center (SMS, WhatsApp & Email)"
        subtitle="Multi-channel patient & staff notifications, reusable message templates & delivery audit logs"
      />

      <div className="grid-2">
        <div className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Send Notification</h3>
          <form onSubmit={sendMessage}>
            <DynamicFormFields
              form={form}
              setForm={(fn) => {
                setForm((prev) => {
                  const next = typeof fn === 'function' ? fn(prev) : fn;
                  if (next.template_name !== prev.template_name && TEMPLATES[next.template_name]) {
                    next.message_body = TEMPLATES[next.template_name];
                  }
                  return next;
                });
              }}
              fields={[
                { name: 'channel', label: 'Channel', type: 'select', required: true, options: ['WhatsApp', 'SMS', 'Email', 'Push Notification'] },
                { name: 'template_name', label: 'Quick Template', type: 'select', options: Object.keys(TEMPLATES) },
                { name: 'recipient_name', label: 'Recipient Name', required: true },
                { name: 'recipient_contact', label: 'Phone / Email', required: true },
                { name: 'subject', label: 'Subject', full: true },
                { name: 'message_body', label: 'Message Body', type: 'textarea', required: true, full: true }
              ]}
            />
            <button type="submit" className="btn btn-primary" style={{ marginTop: 12 }}>
              <Send size={14} /> Send Notification
            </button>
          </form>
        </div>

        <ResourceCrudPanel
          key={refreshKey}
          resource="communications"
          title="Notification Delivery Logs"
          allowCreate={false}
          allowEdit={false}
          onToast={onToast}
          columns={[
            { key: 'sent_at', label: 'Sent At' },
            { key: 'channel', label: 'Channel', render: (r) => <span className="badge badge-info">{r.channel}</span> },
            { key: 'recipient_name', label: 'Recipient' },
            { key: 'subject', label: 'Subject' },
            { key: 'message_body', label: 'Message' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
        />
      </div>
    </div>
  );
}
