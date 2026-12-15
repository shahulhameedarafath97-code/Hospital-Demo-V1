import React, { useEffect, useState } from 'react';
import { Pill, FlaskConical, Scan, Scissors, HeartHandshake, Plus, CheckCircle2, Eye } from 'lucide-react';
import { api, formatCurrency } from '../api';
import { PageHeader, Tabs, DataTable, StatusBadge, Modal, DynamicFormFields, ResourceCrudPanel, PrintButton } from '../components/ui';

export function PharmacyWorkspace({ onToast }) {
  const [tab, setTab] = useState('sales');
  const [batches, setBatches] = useState([]);
  const [patients, setPatients] = useState([]);
  const [sales, setSales] = useState([]);
  const [opdRx, setOpdRx] = useState([]);
  const [saleModal, setSaleModal] = useState(false);
  const [saleForm, setSaleForm] = useState({ patient_id: '', batch_id: '', qty: 1, discount: 0, payment_mode: 'Cash' });

  const loadAll = async () => {
    try {
      const [b, p, s, v] = await Promise.all([
        api.list('medicine_batches'),
        api.list('patients'),
        api.list('pharmacy_sales'),
        api.list('opd_visits')
      ]);
      setBatches(b);
      setPatients(p);
      setSales(s);
      setOpdRx(v);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => { loadAll(); }, []);

  const handleDispense = async (e) => {
    e.preventDefault();
    try {
      const pat = patients.find((p) => String(p.id) === String(saleForm.patient_id));
      await api.postWorkflow('/pharmacy/dispense', {
        patient_id: pat?.id || null,
        patient_name: pat?.full_name || 'Walk-in Customer',
        discount: Number(saleForm.discount || 0),
        payment_mode: saleForm.payment_mode,
        items: [{ batch_id: Number(saleForm.batch_id), qty: Number(saleForm.qty || 1) }]
      });
      onToast('Medicines dispensed, batch stock deducted & pharmacy bill created');
      setSaleModal(false);
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const nearExpiry = batches.filter((b) => b.expiry_date && b.expiry_date <= '2027-06-30');

  return (
    <div>
      <PageHeader
        title="H. Pharmacy Management"
        subtitle="Medicine master, purchases, batch & expiry tracking, OPD prescriptions, dispensing & pharmacy billing"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setSaleModal(true)}>
            <Pill size={15} /> Dispense / Pharmacy Sale
          </button>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'sales', label: 'Sales & Billing', count: sales.length },
          { id: 'rx', label: 'OPD Prescription Queue', count: opdRx.length },
          { id: 'batches', label: 'Stock, Batches & Purchases', count: batches.length },
          { id: 'expiry', label: 'Expiry Tracking Alerts', count: nearExpiry.length },
          { id: 'master', label: 'Medicine Master' },
          { id: 'suppliers', label: 'Suppliers' }
        ]}
      />

      {tab === 'sales' && (
        <div className="card">
          <DataTable
            rows={sales}
            columns={[
              { key: 'sale_uid', label: 'Sale ID', render: (r) => <strong>{r.sale_uid}</strong> },
              { key: 'sold_at', label: 'Sold At' },
              { key: 'patient_name', label: 'Patient' },
              {
                key: 'items_json',
                label: 'Items Dispensed',
                render: (r) => {
                  try {
                    return JSON.parse(r.items_json || '[]').map((i) => `${i.medicine_name} x${i.qty}`).join(', ');
                  } catch { return '—'; }
                }
              },
              { key: 'tax_amount', label: 'GST', render: (r) => formatCurrency(r.tax_amount) },
              { key: 'total_amount', label: 'Total', render: (r) => <strong>{formatCurrency(r.total_amount)}</strong> },
              { key: 'payment_status', label: 'Status', render: (r) => <StatusBadge value={r.payment_status} /> }
            ]}
          />
        </div>
      )}

      {tab === 'rx' && (
        <div className="card">
          <DataTable
            rows={opdRx}
            columns={[
              { key: 'visit_uid', label: 'Visit ID' },
              { key: 'visit_date', label: 'Date' },
              { key: 'patient_name', label: 'Patient' },
              { key: 'doctor_name', label: 'Prescribed By' },
              {
                key: 'prescription_json',
                label: 'Prescribed Medicines',
                render: (r) => {
                  try {
                    return JSON.parse(r.prescription_json || '[]').map((x) => `${x.medicine} (${x.dosage}, ${x.days}d)`).join(' | ') || '—';
                  } catch { return '—'; }
                }
              },
              {
                key: '__disp',
                label: 'Dispense',
                render: (r) => (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => { setSaleForm((f) => ({ ...f, patient_id: r.patient_id || '' })); setSaleModal(true); }}>
                    Dispense Rx
                  </button>
                )
              }
            ]}
          />
        </div>
      )}

      {tab === 'batches' && (
        <ResourceCrudPanel
          resource="medicine_batches"
          title="Medicine Purchases & Batch Stock"
          addLabel="Purchase Batch Stock"
          onToast={onToast}
          onAfterChange={loadAll}
          columns={[
            { key: 'medicine_name', label: 'Medicine' },
            { key: 'batch_no', label: 'Batch No', render: (r) => <strong>{r.batch_no}</strong> },
            { key: 'expiry_date', label: 'Expiry' },
            { key: 'supplier_name', label: 'Supplier' },
            { key: 'quantity', label: 'Qty In Stock', render: (r) => <StatusBadge value={r.quantity <= 15 ? `Low (${r.quantity})` : `${r.quantity} units`} /> },
            { key: 'selling_price', label: 'MRP', render: (r) => formatCurrency(r.selling_price) }
          ]}
          fields={[
            { name: 'medicine_name', label: 'Medicine Name', required: true },
            { name: 'batch_no', label: 'Batch Number', required: true },
            { name: 'expiry_date', label: 'Expiry Date', type: 'date', required: true },
            { name: 'supplier_name', label: 'Supplier' },
            { name: 'quantity', label: 'Purchased Qty', type: 'number', required: true },
            { name: 'purchase_price', label: 'Purchase Rate', type: 'number' },
            { name: 'selling_price', label: 'Selling Rate', type: 'number' }
          ]}
        />
      )}

      {tab === 'expiry' && (
        <div className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Near-Expiry & Priority Dispense Batches (Before 2027-07)</h3>
          <DataTable
            rows={nearExpiry}
            columns={[
              { key: 'medicine_name', label: 'Medicine' },
              { key: 'batch_no', label: 'Batch No' },
              { key: 'expiry_date', label: 'Expiry Date', render: (r) => <span className="badge badge-danger">{r.expiry_date}</span> },
              { key: 'quantity', label: 'Remaining Qty' },
              { key: 'supplier_name', label: 'Supplier' }
            ]}
          />
        </div>
      )}

      {tab === 'master' && (
        <ResourceCrudPanel
          resource="medicines"
          title="Medicine Master Catalog"
          addLabel="Add Medicine"
          onToast={onToast}
          defaults={{ unit: 'Strip (10)', reorder_level: 25, gst_percent: 12 }}
          columns={[
            { key: 'sku', label: 'SKU' },
            { key: 'name', label: 'Medicine Name' },
            { key: 'generic_name', label: 'Generic' },
            { key: 'category', label: 'Category' },
            { key: 'manufacturer', label: 'Manufacturer' },
            { key: 'unit_price', label: 'Price', render: (r) => formatCurrency(r.unit_price) },
            { key: 'gst_percent', label: 'GST %' }
          ]}
          fields={[
            { name: 'name', label: 'Medicine Name', required: true },
            { name: 'generic_name', label: 'Generic Composition' },
            { name: 'category', label: 'Category' },
            { name: 'unit', label: 'Unit Pack' },
            { name: 'manufacturer', label: 'Manufacturer' },
            { name: 'reorder_level', label: 'Reorder Level', type: 'number' },
            { name: 'unit_price', label: 'Unit Price', type: 'number' },
            { name: 'gst_percent', label: 'GST %', type: 'number' }
          ]}
        />
      )}

      {tab === 'suppliers' && (
        <ResourceCrudPanel
          resource="suppliers"
          title="Pharmacy Suppliers"
          addLabel="Add Supplier"
          onToast={onToast}
          defaults={{ status: 'Active' }}
          columns={[
            { key: 'name', label: 'Supplier Name' },
            { key: 'contact_person', label: 'Contact' },
            { key: 'phone', label: 'Phone' },
            { key: 'gstin', label: 'GSTIN' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'name', label: 'Company Name', required: true },
            { name: 'contact_person', label: 'Contact Person' },
            { name: 'phone', label: 'Phone' },
            { name: 'email', label: 'Email' },
            { name: 'gstin', label: 'GSTIN' },
            { name: 'address', label: 'Address', full: true }
          ]}
        />
      )}

      <Modal
        open={saleModal}
        title="Pharmacy Dispense & Billing"
        onClose={() => setSaleModal(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setSaleModal(false)}>Cancel</button>
            <button type="submit" form="pharm-sale-form" className="btn btn-primary">Dispense & Generate Bill</button>
          </>
        }
      >
        <form id="pharm-sale-form" onSubmit={handleDispense}>
          <DynamicFormFields
            form={saleForm}
            setForm={setSaleForm}
            fields={[
              { name: 'patient_id', label: 'Patient', type: 'select', options: patients.map((p) => ({ value: p.id, label: `${p.full_name} (${p.patient_uid})` })) },
              { name: 'batch_id', label: 'Medicine Batch', type: 'select', required: true, options: batches.filter((b) => b.quantity > 0).map((b) => ({ value: b.id, label: `${b.medicine_name} | ${b.batch_no} (Qty: ${b.quantity}, Exp: ${b.expiry_date})` })) },
              { name: 'qty', label: 'Quantity', type: 'number', required: true },
              { name: 'discount', label: 'Discount Amount', type: 'number' },
              { name: 'payment_mode', label: 'Payment Mode', type: 'select', options: ['Cash', 'UPI', 'Card'] }
            ]}
          />
        </form>
      </Modal>
    </div>
  );
}

