import React, { useEffect, useState } from 'react';
import { CreditCard, Shield, Users, Package, Plus, Check, X, Printer } from 'lucide-react';
import { api, formatCurrency } from '../api';
import { PageHeader, Tabs, DataTable, StatusBadge, Modal, DynamicFormFields, ResourceCrudPanel, StatCard, PrintButton } from '../components/ui';

export function BillingWorkspace({ onToast }) {
  const [tab, setTab] = useState('invoices');
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [taxes, setTaxes] = useState([]);
  const [invModal, setInvModal] = useState(false);
  const [payTarget, setPayTarget] = useState(null);
  const [printInv, setPrintInv] = useState(null);
  const [invForm, setInvForm] = useState({ department_type: 'OPD', subtotal: 1000, discount_amount: 0, tax_percent: 0, payment_mode: 'Cash', item_desc: 'Consultation / Service' });
  const [payForm, setPayForm] = useState({ amount: 0, payment_mode: 'UPI', payment_type: 'Payment', reference_no: '' });

  const loadAll = async () => {
    try {
      const [inv, pay, tx] = await Promise.all([
        api.list('invoices'),
        api.list('payments'),
        api.list('tax_configs')
      ]);
      setInvoices(inv);
      setPayments(pay);
      setTaxes(tx);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => { loadAll(); }, []);

  const createInvoice = async (e) => {
    e.preventDefault();
    try {
      const sub = Number(invForm.subtotal || 0);
      const disc = Number(invForm.discount_amount || 0);
      const taxPct = Number(invForm.tax_percent || 0);
      const taxable = Math.max(0, sub - disc);
      const taxAmt = Number(((taxable * taxPct) / 100).toFixed(2));
      const total = Number((taxable + taxAmt).toFixed(2));

      await api.create('invoices', {
        patient_name: invForm.patient_name,
        department_type: invForm.department_type,
        items_json: JSON.stringify([{ item: invForm.item_desc, qty: 1, rate: sub }]),
        subtotal: sub,
        discount_amount: disc,
        discount_reason: invForm.discount_reason || '',
        tax_percent: taxPct,
        tax_amount: taxAmt,
        total_amount: total,
        paid_amount: 0,
        payment_status: 'Pending',
        payment_mode: invForm.payment_mode
      });
      onToast('Invoice created with GST & discount calculations');
      setInvModal(false);
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const recordPayment = async (e) => {
    e.preventDefault();
    try {
      await api.postWorkflow('/billing/payment', {
        invoice_id: payTarget.id,
        ...payForm,
        amount: Number(payForm.amount)
      });
      onToast(`${payForm.payment_type} recorded`);
      setPayTarget(null);
      loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const totalBilled = invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0);
  const totalCollected = invoices.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
  const totalRefunded = invoices.reduce((s, i) => s + Number(i.refund_amount || 0), 0);

  return (
    <div>
      <PageHeader
        title="K. Billing, Payments, Refunds & GST"
        subtitle="OPD, IPD, Pharmacy, Lab, Radiology & Insurance billing, discounts, refunds, GST slabs & daily collection"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setInvModal(true)}>
            <Plus size={15} /> Create Invoice
          </button>
        }
      />

      <div className="grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Total Billed" value={formatCurrency(totalBilled)} icon={CreditCard} />
        <StatCard label="Total Collected" value={formatCurrency(totalCollected)} icon={CreditCard} tone="success" />
        <StatCard label="Outstanding Balance" value={formatCurrency(Math.max(0, totalBilled - totalCollected))} icon={CreditCard} tone="warning" />
        <StatCard label="Refunds Issued" value={formatCurrency(totalRefunded)} icon={CreditCard} tone="danger" />
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'invoices', label: 'All Invoices (OPD/IPD/Lab/Pharm/Rad)', count: invoices.length },
          { id: 'payments', label: 'Daily Collection & Receipts', count: payments.length },
          { id: 'tax', label: 'GST / Tax Configuration', count: taxes.length }
        ]}
      />

      {tab === 'invoices' && (
        <div className="card">
          <DataTable
            rows={invoices}
            columns={[
              { key: 'invoice_uid', label: 'Invoice #', render: (r) => <strong>{r.invoice_uid}</strong> },
              { key: 'patient_name', label: 'Patient' },
              { key: 'department_type', label: 'Dept', render: (r) => <span className="badge badge-info">{r.department_type}</span> },
              { key: 'subtotal', label: 'Subtotal', render: (r) => formatCurrency(r.subtotal) },
              { key: 'discount_amount', label: 'Discount', render: (r) => formatCurrency(r.discount_amount) },
              { key: 'tax_amount', label: 'GST', render: (r) => formatCurrency(r.tax_amount) },
              { key: 'total_amount', label: 'Total', render: (r) => <strong>{formatCurrency(r.total_amount)}</strong> },
              { key: 'paid_amount', label: 'Paid', render: (r) => formatCurrency(r.paid_amount) },
              { key: 'payment_status', label: 'Status', render: (r) => <StatusBadge value={r.payment_status} /> },
              {
                key: '__act',
                label: 'Actions',
                render: (r) => (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => { setPayTarget(r); setPayForm({ amount: Math.max(0, r.total_amount - r.paid_amount), payment_mode: 'UPI', payment_type: 'Payment', reference_no: '' }); }}>
                      Pay / Refund
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPrintInv(r)}>
                      <Printer size={13} />
                    </button>
                  </div>
                )
              }
            ]}
          />
        </div>
      )}

      {tab === 'payments' && (
        <div className="card">
          <DataTable
            rows={payments}
            columns={[
              { key: 'receipt_uid', label: 'Receipt #', render: (r) => <strong>{r.receipt_uid}</strong> },
              { key: 'paid_at', label: 'Timestamp' },
              { key: 'invoice_uid', label: 'Invoice #' },
              { key: 'patient_name', label: 'Patient' },
              { key: 'payment_type', label: 'Type', render: (r) => <StatusBadge value={r.payment_type} /> },
              { key: 'payment_mode', label: 'Mode' },
              { key: 'amount', label: 'Amount', render: (r) => <strong>{formatCurrency(r.amount)}</strong> },
              { key: 'reference_no', label: 'Ref #' }
            ]}
          />
        </div>
      )}

      {tab === 'tax' && (
        <ResourceCrudPanel
          resource="tax_configs"
          title="GST & Tax Slab Configuration"
          addLabel="Add Tax Slab"
          onToast={onToast}
          defaults={{ is_active: 1 }}
          columns={[
            { key: 'name', label: 'Tax Name' },
            { key: 'category', label: 'Applicable Category' },
            { key: 'rate_percent', label: 'Rate (%)', render: (r) => `${r.rate_percent}%` },
            { key: 'is_active', label: 'Status', render: (r) => <StatusBadge value={r.is_active ? 'Active' : 'Inactive'} /> }
          ]}
          fields={[
            { name: 'name', label: 'Tax Name', required: true },
            { name: 'category', label: 'Department / Category', required: true },
            { name: 'rate_percent', label: 'GST Rate (%)', type: 'number', required: true }
          ]}
        />
      )}

      <Modal open={invModal} title="Generate New Department Invoice" onClose={() => setInvModal(false)} footer={<><button type="button" className="btn btn-secondary" onClick={() => setInvModal(false)}>Cancel</button><button type="submit" form="inv-create-form" className="btn btn-primary">Create Invoice</button></>}>
        <form id="inv-create-form" onSubmit={createInvoice}>
          <DynamicFormFields
            form={invForm}
            setForm={setInvForm}
            fields={[
              { name: 'patient_name', label: 'Patient Name', required: true },
              { name: 'department_type', label: 'Billing Category', type: 'select', required: true, options: ['OPD', 'IPD', 'Pharmacy', 'Laboratory', 'Radiology', 'Insurance'] },
              { name: 'item_desc', label: 'Line Item Description', required: true, full: true },
              { name: 'subtotal', label: 'Amount', type: 'number', required: true },
              { name: 'discount_amount', label: 'Discount Amount', type: 'number' },
              { name: 'discount_reason', label: 'Discount Reason' },
              { name: 'tax_percent', label: 'GST %', type: 'select', options: taxes.map((t) => ({ value: t.rate_percent, label: `${t.name} (${t.rate_percent}%)` })) }
            ]}
          />
        </form>
      </Modal>

      <Modal open={Boolean(payTarget)} title={`Payment / Refund — ${payTarget?.invoice_uid || ''}`} onClose={() => setPayTarget(null)} footer={<><button type="button" className="btn btn-secondary" onClick={() => setPayTarget(null)}>Cancel</button><button type="submit" form="pay-form" className="btn btn-primary">Submit Transaction</button></>}>
        <form id="pay-form" onSubmit={recordPayment}>
          <DynamicFormFields
            form={payForm}
            setForm={setPayForm}
            fields={[
              { name: 'payment_type', label: 'Transaction Type', type: 'select', options: ['Payment', 'Refund'] },
              { name: 'amount', label: 'Amount', type: 'number', required: true },
              { name: 'payment_mode', label: 'Payment Mode', type: 'select', options: ['Cash', 'UPI', 'Card', 'Bank Transfer', 'Insurance'] },
              { name: 'reference_no', label: 'Txn / Cheque Ref #' },
              { name: 'notes', label: 'Notes', full: true }
            ]}
          />
        </form>
      </Modal>

      <Modal open={Boolean(printInv)} title="Tax Invoice / Receipt" onClose={() => setPrintInv(null)} footer={<PrintButton label="Print Invoice" />}>
        {printInv && (
          <div className="print-sheet">
            <h3 style={{ margin: '0 0 4px' }}>HOSPITAL INVOICE — {printInv.invoice_uid}</h3>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>Aurelia Apex Multi-Specialty Hospital • GSTIN: 27AABCA9012M1Z5</div>
            <div><strong>Patient:</strong> {printInv.patient_name} | <strong>Department:</strong> {printInv.department_type}</div>
            <hr style={{ margin: '10px 0' }} />
            <div>Subtotal: {formatCurrency(printInv.subtotal)}</div>
            <div>Discount: -{formatCurrency(printInv.discount_amount)}</div>
            <div>Tax ({printInv.tax_percent}%): {formatCurrency(printInv.tax_amount)}</div>
            <h3 style={{ margin: '8px 0' }}>Grand Total: {formatCurrency(printInv.total_amount)}</h3>
            <div>Paid: {formatCurrency(printInv.paid_amount)} | Status: <strong>{printInv.payment_status}</strong></div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function InsuranceWorkspace({ onToast }) {
  const [tab, setTab] = useState('claims');

  return (
    <div>
      <PageHeader
        title="N. Insurance & TPA Claims Management"
        subtitle="Insurance companies, policies, patient coverage, pre-authorization, claim submission & settlement tracking"
      />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'claims', label: 'Pre-Auth & Claims Tracking' },
          { id: 'patient_ins', label: 'Patient Insurance Policies' },
          { id: 'policies', label: 'Plan Master' },
          { id: 'companies', label: 'Insurance Companies & TPAs' }
        ]}
      />

      {tab === 'claims' && (
        <ResourceCrudPanel
          resource="insurance_claims"
          title="Insurance Pre-Authorization & Claims"
          addLabel="Submit Claim / Pre-Auth"
          onToast={onToast}
          defaults={{ claim_type: 'Cashless', preauth_status: 'Pending', claim_status: 'Submitted', settled_amount: 0 }}
          columns={[
            { key: 'claim_uid', label: 'Claim #', render: (r) => <strong>{r.claim_uid}</strong> },
            { key: 'patient_name', label: 'Patient' },
            { key: 'company_name', label: 'Insurer / TPA' },
            { key: 'invoice_uid', label: 'Invoice #' },
            { key: 'preauth_status', label: 'Pre-Auth', render: (r) => <StatusBadge value={r.preauth_status} /> },
            { key: 'claimed_amount', label: 'Claimed', render: (r) => formatCurrency(r.claimed_amount) },
            { key: 'settled_amount', label: 'Settled', render: (r) => formatCurrency(r.settled_amount) },
            { key: 'claim_status', label: 'Claim Status', render: (r) => <StatusBadge value={r.claim_status} /> }
          ]}
          extraRowActions={(r, reload) => r.claim_status !== 'Settled' && (
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={async () => {
                await api.update('insurance_claims', r.id, { preauth_status: 'Approved', claim_status: 'Settled', settled_amount: r.claimed_amount });
                onToast(`Claim ${r.claim_uid} settled`);
                reload();
              }}
            >
              Settle Full
            </button>
          )}
          fields={[
            { name: 'patient_name', label: 'Patient Name', required: true },
            { name: 'company_name', label: 'Insurance Company', required: true },
            { name: 'policy_number', label: 'Policy Number' },
            { name: 'invoice_uid', label: 'Linked Invoice #' },
            { name: 'claim_type', label: 'Claim Type', type: 'select', options: ['Cashless', 'Reimbursement'] },
            { name: 'preauth_status', label: 'Pre-Authorization', type: 'select', options: ['Pending', 'Approved', 'Query Raised', 'Rejected'] },
            { name: 'claimed_amount', label: 'Claimed Amount', type: 'number' },
            { name: 'settled_amount', label: 'Settled Amount', type: 'number' },
            { name: 'claim_status', label: 'Status', type: 'select', options: ['Submitted', 'In Review', 'Approved', 'Settled', 'Rejected'] },
            { name: 'remarks', label: 'Remarks', full: true }
          ]}
        />
      )}

      {tab === 'patient_ins' && (
        <ResourceCrudPanel
          resource="patient_insurances"
          title="Patient Insurance Details"
          addLabel="Link Patient Policy"
          onToast={onToast}
          columns={[
            { key: 'patient_name', label: 'Patient' },
            { key: 'company_name', label: 'Insurer' },
            { key: 'policy_name', label: 'Policy Plan' },
            { key: 'policy_number', label: 'Policy #' },
            { key: 'valid_until', label: 'Valid Until' },
            { key: 'sum_insured', label: 'Sum Insured', render: (r) => formatCurrency(r.sum_insured) }
          ]}
          fields={[
            { name: 'patient_name', label: 'Patient Name', required: true },
            { name: 'company_name', label: 'Insurer Name', required: true },
            { name: 'policy_name', label: 'Policy Plan' },
            { name: 'policy_number', label: 'Policy Number', required: true },
            { name: 'valid_until', label: 'Valid Until', type: 'date' },
            { name: 'sum_insured', label: 'Sum Insured', type: 'number' }
          ]}
        />
      )}

      {tab === 'policies' && (
        <ResourceCrudPanel
          resource="insurance_policies"
          title="Insurance Policy Plans"
          addLabel="Add Policy Plan"
          onToast={onToast}
          columns={[
            { key: 'company_name', label: 'Company' },
            { key: 'policy_name', label: 'Policy Name' },
            { key: 'coverage_limit', label: 'Coverage Limit', render: (r) => formatCurrency(r.coverage_limit) },
            { key: 'copay_percent', label: 'Co-pay %' },
            { key: 'network_type', label: 'Network' }
          ]}
          fields={[
            { name: 'company_name', label: 'Insurance Company', required: true },
            { name: 'policy_name', label: 'Policy Name', required: true },
            { name: 'coverage_limit', label: 'Coverage Limit', type: 'number' },
            { name: 'copay_percent', label: 'Co-Pay (%)', type: 'number' },
            { name: 'network_type', label: 'Network Type', type: 'select', options: ['Cashless', 'Reimbursement', 'Both'] }
          ]}
        />
      )}

      {tab === 'companies' && (
        <ResourceCrudPanel
          resource="insurance_companies"
          title="Insurance Companies & TPAs"
          addLabel="Add Insurer"
          onToast={onToast}
          defaults={{ status: 'Active' }}
          columns={[
            { key: 'name', label: 'Company Name' },
            { key: 'tpa_code', label: 'TPA Code' },
            { key: 'contact_person', label: 'Contact Person' },
            { key: 'phone', label: 'Helpline' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'name', label: 'Company Name', required: true },
            { name: 'tpa_code', label: 'TPA Code' },
            { name: 'contact_person', label: 'Contact Person' },
            { name: 'phone', label: 'Phone' },
            { name: 'email', label: 'Email' }
          ]}
        />
      )}
    </div>
  );
}

