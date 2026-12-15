import React, { useEffect, useState } from 'react';
import { Calendar, Plus, MessageSquare, XCircle, Stethoscope, Clock } from 'lucide-react';
import { api, formatCurrency } from '../api';
import { PageHeader, Tabs, DataTable, StatusBadge, Modal, DynamicFormFields, ResourceCrudPanel, StatCard } from '../components/ui';

export function AppointmentsWorkspace({ onToast }) {
  const [tab, setTab] = useState('queue');
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [bookModal, setBookModal] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [form, setForm] = useState({
    booking_type: 'Doctor',
    appointment_date: new Date().toISOString().slice(0, 10),
    time_slot: '10:30 AM',
    send_channel: 'WhatsApp'
  });

  const loadAll = async () => {
    try {
      const [apts, pats, docs] = await Promise.all([
        api.list('appointments'),
        api.list('patients'),
        api.list('doctors')
      ]);
      setAppointments(apts);
      setPatients(pats);
      setDoctors(docs);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleBook = async (e) => {
    e.preventDefault();
    try {
      const pat = patients.find((p) => String(p.id) === String(form.patient_id));
      const doc = doctors.find((d) => String(d.id) === String(form.doctor_id));
      const created = await api.postWorkflow('/appointments/book', {
        ...form,
        patient_id: pat?.id || null,
        patient_name: pat?.full_name || form.patient_name,
        doctor_id: doc?.id || null,
        doctor_name: doc?.full_name || form.doctor_name,
        department_name: doc?.department_name || 'General Medicine'
      });
      onToast(`Booked! Token ${created.token_number} generated & ${form.send_channel} sent`);
      setBookModal(false);
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const updateStatus = async (apt, status) => {
    try {
      await api.update('appointments', apt.id, { status });
      onToast(`Token ${apt.token_number} -> ${status}`);
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const confirmCancel = async () => {
    try {
      await api.update('appointments', cancelTarget.id, { status: 'Cancelled', cancel_reason: cancelReason || 'Patient requested' });
      onToast(`Cancelled ${cancelTarget.token_number}`);
      setCancelTarget(null);
      setCancelReason('');
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const waiting = appointments.filter((a) => a.status === 'Waiting');
  const inConsult = appointments.filter((a) => a.status === 'In Consultation');
  const calendarFiltered = appointments.filter((a) => a.appointment_date === selectedDate);

  return (
    <div>
      <PageHeader
        title="C. Appointment, Token & Queue Management"
        subtitle="Doctor, Online & Walk-in bookings, calendar schedule, live token queue & SMS/WhatsApp alerts"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setBookModal(true)}>
            <Plus size={15} /> Book Appointment / Walk-in Token
          </button>
        }
      />

      <div className="grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Total Appointments" value={appointments.length} icon={Calendar} />
        <StatCard label="Waiting in Queue" value={waiting.length} icon={Clock} tone="warning" />
        <StatCard label="In Consultation" value={inConsult.length} icon={Stethoscope} tone="info" />
        <StatCard label="Notifications Sent" value={appointments.filter((a) => a.notification_sent).length} sub="SMS / WhatsApp" icon={MessageSquare} tone="success" />
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'queue', label: 'Live Token & Queue Board' },
          { id: 'all', label: 'All Appointments', count: appointments.length },
          { id: 'calendar', label: 'Appointment Calendar' }
        ]}
      />

      {tab === 'queue' && (
        <div className="grid-2">
          <div className="card">
            <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Now Serving (In Consultation)</h3>
            {inConsult.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No active consultations on queue.</p>
            ) : (
              inConsult.map((a) => (
                <div key={a.id} style={{ padding: 12, border: '1px solid #99f6e4', background: '#f0fdfa', borderRadius: 8, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--primary)' }}>{a.token_number}</div>
                    <strong>{a.patient_name}</strong> → {a.doctor_name} ({a.department_name})
                  </div>
                  <button type="button" className="btn btn-success btn-sm" onClick={() => updateStatus(a, 'Completed')}>Mark Completed</button>
                </div>
              ))
            )}
          </div>

          <div className="card">
            <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Waiting Queue</h3>
            {waiting.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No patients waiting.</p>
            ) : (
              waiting.map((a) => (
                <div key={a.id} style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 8, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <strong>{a.token_number}</strong> • {a.patient_name} <span className="badge badge-neutral">{a.booking_type}</span>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{a.doctor_name} • {a.time_slot}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => updateStatus(a, 'In Consultation')}>Call Next</button>
                    <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => setCancelTarget(a)}><XCircle size={13} /></button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'all' && (
        <div className="card">
          <DataTable
            rows={appointments}
            searchPlaceholder="Search token, patient, doctor, booking type..."
            columns={[
              { key: 'token_number', label: 'Token', render: (r) => <strong>{r.token_number}</strong> },
              { key: 'patient_name', label: 'Patient' },
              { key: 'doctor_name', label: 'Doctor' },
              { key: 'appointment_date', label: 'Date' },
              { key: 'time_slot', label: 'Slot' },
              { key: 'booking_type', label: 'Type', render: (r) => <StatusBadge value={r.booking_type} /> },
              { key: 'notification_sent', label: 'Alert', render: (r) => <span className="badge badge-info">{r.notification_sent || '—'}</span> },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
              {
                key: '__act',
                label: 'Actions',
                render: (r) => (
                  <div style={{ display: 'flex', gap: 6 }}>
                    {r.status === 'Waiting' && <button type="button" className="btn btn-primary btn-sm" onClick={() => updateStatus(r, 'In Consultation')}>Call</button>}
                    {r.status !== 'Cancelled' && r.status !== 'Completed' && (
                      <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => setCancelTarget(r)}>Cancel</button>
                    )}
                  </div>
                )
              }
            ]}
          />
        </div>
      )}

      {tab === 'calendar' && (
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
            <label style={{ fontWeight: 600 }}>Select Calendar Date:</label>
            <input type="date" className="input" style={{ width: 180 }} value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
            <span className="badge badge-info">{calendarFiltered.length} scheduled</span>
          </div>
          <div className="grid-3">
            {calendarFiltered.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No appointments on {selectedDate}.</p>
            ) : (
              calendarFiltered.map((a) => (
                <div key={a.id} className="card" style={{ background: 'var(--surface-alt)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong>{a.time_slot}</strong>
                    <StatusBadge value={a.status} />
                  </div>
                  <div><strong>{a.patient_name}</strong> ({a.token_number})</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{a.doctor_name} • {a.booking_type}</div>
                  <div style={{ fontSize: 12, marginTop: 4 }}>{a.reason}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <Modal
        open={bookModal}
        title="Book Appointment & Generate Token"
        onClose={() => setBookModal(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setBookModal(false)}>Cancel</button>
            <button type="submit" form="book-apt-form" className="btn btn-primary">Confirm & Notify</button>
          </>
        }
      >
        <form id="book-apt-form" onSubmit={handleBook}>
          <DynamicFormFields
            form={form}
            setForm={setForm}
            fields={[
              { name: 'patient_id', label: 'Select Patient', type: 'select', required: true, options: patients.map((p) => ({ value: p.id, label: `${p.full_name} (${p.patient_uid})` })) },
              { name: 'doctor_id', label: 'Select Doctor', type: 'select', required: true, options: doctors.map((d) => ({ value: d.id, label: `${d.full_name} — ${d.specialization}` })) },
              { name: 'booking_type', label: 'Booking Channel', type: 'select', options: ['Doctor', 'Online', 'Walk-in'] },
              { name: 'appointment_date', label: 'Date', type: 'date', required: true },
              { name: 'time_slot', label: 'Time Slot', type: 'select', options: ['09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '02:00 PM', '03:00 PM', '04:30 PM'] },
              { name: 'send_channel', label: 'Notification Channel', type: 'select', options: ['WhatsApp', 'SMS', 'Email'] },
              { name: 'reason', label: 'Visit Reason / Symptoms', full: true }
            ]}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(cancelTarget)}
        title={`Cancel Appointment ${cancelTarget?.token_number || ''}`}
        onClose={() => setCancelTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCancelTarget(null)}>Back</button>
            <button type="button" className="btn btn-danger" onClick={confirmCancel}>Confirm Cancellation</button>
          </>
        }
      >
        <div className="form-field">
          <label>Cancellation Reason</label>
          <textarea className="textarea" rows={3} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Patient rescheduled / Doctor unavailable..." />
        </div>
      </Modal>
    </div>
  );
}

export function DoctorsWorkspace({ onToast }) {
  const [tab, setTab] = useState('directory');
  const [perf, setPerf] = useState([]);

  const loadPerf = async () => {
    try {
      const rep = await api.getWorkflow('/reports/doctors');
      setPerf(rep.rows || []);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadPerf();
  }, []);

  return (
    <div>
      <PageHeader
        title="D. Doctor Management & Performance"
        subtitle="Doctor registration, specialization, availability, duty schedules, fee slabs & performance analytics"
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'directory', label: 'Doctors, Availability & Fees' },
          { id: 'performance', label: 'Doctor Performance & Reports' }
        ]}
      />

      {tab === 'directory' && (
        <ResourceCrudPanel
          resource="doctors"
          title="Doctor Registry & Fee Master"
          addLabel="Register Doctor"
          onToast={onToast}
          onAfterChange={loadPerf}
          defaults={{ available_days: 'Mon-Sat', available_time: '09:00 - 17:00', duty_shift: 'Morning', opd_fee: 800, followup_fee: 400, emergency_fee: 1500, tele_fee: 600, status: 'Active' }}
          columns={[
            { key: 'doctor_uid', label: 'ID' },
            { key: 'full_name', label: 'Doctor Name' },
            { key: 'specialization', label: 'Specialization' },
            { key: 'department_name', label: 'Department' },
            { key: 'available_days', label: 'Availability', render: (r) => `${r.available_days} (${r.available_time})` },
            { key: 'duty_shift', label: 'Shift' },
            { key: 'opd_fee', label: 'OPD / Tele Fee', render: (r) => `${formatCurrency(r.opd_fee)} / ${formatCurrency(r.tele_fee)}` },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'full_name', label: 'Doctor Full Name', required: true },
            { name: 'specialization', label: 'Specialization', required: true },
            { name: 'qualification', label: 'Qualification (MD/MS/DM)' },
            { name: 'department_name', label: 'Department' },
            { name: 'phone', label: 'Phone' },
            { name: 'email', label: 'Email' },
            { name: 'opd_fee', label: 'OPD Consultation Fee', type: 'number' },
            { name: 'followup_fee', label: 'Follow-up Fee', type: 'number' },
            { name: 'emergency_fee', label: 'Emergency Fee', type: 'number' },
            { name: 'tele_fee', label: 'Telemedicine Fee', type: 'number' },
            { name: 'available_days', label: 'Available Days', placeholder: 'Mon-Sat' },
            { name: 'available_time', label: 'Slot Timing', placeholder: '09:00 - 17:00' },
            { name: 'duty_shift', label: 'Duty Shift', type: 'select', options: ['Morning', 'Afternoon', 'Night', 'Rotational'] },
            { name: 'status', label: 'Status', type: 'select', options: ['Active', 'On Leave', 'Inactive'] }
          ]}
        />
      )}

      {tab === 'performance' && (
        <div className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Doctor Performance & OPD Revenue Report</h3>
          <DataTable
            rows={perf}
            columns={[
              { key: 'doctor_uid', label: 'Code' },
              { key: 'full_name', label: 'Doctor' },
              { key: 'specialization', label: 'Specialization' },
              { key: 'department_name', label: 'Department' },
              { key: 'opd_count', label: 'Consultations' },
              { key: 'opd_revenue', label: 'OPD Revenue', render: (r) => <strong>{formatCurrency(r.opd_revenue)}</strong> },
              { key: 'rating', label: 'Patient Rating', render: (r) => <span className="badge badge-success">★ {r.rating}</span> }
            ]}
          />
        </div>
      )}
    </div>
  );
}