export function LabWorkspace({ onToast }) {
  const [tab, setTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [tests, setTests] = useState([]);
  const [patients, setPatients] = useState([]);
  const [bookModal, setBookModal] = useState(false);
  const [resultTarget, setResultTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [bookForm, setBookForm] = useState({});
  const [resultForm, setResultForm] = useState({ result_value: '', is_abnormal: '0', technician_notes: '' });

  const loadAll = async () => {
    try {
      const [o, t, p] = await Promise.all([
        api.list('lab_orders'),
        api.list('lab_tests_master'),
        api.list('patients')
      ]);
      setOrders(o);
      setTests(t);
      setPatients(p);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => { loadAll(); }, []);

  const bookTest = async (e) => {
    e.preventDefault();
    try {
      const pat = patients.find((p) => String(p.id) === String(bookForm.patient_id));
      const tst = tests.find((t) => String(t.id) === String(bookForm.test_id));
      await api.create('lab_orders', {
        patient_id: pat?.id || null,
        patient_name: pat?.full_name || bookForm.patient_name,
        doctor_name: bookForm.doctor_name || 'Dr. Vikram Sethi',
        test_id: tst?.id || null,
        test_name: tst?.name || bookForm.test_name,
        normal_range: tst?.normal_range || '',
        price: tst?.price || 500,
        status: 'Booked'
      });
      onToast('Lab test booked');
      setBookModal(false);
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const advance = async (orderId, action, extra = {}) => {
    try {
      await api.postWorkflow('/lab/advance', { order_id: orderId, action, ...extra });
      onToast(`Lab order updated (${action})`);
      setResultTarget(null);
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="I. Laboratory Management (LIS)"
        subtitle="Test master, booking, sample collection & barcode tracking, test processing, results & doctor approval"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setBookModal(true)}>
            <FlaskConical size={15} /> Book Lab Test
          </button>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'orders', label: 'Sample Tracking & Lab Orders', count: orders.length },
          { id: 'master', label: 'Lab Test Master', count: tests.length }
        ]}
      />

      {tab === 'orders' && (
        <div className="card">
          <DataTable
            rows={orders}
            columns={[
              { key: 'order_uid', label: 'Order ID', render: (r) => <strong>{r.order_uid}</strong> },
              { key: 'sample_barcode', label: 'Sample ID', render: (r) => r.sample_barcode || 'Pending' },
              { key: 'patient_name', label: 'Patient' },
              { key: 'test_name', label: 'Test' },
              { key: 'result_value', label: 'Result', render: (r) => r.result_value ? <span className={`badge ${r.is_abnormal ? 'badge-danger' : 'badge-success'}`}>{r.result_value}</span> : '—' },
              { key: 'status', label: 'Pipeline Stage', render: (r) => <StatusBadge value={r.status} /> },
              {
                key: '__act',
                label: 'Workflow Action',
                render: (r) => (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {r.status === 'Booked' && <button type="button" className="btn btn-secondary btn-sm" onClick={() => advance(r.id, 'collect')}>Collect Sample</button>}
                    {r.status === 'Sample Collected' && <button type="button" className="btn btn-secondary btn-sm" onClick={() => advance(r.id, 'process')}>Start Processing</button>}
                    {(r.status === 'Processing' || r.status === 'Sample Collected') && (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => { setResultTarget(r); setResultForm({ result_value: '', is_abnormal: '0', technician_notes: '' }); }}>
                        Enter Result
                      </button>
                    )}
                    {r.status === 'Completed' && <button type="button" className="btn btn-success btn-sm" onClick={() => advance(r.id, 'approve')}>Doctor Approve</button>}
                    {(r.status === 'Completed' || r.status === 'Approved') && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReportTarget(r)}>Report</button>
                    )}
                  </div>
                )
              }
            ]}
          />
        </div>
      )}

      {tab === 'master' && (
        <ResourceCrudPanel
          resource="lab_tests_master"
          title="Lab Test Master"
          addLabel="Add Lab Test"
          onToast={onToast}
          onAfterChange={loadAll}
          defaults={{ turnaround_hours: 4, price: 500 }}
          columns={[
            { key: 'test_code', label: 'Code' },
            { key: 'name', label: 'Test Name' },
            { key: 'category', label: 'Category' },
            { key: 'sample_type', label: 'Sample Type' },
            { key: 'normal_range', label: 'Normal Range', render: (r) => `${r.normal_range || '—'} ${r.unit || ''}` },
            { key: 'price', label: 'Price', render: (r) => formatCurrency(r.price) }
          ]}
          fields={[
            { name: 'name', label: 'Test Name', required: true },
            { name: 'category', label: 'Category', type: 'select', options: ['Hematology', 'Biochemistry', 'Cardiac Markers', 'Microbiology', 'Serology'] },
            { name: 'sample_type', label: 'Sample Type' },
            { name: 'normal_range', label: 'Reference Range' },
            { name: 'unit', label: 'Unit' },
            { name: 'price', label: 'Price', type: 'number' },
            { name: 'turnaround_hours', label: 'TAT (Hours)', type: 'number' }
          ]}
        />
      )}

      <Modal open={bookModal} title="Book Lab Investigation" onClose={() => setBookModal(false)} footer={<><button type="button" className="btn btn-secondary" onClick={() => setBookModal(false)}>Cancel</button><button type="submit" form="lab-book-form" className="btn btn-primary">Book Test</button></>}>
        <form id="lab-book-form" onSubmit={bookTest}>
          <DynamicFormFields
            form={bookForm}
            setForm={setBookForm}
            fields={[
              { name: 'patient_id', label: 'Patient', type: 'select', required: true, options: patients.map((p) => ({ value: p.id, label: `${p.full_name} (${p.patient_uid})` })) },
              { name: 'test_id', label: 'Lab Test', type: 'select', required: true, options: tests.map((t) => ({ value: t.id, label: `${t.name} (${formatCurrency(t.price)})` })) },
              { name: 'doctor_name', label: 'Referring Doctor', full: true }
            ]}
          />
        </form>
      </Modal>

      <Modal open={Boolean(resultTarget)} title={`Enter Result — ${resultTarget?.test_name || ''}`} onClose={() => setResultTarget(null)} footer={<><button type="button" className="btn btn-secondary" onClick={() => setResultTarget(null)}>Cancel</button><button type="button" className="btn btn-primary" onClick={() => advance(resultTarget.id, 'result', { ...resultForm, is_abnormal: Number(resultForm.is_abnormal) })}>Save Result</button></>}>
        <DynamicFormFields
          form={resultForm}
          setForm={setResultForm}
          fields={[
            { name: 'result_value', label: `Result (Normal: ${resultTarget?.normal_range || '—'})`, required: true },
            { name: 'is_abnormal', label: 'Flag', type: 'select', options: [{ value: '0', label: 'Normal' }, { value: '1', label: 'Abnormal / Critical' }] },
            { name: 'technician_notes', label: 'Technician Notes', type: 'textarea', full: true }
          ]}
        />
      </Modal>

      <Modal open={Boolean(reportTarget)} title="Printable Laboratory Report" onClose={() => setReportTarget(null)} footer={<PrintButton label="Print Lab Report" />}>
        {reportTarget && (
          <div className="print-sheet">
            <h3 style={{ margin: '0 0 4px' }}>PATHOLOGY & DIAGNOSTICS REPORT</h3>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>Aurelia Apex Multi-Specialty Hospital • LIS Verified</div>
            <div><strong>Order:</strong> {reportTarget.order_uid} | <strong>Sample:</strong> {reportTarget.sample_barcode}</div>
            <div><strong>Patient:</strong> {reportTarget.patient_name} | <strong>Referring Doctor:</strong> {reportTarget.doctor_name}</div>
            <hr style={{ margin: '12px 0' }} />
            <table>
              <thead><tr><th>Test Name</th><th>Observed Value</th><th>Reference Range</th><th>Status</th></tr></thead>
              <tbody>
                <tr>
                  <td>{reportTarget.test_name}</td>
                  <td><strong>{reportTarget.result_value}</strong></td>
                  <td>{reportTarget.normal_range}</td>
                  <td>{reportTarget.is_abnormal ? 'ABNORMAL' : 'NORMAL'}</td>
                </tr>
              </tbody>
            </table>
            <div style={{ marginTop: 14, fontSize: 12 }}>
              <strong>Approved By:</strong> {reportTarget.approved_by || 'Pending Sign-off'} ({reportTarget.approved_at || '—'})
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function RadiologyWorkspace({ onToast }) {
  const [pacsStudy, setPacsStudy] = useState(null);

  return (
    <div>
      <PageHeader
        title="J. Radiology & PACS Imaging"
        subtitle="X-Ray, CT Scan, MRI, Ultrasound bookings, radiologist reporting & PACS study viewer"
      />
      <ResourceCrudPanel
        resource="radiology_orders"
        title="Radiology Studies & PACS Archive"
        addLabel="Order Imaging Study"
        onToast={onToast}
        defaults={{ modality: 'X-Ray', status: 'Ordered', price: 1200 }}
        columns={[
          { key: 'study_uid', label: 'Study ID', render: (r) => <strong>{r.study_uid}</strong> },
          { key: 'patient_name', label: 'Patient' },
          { key: 'modality', label: 'Modality', render: (r) => <span className="badge badge-info">{r.modality}</span> },
          { key: 'study_name', label: 'Study' },
          { key: 'pacs_accession', label: 'PACS Accession' },
          { key: 'radiologist_name', label: 'Radiologist' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
        ]}
        extraRowActions={(r) => (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPacsStudy(r)}>
            <Scan size={13} /> PACS / Report
          </button>
        )}
        fields={[
          { name: 'patient_name', label: 'Patient Name', required: true },
          { name: 'doctor_name', label: 'Referring Doctor' },
          { name: 'modality', label: 'Modality', type: 'select', required: true, options: ['X-Ray', 'CT Scan', 'MRI', 'Ultrasound'] },
          { name: 'study_name', label: 'Study Name', required: true },
          { name: 'pacs_accession', label: 'PACS Accession ID' },
          { name: 'radiologist_name', label: 'Reporting Radiologist' },
          { name: 'price', label: 'Fee', type: 'number' },
          { name: 'status', label: 'Status', type: 'select', options: ['Ordered', 'Scheduled', 'Acquired', 'Reported'] },
          { name: 'clinical_indication', label: 'Clinical Indication', full: true },
          { name: 'findings', label: 'Radiology Findings', type: 'textarea', full: true },
          { name: 'impression', label: 'Impression', type: 'textarea', full: true }
        ]}
      />

      <Modal open={Boolean(pacsStudy)} large title={`PACS Viewer & Imaging Report — ${pacsStudy?.study_uid || ''}`} onClose={() => setPacsStudy(null)} footer={<PrintButton label="Print Imaging Report" />}>
        {pacsStudy && (
          <div className="grid-2">
            <div style={{ background: '#020617', color: '#e2e8f0', borderRadius: 8, padding: 16, minHeight: 260, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8' }}>
                <span>MODALITY: {pacsStudy.modality}</span>
                <span>ACC: {pacsStudy.pacs_accession || 'PACS-DICOM'}</span>
              </div>
              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                <svg width="160" height="140" viewBox="0 0 160 140">
                  <rect x="8" y="8" width="144" height="124" rx="8" fill="#0f172a" stroke="#334155" />
                  <ellipse cx="80" cy="68" rx="44" ry="50" fill="none" stroke="#64748b" strokeWidth="2" />
                  <path d="M55 55 Q80 35 105 55 Q95 95 80 105 Q65 95 55 55 Z" fill="#1e293b" stroke="#94a3b8" />
                  <circle cx="80" cy="68" r="14" fill="none" stroke="#14b8a6" strokeDasharray="3 3" />
                </svg>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>DICOM Series Preview • WL: 400 WW: 1500</div>
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>Patient: {pacsStudy.patient_name} • {pacsStudy.study_name}</div>
            </div>
            <div>
              <h4 style={{ marginTop: 0 }}>Radiologist Report</h4>
              <p><strong>Indication:</strong> {pacsStudy.clinical_indication || '—'}</p>
              <p><strong>Findings:</strong> {pacsStudy.findings || 'Awaiting radiologist interpretation.'}</p>
              <p><strong>Impression:</strong> {pacsStudy.impression || '—'}</p>
              <p><strong>Signed By:</strong> {pacsStudy.radiologist_name || 'Pending'}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function OtWorkspace({ onToast }) {
  const [checklistTarget, setChecklistTarget] = useState(null);
  const [checks, setChecks] = useState({});

  const openChecklist = (row) => {
    setChecklistTarget(row);
    try {
      setChecks(JSON.parse(row.checklist_json || '{}'));
    } catch {
      setChecks({});
    }
  };

  const saveChecklist = async (reload) => {
    try {
      await api.update('ot_schedules', checklistTarget.id, { checklist_json: JSON.stringify(checks) });
      onToast('WHO Surgical Safety Checklist saved');
      setChecklistTarget(null);
      reload?.();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const WHO_ITEMS = [
    ['sign_in_identity', 'Sign-In: Patient identity, site, procedure & consent confirmed'],
    ['sign_in_allergy', 'Sign-In: Known allergies & airway risk checked'],
    ['timeout_team_intro', 'Time-Out: Surgical, anaesthesia & nursing team introduced'],
    ['timeout_antibiotic', 'Time-Out: Antibiotic prophylaxis given within 60 mins'],
    ['signout_sponge_count', 'Sign-Out: Instrument, sponge & needle counts complete']
  ];

  return (
    <div>
      <PageHeader
        title="L. Operation Theatre (OT) Management"
        subtitle="OT scheduling, surgery booking, surgical team assignment, anaesthesia records, WHO checklist & post-op notes"
      />
      <ResourceCrudPanel
        resource="ot_schedules"
        title="OT Schedules & Surgical Records"
        addLabel="Book Surgery"
        onToast={onToast}
        defaults={{ scheduled_date: new Date().toISOString().slice(0, 10), ot_room: 'OT-1 (Modular Cardiac)', status: 'Scheduled', asa_grade: 'ASA II' }}
        columns={[
          { key: 'surgery_uid', label: 'OT ID', render: (r) => <strong>{r.surgery_uid}</strong> },
          { key: 'ot_room', label: 'OT Room' },
          { key: 'scheduled_date', label: 'Date & Time', render: (r) => `${r.scheduled_date} (${r.start_time || ''}-${r.end_time || ''})` },
          { key: 'patient_name', label: 'Patient' },
          { key: 'surgery_name', label: 'Procedure' },
          { key: 'lead_surgeon', label: 'Lead Surgeon' },
          { key: 'anaesthesia_type', label: 'Anaesthesia' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
        ]}
        extraRowActions={(r) => (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => openChecklist(r)}>
            <CheckCircle2 size={13} /> WHO Checklist
          </button>
        )}
        fields={[
          { name: 'ot_room', label: 'OT Room', type: 'select', required: true, options: ['OT-1 (Modular Cardiac)', 'OT-2 (Ortho & Trauma)', 'OT-3 (General & Lap)', 'OT-4 (Emergency)'] },
          { name: 'patient_name', label: 'Patient Name', required: true },
          { name: 'surgery_name', label: 'Surgery / Procedure Name', required: true },
          { name: 'scheduled_date', label: 'Surgery Date', type: 'date', required: true },
          { name: 'start_time', label: 'Start Time', placeholder: '09:00' },
          { name: 'end_time', label: 'End Time', placeholder: '11:30' },
          { name: 'lead_surgeon', label: 'Lead Surgeon' },
          { name: 'assistant_surgeon', label: 'Assistant Surgeon' },
          { name: 'anaesthetist', label: 'Anaesthetist' },
          { name: 'anaesthesia_type', label: 'Anaesthesia Type', type: 'select', options: ['General', 'Spinal', 'Epidural', 'Local + Sedation', 'Regional Block'] },
          { name: 'asa_grade', label: 'ASA Grade', type: 'select', options: ['ASA I', 'ASA II', 'ASA III', 'ASA IV', 'ASA V'] },
          { name: 'status', label: 'Status', type: 'select', options: ['Scheduled', 'In OT', 'Completed', 'Postponed'] },
          { name: 'operation_notes', label: 'Operation Notes', type: 'textarea', full: true },
          { name: 'post_op_notes', label: 'Post-Operative Monitoring Plan', type: 'textarea', full: true }
        ]}
      />

      <Modal
        open={Boolean(checklistTarget)}
        title={`WHO Surgical Safety Checklist — ${checklistTarget?.surgery_uid || ''}`}
        onClose={() => setChecklistTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setChecklistTarget(null)}>Close</button>
            <button type="button" className="btn btn-primary" onClick={() => saveChecklist()}>Save Checklist</button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {WHO_ITEMS.map(([key, label]) => (
            <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10, border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer' }}>
              <input type="checkbox" checked={Boolean(checks[key])} onChange={(e) => setChecks((c) => ({ ...c, [key]: e.target.checked }))} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </Modal>
    </div>
  );
}

export function NursingWorkspace({ onToast }) {
  const [tab, setTab] = useState('mar');

  return (
    <div>
      <PageHeader
        title="M. Nursing Management"
        subtitle="Nurse assignments, patient monitoring, vital signs, Medication Administration Record (MAR), nursing notes & SBAR shift handover"
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'mar', label: 'Medication Administration (MAR)' },
          { id: 'notes', label: 'Nursing Notes & Vitals' },
          { id: 'assignments', label: 'Nurse Assignments' },
          { id: 'handover', label: 'SBAR Shift Handover' }
        ]}
      />

      {tab === 'mar' && (
        <ResourceCrudPanel
          resource="medication_admin"
          title="Medication Administration Record (MAR)"
          addLabel="Schedule Dose"
          onToast={onToast}
          defaults={{ route: 'Oral', status: 'Scheduled' }}
          columns={[
            { key: 'patient_name', label: 'Patient' },
            { key: 'medicine_name', label: 'Medication' },
            { key: 'dosage', label: 'Dosage' },
            { key: 'route', label: 'Route' },
            { key: 'scheduled_time', label: 'Scheduled' },
            { key: 'administered_by', label: 'Administered By' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          extraRowActions={(r, reload) => r.status !== 'Given' && (
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={async () => {
                await api.update('medication_admin', r.id, {
                  status: 'Given',
                  administered_by: 'Kavita Menon',
                  administered_at: new Date().toISOString().slice(0, 16).replace('T', ' ')
                });
                onToast('Dose marked as administered');
                reload();
              }}
            >
              Mark Given
            </button>
          )}
          fields={[
            { name: 'patient_name', label: 'Patient Name', required: true },
            { name: 'medicine_name', label: 'Medicine Name', required: true },
            { name: 'dosage', label: 'Dosage' },
            { name: 'route', label: 'Route', type: 'select', options: ['Oral', 'IV', 'IM', 'SC', 'Topical', 'Inhalation'] },
            { name: 'scheduled_time', label: 'Scheduled Time', placeholder: '08:00 PM' },
            { name: 'status', label: 'Status', type: 'select', options: ['Scheduled', 'Given', 'Held', 'Refused'] }
          ]}
        />
      )}

      {tab === 'notes' && (
        <ResourceCrudPanel
          resource="nursing_notes"
          title="Nursing Notes & Patient Monitoring"
          addLabel="Add Nursing Note"
          onToast={onToast}
          defaults={{ note_type: 'Shift Assessment' }}
          columns={[
            { key: 'recorded_at', label: 'Timestamp' },
            { key: 'patient_name', label: 'Patient' },
            { key: 'nurse_name', label: 'Nurse' },
            { key: 'note_type', label: 'Type' },
            { key: 'note', label: 'Clinical Note' }
          ]}
          fields={[
            { name: 'patient_name', label: 'Patient Name', required: true },
            { name: 'nurse_name', label: 'Nurse Name', required: true },
            { name: 'note_type', label: 'Assessment Type', type: 'select', options: ['Shift Assessment', 'Vital Signs', 'Wound Care', 'Pain Score', 'Intake/Output'] },
            { name: 'note', label: 'Observation & Vitals Summary', type: 'textarea', required: true, full: true }
          ]}
        />
      )}

      {tab === 'assignments' && (
        <ResourceCrudPanel
          resource="nurse_assignments"
          title="Ward Nurse Assignments"
          addLabel="Assign Nurse"
          onToast={onToast}
          defaults={{ assigned_date: new Date().toISOString().slice(0, 10), status: 'Active' }}
          columns={[
            { key: 'assigned_date', label: 'Date' },
            { key: 'nurse_name', label: 'Nurse' },
            { key: 'ward_name', label: 'Ward' },
            { key: 'shift_name', label: 'Shift' },
            { key: 'patient_name', label: 'Assigned Patient(s)' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'nurse_name', label: 'Nurse Name', required: true },
            { name: 'ward_name', label: 'Ward', required: true },
            { name: 'shift_name', label: 'Shift', type: 'select', options: ['Morning Shift', 'Evening Shift', 'Night Shift'] },
            { name: 'patient_name', label: 'Assigned Patient' },
            { name: 'assigned_date', label: 'Date', type: 'date', required: true },
            { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Completed'] }
          ]}
        />
      )}

      {tab === 'handover' && (
        <ResourceCrudPanel
          resource="shift_handovers"
          title="SBAR Shift Handover Log"
          addLabel="Log Shift Handover"
          onToast={onToast}
          defaults={{ handover_date: new Date().toISOString().slice(0, 10) }}
          columns={[
            { key: 'handover_date', label: 'Date' },
            { key: 'ward_name', label: 'Ward' },
            { key: 'from_nurse', label: 'From' },
            { key: 'to_nurse', label: 'To' },
            { key: 'sbar_situation', label: 'Situation' },
            { key: 'sbar_recommendation', label: 'Recommendation' }
          ]}
          fields={[
            { name: 'from_nurse', label: 'Outgoing Nurse', required: true },
            { name: 'to_nurse', label: 'Incoming Nurse', required: true },
            { name: 'ward_name', label: 'Ward', required: true },
            { name: 'shift_name', label: 'Shift Transition', placeholder: 'Morning -> Evening' },
            { name: 'handover_date', label: 'Date', type: 'date' },
            { name: 'sbar_situation', label: 'S - Situation', full: true },
            { name: 'sbar_background', label: 'B - Background', full: true },
            { name: 'sbar_assessment', label: 'A - Assessment', full: true },
            { name: 'sbar_recommendation', label: 'R - Recommendation', full: true }
          ]}
        />
      )}
    </div>
  );
}
