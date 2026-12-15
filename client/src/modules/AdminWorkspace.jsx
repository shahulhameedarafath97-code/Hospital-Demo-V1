import React, { useEffect, useState } from 'react';
import { Activity, Bed, CreditCard, Users, Stethoscope, AlertTriangle, ShieldCheck, Building2 } from 'lucide-react';
import { api, formatCurrency } from '../api';
import { PageHeader, StatCard, StatusBadge, Tabs, ResourceCrudPanel, DataTable, DynamicFormFields } from '../components/ui';

export function AdminWorkspace({ onToast, onNavigate }) {
  const [tab, setTab] = useState('dashboard');
  const [dash, setDash] = useState(null);
  const [profile, setProfile] = useState(null);
  const [roles, setRoles] = useState([]);

  const loadDashboard = async () => {
    try {
      const [d, profList, rList] = await Promise.all([
        api.getWorkflow('/dashboard'),
        api.list('hospital_profile'),
        api.list('roles')
      ]);
      setDash(d);
      setProfile(profList[0] || {});
      setRoles(rList);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.update('hospital_profile', profile.id, profile);
      onToast('Hospital profile updated');
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const toggleRolePermission = async (role, perm) => {
    let perms = [];
    try {
      perms = JSON.parse(role.permissions_json || '[]');
    } catch {
      perms = [];
    }
    const next = perms.includes(perm) ? perms.filter((p) => p !== perm) : [...perms, perm];
    try {
      await api.update('roles', role.id, { permissions_json: JSON.stringify(next) });
      onToast(`Updated permissions for ${role.name}`);
      loadDashboard();
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const PERM_LIST = ['ALL', 'PATIENTS', 'APPOINTMENTS', 'OPD', 'IPD', 'OT', 'PHARMACY', 'LAB', 'RADIOLOGY', 'BILLING', 'INSURANCE', 'HR_PAYROLL', 'NURSING', 'REPORTS', 'TELEMEDICINE', 'PATIENT_PORTAL'];

  return (
    <div>
      <PageHeader
        title="A. Hospital Administration & Super Admin"
        subtitle={profile?.name ? `${profile.name} — Multi-branch governance, RBAC, staff & audit` : 'Central hospital command center'}
        actions={
          <button type="button" className="btn btn-secondary" onClick={loadDashboard}>
            Refresh Metrics
          </button>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'dashboard', label: '1. Super Admin Dashboard' },
          { id: 'profile', label: '2. Hospital Profile' },
          { id: 'branches', label: '3. Branches' },
          { id: 'departments', label: '4. Departments' },
          { id: 'users', label: '5. Users' },
          { id: 'roles', label: '6. Roles & Permissions' },
          { id: 'staff', label: '7. Staff Directory' },
          { id: 'attendance', label: '8. Attendance' },
          { id: 'shifts', label: '9. Shifts' },
          { id: 'audit', label: '10. Audit Logs' }
        ]}
      />

      {tab === 'dashboard' && dash && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="grid-4">
            <StatCard label="Registered Patients" value={dash.kpis.totalPatients} sub={`${dash.kpis.opdVisits} OPD consultations`} icon={Users} />
            <StatCard label="IPD Bed Occupancy" value={`${dash.kpis.occupiedBeds}/${dash.kpis.totalBeds} (${dash.kpis.bedOccupancyPct}%)`} sub={`${dash.kpis.activeIpd} active admissions`} icon={Bed} tone="info" />
            <StatCard label="Revenue Collected" value={formatCurrency(dash.kpis.totalCollected)} sub={`Billed: ${formatCurrency(dash.kpis.totalBilled)}`} icon={CreditCard} tone="success" />
            <StatCard label="Active ER / Waiting Queue" value={`${dash.kpis.activeEr} ER / ${dash.kpis.appointmentsWaiting} OPD`} sub={`${dash.kpis.pendingLabs} pending lab tests`} icon={Activity} tone="danger" />
          </div>

          <div className="grid-2">
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0, fontSize: 15 }}>Department-Wise Revenue Breakdown</h3>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('billing')}>Open Billing</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {dash.deptRevenue.map((d) => {
                  const pct = dash.kpis.totalBilled ? Math.round((d.billed / dash.kpis.totalBilled) * 100) : 0;
                  return (
                    <div key={d.department}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                        <strong>{d.department} ({d.count})</strong>
                        <span>{formatCurrency(d.collected)} / {formatCurrency(d.billed)}</span>
                      </div>
                      <div style={{ height: 8, background: '#e2e8f0', borderRadius: 99 }}>
                        <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', background: 'var(--primary)', borderRadius: 99 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card">
              <h3 style={{ margin: '0 0 12px', fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={16} color="#d97706" /> Operational Alerts & Quick Actions
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {dash.alerts.lowStockMeds.map((m) => (
                  <div key={m.id} style={{ padding: '8px 10px', background: '#fef3c7', borderRadius: 7, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span><strong>Pharmacy Low Stock:</strong> {m.name} ({m.stock} left, reorder ≤ {m.reorder_level})</span>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('pharmacy')}>Restock</button>
                  </div>
                ))}
                {dash.alerts.lowInventory.map((i) => (
                  <div key={i.id} style={{ padding: '8px 10px', background: '#fee2e2', borderRadius: 7, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span><strong>Store Reorder Alert:</strong> {i.name} ({i.stock_qty} {i.unit})</span>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('inventory')}>Procure</button>
                  </div>
                ))}
                <div style={{ padding: '8px 10px', background: '#dbeafe', borderRadius: 7, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span><strong>Insurance Pending Claims:</strong> {dash.kpis.pendingClaimsCount} claims ({formatCurrency(dash.kpis.pendingClaimsAmount)})</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('insurance')}>Review</button>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>Recent System Audit Trail</h3>
            <DataTable
              rows={dash.recentAudit}
              columns={[
                { key: 'created_at', label: 'Timestamp' },
                { key: 'actor_name', label: 'Actor' },
                { key: 'actor_role', label: 'Role' },
                { key: 'module', label: 'Module' },
                { key: 'action', label: 'Action', render: (r) => <StatusBadge value={r.action} /> },
                { key: 'details', label: 'Details' }
              ]}
            />
          </div>
        </div>
      )}

      {tab === 'profile' && profile && (
        <div className="card">
          <h3 style={{ margin: '0 0 14px', fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Building2 size={18} /> Hospital Legal & Accreditation Profile
          </h3>
          <form onSubmit={saveProfile}>
            <DynamicFormFields
              form={profile}
              setForm={setProfile}
              fields={[
                { name: 'name', label: 'Hospital Name', required: true },
                { name: 'tagline', label: 'Tagline' },
                { name: 'registration_no', label: 'Registration No.' },
                { name: 'license_no', label: 'NABH / License No.' },
                { name: 'gstin', label: 'GSTIN' },
                { name: 'phone', label: 'Primary Helpline' },
                { name: 'email', label: 'Official Email' },
                { name: 'website', label: 'Website' },
                { name: 'currency', label: 'Currency', type: 'select', options: ['INR', 'USD', 'EUR', 'GBP'] },
                { name: 'address', label: 'Campus Address', full: true }
              ]}
            />
            <div style={{ marginTop: 14 }}>
              <button type="submit" className="btn btn-primary">Save Hospital Profile</button>
            </div>
          </form>
        </div>
      )}

      {tab === 'branches' && (
        <ResourceCrudPanel
          resource="branches"
          title="Branch Management"
          addLabel="Add Branch"
          onToast={onToast}
          defaults={{ status: 'Active' }}
          columns={[
            { key: 'code', label: 'Code' },
            { key: 'name', label: 'Branch Name' },
            { key: 'city', label: 'City' },
            { key: 'manager_name', label: 'Branch Head' },
            { key: 'phone', label: 'Phone' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'code', label: 'Branch Code', required: true },
            { name: 'name', label: 'Branch Name', required: true },
            { name: 'city', label: 'City' },
            { name: 'manager_name', label: 'Manager / Medical Director' },
            { name: 'phone', label: 'Phone' },
            { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'] },
            { name: 'address', label: 'Address', full: true }
          ]}
        />
      )}

      {tab === 'departments' && (
        <ResourceCrudPanel
          resource="departments"
          title="Department Management"
          addLabel="Add Department"
          onToast={onToast}
          defaults={{ branch_name: 'Main Campus', status: 'Active' }}
          columns={[
            { key: 'code', label: 'Code' },
            { key: 'name', label: 'Department' },
            { key: 'branch_name', label: 'Branch' },
            { key: 'head_name', label: 'HOD' },
            { key: 'floor', label: 'Floor' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'code', label: 'Dept Code', required: true },
            { name: 'name', label: 'Department Name', required: true },
            { name: 'branch_name', label: 'Branch' },
            { name: 'head_name', label: 'Head of Department' },
            { name: 'floor', label: 'Floor / Wing' },
            { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'] }
          ]}
        />
      )}

      {tab === 'users' && (
        <ResourceCrudPanel
          resource="users"
          title="User Management"
          addLabel="Add User"
          onToast={onToast}
          defaults={{ status: 'Active', branch_name: 'Main Campus', role_name: 'Receptionist' }}
          columns={[
            { key: 'username', label: 'Username' },
            { key: 'full_name', label: 'Full Name' },
            { key: 'role_name', label: 'Role', render: (r) => <StatusBadge value={r.role_name} /> },
            { key: 'department_name', label: 'Department' },
            { key: 'email', label: 'Email' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'username', label: 'Username', required: true },
            { name: 'full_name', label: 'Full Name', required: true },
            { name: 'role_name', label: 'Assigned Role', type: 'select', required: true, options: roles.map((r) => r.name) },
            { name: 'branch_name', label: 'Branch' },
            { name: 'department_name', label: 'Department' },
            { name: 'email', label: 'Email' },
            { name: 'phone', label: 'Phone' },
            { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Suspended'] }
          ]}
        />
      )}

      {tab === 'roles' && (
        <div className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={18} /> Role & Permission Access Matrix
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {roles.map((r) => {
              let perms = [];
              try { perms = JSON.parse(r.permissions_json || '[]'); } catch { perms = []; }
              return (
                <div key={r.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div>
                      <strong>{r.name}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.description}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {PERM_LIST.map((p) => {
                      const active = perms.includes(p);
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => toggleRolePermission(r, p)}
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                        >
                          {p}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'staff' && (
        <ResourceCrudPanel
          resource="staff"
          title="Staff Directory"
          addLabel="Add Staff"
          onToast={onToast}
          defaults={{ status: 'Active', branch_name: 'Main Campus' }}
          columns={[
            { key: 'emp_code', label: 'Emp Code' },
            { key: 'full_name', label: 'Name' },
            { key: 'role_title', label: 'Designation' },
            { key: 'department_name', label: 'Department' },
            { key: 'phone', label: 'Phone' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'full_name', label: 'Full Name', required: true },
            { name: 'role_title', label: 'Role / Designation', required: true },
            { name: 'department_name', label: 'Department' },
            { name: 'branch_name', label: 'Branch' },
            { name: 'phone', label: 'Phone' },
            { name: 'email', label: 'Email' },
            { name: 'join_date', label: 'Join Date', type: 'date' },
            { name: 'basic_salary', label: 'Basic Salary', type: 'number' },
            { name: 'hra', label: 'HRA', type: 'number' },
            { name: 'allowances', label: 'Allowances', type: 'number' },
            { name: 'deductions', label: 'Deductions', type: 'number' },
            { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'] }
          ]}
        />
      )}

      {tab === 'attendance' && (
        <ResourceCrudPanel
          resource="attendance"
          title="Employee Attendance Log"
          addLabel="Mark Attendance"
          onToast={onToast}
          defaults={{ att_date: new Date().toISOString().slice(0, 10), status: 'Present' }}
          columns={[
            { key: 'att_date', label: 'Date' },
            { key: 'staff_name', label: 'Employee' },
            { key: 'check_in', label: 'Check In' },
            { key: 'check_out', label: 'Check Out' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
            { key: 'notes', label: 'Notes' }
          ]}
          fields={[
            { name: 'staff_name', label: 'Employee Name', required: true },
            { name: 'att_date', label: 'Date', type: 'date', required: true },
            { name: 'check_in', label: 'Check In (HH:MM)' },
            { name: 'check_out', label: 'Check Out (HH:MM)' },
            { name: 'status', label: 'Status', type: 'select', options: ['Present', 'Absent', 'Half Day', 'On Leave'] },
            { name: 'notes', label: 'Remarks', full: true }
          ]}
        />
      )}

      {tab === 'shifts' && (
        <ResourceCrudPanel
          resource="shifts"
          title="Shift Roster & Management"
          addLabel="Assign Shift"
          onToast={onToast}
          defaults={{ shift_date: new Date().toISOString().slice(0, 10), shift_name: 'Morning Shift', status: 'Scheduled' }}
          columns={[
            { key: 'shift_date', label: 'Date' },
            { key: 'staff_name', label: 'Employee' },
            { key: 'department_name', label: 'Department' },
            { key: 'shift_name', label: 'Shift' },
            { key: 'start_time', label: 'Start' },
            { key: 'end_time', label: 'End' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
          ]}
          fields={[
            { name: 'staff_name', label: 'Employee Name', required: true },
            { name: 'department_name', label: 'Department' },
            { name: 'shift_name', label: 'Shift Name', type: 'select', required: true, options: ['Morning Shift', 'Evening Shift', 'Night Shift', 'Rotational'] },
            { name: 'shift_date', label: 'Shift Date', type: 'date' },
            { name: 'start_time', label: 'Start Time', placeholder: '08:00' },
            { name: 'end_time', label: 'End Time', placeholder: '16:00' },
            { name: 'status', label: 'Status', type: 'select', options: ['Scheduled', 'Active', 'Completed'] }
          ]}
        />
      )}

      {tab === 'audit' && (
        <ResourceCrudPanel
          resource="audit_logs"
          title="System Audit Logs"
          onToast={onToast}
          allowCreate={false}
          allowEdit={false}
          allowDelete={false}
          columns={[
            { key: 'created_at', label: 'Timestamp' },
            { key: 'actor_name', label: 'Actor' },
            { key: 'actor_role', label: 'Role' },
            { key: 'module', label: 'Module' },
            { key: 'action', label: 'Action', render: (r) => <StatusBadge value={r.action} /> },
            { key: 'entity_id', label: 'Entity ID' },
            { key: 'details', label: 'Details' }
          ]}
        />
      )}
    </div>
  );
}