export function HrPayrollWorkspace({ onToast }) {
  const [tab, setTab] = useState('payroll');
  const [monthYear, setMonthYear] = useState(new Date().toISOString().slice(0, 7));
  const [payrolls, setPayrolls] = useState([]);
  const [payslipTarget, setPayslipTarget] = useState(null);

  const loadPayrolls = async () => {
    try {
      setPayrolls(await api.list('payrolls'));
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => { loadPayrolls(); }, []);

  const runPayroll = async () => {
    try {
      const res = await api.postWorkflow('/hr/run-payroll', { month_year: monthYear });
      onToast(`Processed ${res.generated_count} payslips for ${monthYear}`);
      loadPayrolls();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="O. HR & Payroll Management"
        subtitle="Employee registration, attendance, leave approvals, salary structures, batch payroll & payslip generation"
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'payroll', label: 'Payroll Processing & Payslips', count: payrolls.length },
          { id: 'leaves', label: 'Leave Management' },
          { id: 'employees', label: 'Employees & Salary Structure' },
          { id: 'attendance', label: 'Attendance' }
        ]}
      />

      {tab === 'payroll' && (
        <div className="card">
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
            <label style={{ fontWeight: 600 }}>Payroll Month:</label>
            <input type="month" className="input" style={{ width: 170 }} value={monthYear} onChange={(e) => setMonthYear(e.target.value)} />
            <button type="button" className="btn btn-primary" onClick={runPayroll}>
              Run Monthly Payroll Batch
            </button>
          </div>
          <DataTable
            rows={payrolls}
            columns={[
              { key: 'payslip_uid', label: 'Payslip #', render: (r) => <strong>{r.payslip_uid}</strong> },
              { key: 'month_year', label: 'Month' },
              { key: 'staff_name', label: 'Employee' },
              { key: 'department_name', label: 'Department' },
              { key: 'basic_salary', label: 'Basic + HRA', render: (r) => formatCurrency(Number(r.basic_salary) + Number(r.hra)) },
              { key: 'deductions', label: 'Deductions', render: (r) => formatCurrency(r.deductions) },
              { key: 'net_salary', label: 'Net Pay', render: (r) => <strong>{formatCurrency(r.net_salary)}</strong> },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
              {
                key: '__slip',
                label: 'Payslip',
                render: (r) => (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPayslipTarget(r)}>
                    <Printer size={13} /> View Slip
                  </button>
                )
              }
            ]}
          />
        </div>
      )}

      {tab === 'leaves' && (
        <ResourceCrudPanel
          resource="leave_requests"
          title="Leave Requests & Approvals"
          addLabel="Apply Leave"
          onToast={onToast}
          defaults={{ status: 'Pending', days: 1 }}
          columns={[
            { key: 'staff_name', label: 'Employee' },
            { key: 'leave_type', label: 'Leave Type' },
            { key: 'from_date', label: 'From' },
            { key: 'to_date', label: 'To' },
            { key: 'days', label: 'Days' },
            { key: 'reason', label: 'Reason' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          extraRowActions={(r, reload) => r.status === 'Pending' && (
            <>
              <button type="button" className="btn btn-success btn-sm" onClick={async () => { await api.update('leave_requests', r.id, { status: 'Approved', approved_by: 'HR Admin' }); onToast('Leave approved'); reload(); }}><Check size={13} /></button>
              <button type="button" className="btn btn-danger-soft btn-sm" onClick={async () => { await api.update('leave_requests', r.id, { status: 'Rejected', approved_by: 'HR Admin' }); onToast('Leave rejected'); reload(); }}><X size={13} /></button>
            </>
          )}
          fields={[
            { name: 'staff_name', label: 'Employee Name', required: true },
            { name: 'leave_type', label: 'Leave Type', type: 'select', required: true, options: ['Casual Leave', 'Sick Leave', 'Earned Leave', 'Maternity Leave'] },
            { name: 'from_date', label: 'From Date', type: 'date', required: true },
            { name: 'to_date', label: 'To Date', type: 'date', required: true },
            { name: 'days', label: 'Days', type: 'number' },
            { name: 'reason', label: 'Reason', full: true }
          ]}
        />
      )}

      {tab === 'employees' && (
        <ResourceCrudPanel
          resource="staff"
          title="Employee Registration & Salary Structures"
          addLabel="Register Employee"
          onToast={onToast}
          defaults={{ status: 'Active', branch_name: 'Main Campus' }}
          columns={[
            { key: 'emp_code', label: 'Emp ID' },
            { key: 'full_name', label: 'Name' },
            { key: 'role_title', label: 'Designation' },
            { key: 'department_name', label: 'Department' },
            { key: 'basic_salary', label: 'Basic', render: (r) => formatCurrency(r.basic_salary) },
            { key: 'hra', label: 'HRA', render: (r) => formatCurrency(r.hra) },
            { key: 'allowances', label: 'Allowances', render: (r) => formatCurrency(r.allowances) },
            { key: 'deductions', label: 'Deductions', render: (r) => formatCurrency(r.deductions) },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'full_name', label: 'Full Name', required: true },
            { name: 'role_title', label: 'Role / Designation', required: true },
            { name: 'department_name', label: 'Department' },
            { name: 'phone', label: 'Phone' },
            { name: 'join_date', label: 'Joining Date', type: 'date' },
            { name: 'basic_salary', label: 'Basic Salary', type: 'number' },
            { name: 'hra', label: 'HRA', type: 'number' },
            { name: 'allowances', label: 'Allowances', type: 'number' },
            { name: 'deductions', label: 'Deductions', type: 'number' }
          ]}
        />
      )}

      {tab === 'attendance' && (
        <ResourceCrudPanel
          resource="attendance"
          title="Employee Attendance"
          addLabel="Log Attendance"
          onToast={onToast}
          defaults={{ att_date: new Date().toISOString().slice(0, 10), status: 'Present' }}
          columns={[
            { key: 'att_date', label: 'Date' },
            { key: 'staff_name', label: 'Employee' },
            { key: 'check_in', label: 'Check In' },
            { key: 'check_out', label: 'Check Out' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'staff_name', label: 'Employee Name', required: true },
            { name: 'att_date', label: 'Date', type: 'date', required: true },
            { name: 'check_in', label: 'Check In' },
            { name: 'check_out', label: 'Check Out' },
            { name: 'status', label: 'Status', type: 'select', options: ['Present', 'Absent', 'Half Day', 'On Leave'] }
          ]}
        />
      )}

      <Modal open={Boolean(payslipTarget)} title={`Salary Payslip — ${payslipTarget?.payslip_uid || ''}`} onClose={() => setPayslipTarget(null)} footer={<PrintButton label="Print Payslip" />}>
        {payslipTarget && (
          <div className="print-sheet">
            <h3 style={{ margin: '0 0 4px' }}>EMPLOYEE SALARY PAYSLIP</h3>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>Aurelia Apex Multi-Specialty Hospital • Pay Period: {payslipTarget.month_year}</div>
            <div><strong>Employee:</strong> {payslipTarget.staff_name} | <strong>Department:</strong> {payslipTarget.department_name}</div>
            <hr style={{ margin: '10px 0' }} />
            <div>Basic Salary: {formatCurrency(payslipTarget.basic_salary)}</div>
            <div>HRA: {formatCurrency(payslipTarget.hra)}</div>
            <div>Allowances: {formatCurrency(payslipTarget.allowances)}</div>
            <div>Deductions: -{formatCurrency(payslipTarget.deductions)}</div>
            <h3 style={{ margin: '10px 0 0' }}>Net Salary Payable: {formatCurrency(payslipTarget.net_salary)}</h3>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function InventoryWorkspace({ onToast }) {
  const [tab, setTab] = useState('items');
  const [items, setItems] = useState([]);
  const [transferModal, setTransferModal] = useState(false);
  const [tForm, setTForm] = useState({ item_id: '', from_location: 'Central Store', to_location: 'ER Store', quantity: 5 });

  const loadItems = async () => {
    try { setItems(await api.list('inventory_items')); } catch (err) { onToast(err.message, 'error'); }
  };

  useEffect(() => { loadItems(); }, []);

  const handleTransfer = async (e) => {
    e.preventDefault();
    try {
      await api.postWorkflow('/inventory/transfer', tForm);
      onToast('Stock transferred & inventory updated');
      setTransferModal(false);
      loadItems();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const lowStock = items.filter((i) => i.stock_qty <= i.reorder_level);

  return (
    <div>
      <PageHeader
        title="P. Inventory & Procurement"
        subtitle="Purchase requests, purchase orders, goods received (GRN), vendors, stock transfers & reorder alerts"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setTransferModal(true)}>
            <Package size={15} /> Stock Transfer
          </button>
        }
      />

      {lowStock.length > 0 && (
        <div style={{ padding: '10px 14px', background: '#fee2e2', color: '#991b1b', borderRadius: 8, marginBottom: 14, fontWeight: 600 }}>
          Reorder Alert: {lowStock.map((i) => `${i.name} (${i.stock_qty} left)`).join(' • ')}
        </div>
      )}

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'items', label: 'Inventory Tracking', count: items.length },
          { id: 'pr', label: 'Purchase Requests (PR)' },
          { id: 'po', label: 'Purchase Orders & GRN' },
          { id: 'transfers', label: 'Stock Transfers' },
          { id: 'vendors', label: 'Vendors' }
        ]}
      />

      {tab === 'items' && (
        <ResourceCrudPanel
          resource="inventory_items"
          title="Central & Store Inventory"
          addLabel="Add Item"
          onToast={onToast}
          onAfterChange={loadItems}
          defaults={{ location: 'Central Store', reorder_level: 10 }}
          columns={[
            { key: 'item_code', label: 'Code' },
            { key: 'name', label: 'Item Name' },
            { key: 'category', label: 'Category' },
            { key: 'location', label: 'Location' },
            { key: 'stock_qty', label: 'Stock', render: (r) => <StatusBadge value={r.stock_qty <= r.reorder_level ? `Low (${r.stock_qty})` : `${r.stock_qty} ${r.unit}`} /> },
            { key: 'reorder_level', label: 'Reorder At' },
            { key: 'unit_cost', label: 'Unit Cost', render: (r) => formatCurrency(r.unit_cost) }
          ]}
          fields={[
            { name: 'name', label: 'Item Name', required: true },
            { name: 'category', label: 'Category' },
            { name: 'unit', label: 'Unit' },
            { name: 'location', label: 'Store Location' },
            { name: 'stock_qty', label: 'Stock Qty', type: 'number' },
            { name: 'reorder_level', label: 'Reorder Level', type: 'number' },
            { name: 'unit_cost', label: 'Unit Cost', type: 'number' }
          ]}
        />
      )}

      {tab === 'pr' && (
        <ResourceCrudPanel
          resource="purchase_requests"
          title="Purchase Requests (PR)"
          addLabel="New PR"
          onToast={onToast}
          defaults={{ priority: 'Normal', status: 'Pending' }}
          columns={[
            { key: 'pr_uid', label: 'PR #' },
            { key: 'item_name', label: 'Item' },
            { key: 'requested_qty', label: 'Qty' },
            { key: 'department_name', label: 'Department' },
            { key: 'requested_by', label: 'Requested By' },
            { key: 'priority', label: 'Priority', render: (r) => <StatusBadge value={r.priority} /> },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'item_name', label: 'Item Name', required: true },
            { name: 'requested_qty', label: 'Quantity', type: 'number', required: true },
            { name: 'department_name', label: 'Department' },
            { name: 'requested_by', label: 'Requested By' },
            { name: 'priority', label: 'Priority', type: 'select', options: ['Normal', 'High', 'Urgent'] },
            { name: 'status', label: 'Status', type: 'select', options: ['Pending', 'Approved', 'Rejected'] }
          ]}
        />
      )}

      {tab === 'po' && (
        <ResourceCrudPanel
          resource="purchase_orders"
          title="Purchase Orders & Goods Received (GRN)"
          addLabel="Create PO"
          onToast={onToast}
          onAfterChange={loadItems}
          defaults={{ status: 'Ordered' }}
          columns={[
            { key: 'po_uid', label: 'PO #' },
            { key: 'vendor_name', label: 'Vendor' },
            { key: 'item_name', label: 'Item' },
            { key: 'ordered_qty', label: 'Qty' },
            { key: 'total_cost', label: 'Total Cost', render: (r) => formatCurrency(r.total_cost) },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
            { key: 'received_at', label: 'GRN Date' }
          ]}
          extraRowActions={(r, reload) => r.status !== 'Received' && (
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={async () => {
                await api.postWorkflow('/inventory/receive-po', { po_id: r.id });
                onToast(`GRN completed for ${r.po_uid}`);
                reload();
                loadItems();
              }}
            >
              Receive GRN
            </button>
          )}
          fields={[
            { name: 'vendor_name', label: 'Vendor Name', required: true },
            { name: 'item_id', label: 'Inventory Item', type: 'select', options: items.map((i) => ({ value: i.id, label: i.name })) },
            { name: 'item_name', label: 'Item Name', required: true },
            { name: 'ordered_qty', label: 'Order Qty', type: 'number', required: true },
            { name: 'unit_cost', label: 'Unit Cost', type: 'number' },
            { name: 'total_cost', label: 'Total Cost', type: 'number' }
          ]}
        />
      )}

      {tab === 'transfers' && (
        <ResourceCrudPanel
          resource="stock_transfers"
          title="Inter-Store Stock Transfers"
          allowCreate={false}
          allowEdit={false}
          allowDelete={false}
          onToast={onToast}
          columns={[
            { key: 'transfer_uid', label: 'Transfer #' },
            { key: 'transferred_at', label: 'Timestamp' },
            { key: 'item_name', label: 'Item' },
            { key: 'from_location', label: 'From' },
            { key: 'to_location', label: 'To' },
            { key: 'quantity', label: 'Qty' },
            { key: 'transferred_by', label: 'By' }
          ]}
        />
      )}

      {tab === 'vendors' && (
        <ResourceCrudPanel
          resource="vendors"
          title="Vendor Management"
          addLabel="Add Vendor"
          onToast={onToast}
          columns={[
            { key: 'name', label: 'Vendor Name' },
            { key: 'category', label: 'Category' },
            { key: 'contact_person', label: 'Contact' },
            { key: 'phone', label: 'Phone' },
            { key: 'gstin', label: 'GSTIN' }
          ]}
          fields={[
            { name: 'name', label: 'Vendor Name', required: true },
            { name: 'category', label: 'Category' },
            { name: 'contact_person', label: 'Contact Person' },
            { name: 'phone', label: 'Phone' },
            { name: 'email', label: 'Email' },
            { name: 'gstin', label: 'GSTIN' },
            { name: 'address', label: 'Address', full: true }
          ]}
        />
      )}

      <Modal open={transferModal} title="Transfer Inventory Stock" onClose={() => setTransferModal(false)} footer={<><button type="button" className="btn btn-secondary" onClick={() => setTransferModal(false)}>Cancel</button><button type="submit" form="trf-form" className="btn btn-primary">Transfer Stock</button></>}>
        <form id="trf-form" onSubmit={handleTransfer}>
          <DynamicFormFields
            form={tForm}
            setForm={setTForm}
            fields={[
              { name: 'item_id', label: 'Item', type: 'select', required: true, options: items.map((i) => ({ value: i.id, label: `${i.name} (Stock: ${i.stock_qty})` })) },
              { name: 'quantity', label: 'Quantity', type: 'number', required: true },
              { name: 'from_location', label: 'From Location', required: true },
              { name: 'to_location', label: 'To Location', required: true }
            ]}
          />
        </form>
      </Modal>
    </div>
  );
}
