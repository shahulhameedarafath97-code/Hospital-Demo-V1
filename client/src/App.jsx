import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard, Users, Calendar, Stethoscope, ClipboardPlus, Bed, Siren, Pill,
  FlaskConical, Scan, CreditCard, Scissors, HeartHandshake, Shield, Briefcase,
  Package, BarChart3, Truck, Droplet, Utensils, Sparkles, Wrench, Archive,
  UserCheck, Video, MessageSquare, Menu, Bot
} from 'lucide-react';
import { setApiActor } from './api';
import { AiChatbot } from './components/AiChatbot';
import { AdminWorkspace } from './modules/AdminWorkspace';
import { PatientsWorkspace } from './modules/PatientsWorkspace';
import { AppointmentsWorkspace, DoctorsWorkspace } from './modules/AppointmentsDoctorsWorkspace';
import { OpdWorkspace, IpdWorkspace, EmergencyWorkspace } from './modules/OpdIpdEmergencyWorkspace';
import { PharmacyWorkspace, LabWorkspace, RadiologyWorkspace, OtWorkspace, NursingWorkspace } from './modules/ClinicalSupportWorkspaces';
import { BillingWorkspace, InsuranceWorkspace, HrPayrollWorkspace, InventoryWorkspace } from './modules/FinanceHrInventoryWorkspaces';
import { ReportsWorkspace, ServicesWorkspace, PatientPortalWorkspace, TelemedicineWorkspace, CommunicationWorkspace } from './modules/AnalyticsAndServicesWorkspaces';

const MODULES = [
  { id: 'admin', code: 'A', label: 'Administration', group: 'Governance & Core', icon: LayoutDashboard },
  { id: 'patients', code: 'B', label: 'Patient Management', group: 'Governance & Core', icon: Users },
  { id: 'appointments', code: 'C', label: 'Appointments & Queue', group: 'Governance & Core', icon: Calendar },
  { id: 'doctors', code: 'D', label: 'Doctor Management', group: 'Governance & Core', icon: Stethoscope },

  { id: 'opd', code: 'E', label: 'OPD Outpatient', group: 'Clinical Care', icon: ClipboardPlus },
  { id: 'ipd', code: 'F', label: 'IPD & Bed Map', group: 'Clinical Care', icon: Bed },
  { id: 'emergency', code: 'G', label: 'Emergency & Triage', group: 'Clinical Care', icon: Siren },
  { id: 'ot', code: 'L', label: 'Operation Theatre', group: 'Clinical Care', icon: Scissors },
  { id: 'nursing', code: 'M', label: 'Nursing & MAR', group: 'Clinical Care', icon: HeartHandshake },

  { id: 'pharmacy', code: 'H', label: 'Pharmacy', group: 'Diagnostics & Pharmacy', icon: Pill },
  { id: 'lab', code: 'I', label: 'Laboratory (LIS)', group: 'Diagnostics & Pharmacy', icon: FlaskConical },
  { id: 'radiology', code: 'J', label: 'Radiology & PACS', group: 'Diagnostics & Pharmacy', icon: Scan },

  { id: 'billing', code: 'K', label: 'Billing & Finance', group: 'Finance, HR & Supply', icon: CreditCard },
  { id: 'insurance', code: 'N', label: 'Insurance & TPA', group: 'Finance, HR & Supply', icon: Shield },
  { id: 'hr', code: 'O', label: 'HR & Payroll', group: 'Finance, HR & Supply', icon: Briefcase },
  { id: 'inventory', code: 'P', label: 'Inventory & Procurement', group: 'Finance, HR & Supply', icon: Package },
  { id: 'reports', code: 'Q', label: 'Reports & Analytics', group: 'Finance, HR & Supply', icon: BarChart3 },

  { id: 'ambulance', code: 'R', label: 'Ambulance', group: 'Hospital Services (R-Z)', icon: Truck },
  { id: 'blood', code: 'S', label: 'Blood Bank', group: 'Hospital Services (R-Z)', icon: Droplet },
  { id: 'dietary', code: 'T', label: 'Dietary & Kitchen', group: 'Hospital Services (R-Z)', icon: Utensils },
  { id: 'housekeeping', code: 'U', label: 'Housekeeping', group: 'Hospital Services (R-Z)', icon: Sparkles },
  { id: 'maintenance', code: 'V', label: 'Maintenance', group: 'Hospital Services (R-Z)', icon: Wrench },
  { id: 'mortuary', code: 'W', label: 'Mortuary', group: 'Hospital Services (R-Z)', icon: Archive },
  { id: 'portal', code: 'X', label: 'Patient Portal', group: 'Hospital Services (R-Z)', icon: UserCheck },
  { id: 'telemedicine', code: 'Y', label: 'Telemedicine', group: 'Hospital Services (R-Z)', icon: Video },
  { id: 'communication', code: 'Z', label: 'Communication', group: 'Hospital Services (R-Z)', icon: MessageSquare }
];

const ACTORS = [
  { name: 'Dr. Arvind Mehta', role: 'Super Admin' },
  { name: 'Dr. Vikram Sethi', role: 'Doctor' },
  { name: 'Kavita Menon', role: 'Nurse' },
  { name: 'Ritu Verma', role: 'Receptionist' },
  { name: 'Rajesh Tiwari', role: 'Pharmacist' },
  { name: 'Pooja Kulkarni', role: 'Lab Technician' },
  { name: 'Amitabh Sen', role: 'Accountant' },
  { name: 'Aarav Sharma', role: 'Patient' }
];

export default function App() {
  const [activeModule, setActiveModule] = useState('admin');
  const [navQuery, setNavQuery] = useState('');
  const [actorIdx, setActorIdx] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const pushToast = (message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  };

  const handleActorChange = (idx) => {
    const i = Number(idx);
    setActorIdx(i);
    setApiActor(ACTORS[i]);
    pushToast(`Switched active session to ${ACTORS[i].name} (${ACTORS[i].role})`);
    if (ACTORS[i].role === 'Patient') setActiveModule('portal');
  };

  const groupedNav = useMemo(() => {
    const q = navQuery.toLowerCase().trim();
    const filtered = q
      ? MODULES.filter((m) => m.label.toLowerCase().includes(q) || m.code.toLowerCase() === q)
      : MODULES;
    const groups = {};
    for (const m of filtered) {
      if (!groups[m.group]) groups[m.group] = [];
      groups[m.group].push(m);
    }
    return Object.entries(groups);
  }, [navQuery]);

  const renderWorkspace = () => {
    switch (activeModule) {
      case 'admin': return <AdminWorkspace onToast={pushToast} onNavigate={setActiveModule} />;
      case 'patients': return <PatientsWorkspace onToast={pushToast} />;
      case 'appointments': return <AppointmentsWorkspace onToast={pushToast} />;
      case 'doctors': return <DoctorsWorkspace onToast={pushToast} />;
      case 'opd': return <OpdWorkspace onToast={pushToast} />;
      case 'ipd': return <IpdWorkspace onToast={pushToast} />;
      case 'emergency': return <EmergencyWorkspace onToast={pushToast} />;
      case 'pharmacy': return <PharmacyWorkspace onToast={pushToast} />;
      case 'lab': return <LabWorkspace onToast={pushToast} />;
      case 'radiology': return <RadiologyWorkspace onToast={pushToast} />;
      case 'billing': return <BillingWorkspace onToast={pushToast} />;
      case 'ot': return <OtWorkspace onToast={pushToast} />;
      case 'nursing': return <NursingWorkspace onToast={pushToast} />;
      case 'insurance': return <InsuranceWorkspace onToast={pushToast} />;
      case 'hr': return <HrPayrollWorkspace onToast={pushToast} />;
      case 'inventory': return <InventoryWorkspace onToast={pushToast} />;
      case 'reports': return <ReportsWorkspace onToast={pushToast} />;
      case 'ambulance':
      case 'blood':
      case 'dietary':
      case 'housekeeping':
      case 'maintenance':
      case 'mortuary':
        return <ServicesWorkspace onToast={pushToast} initialTab={activeModule} />;
      case 'portal': return <PatientPortalWorkspace onToast={pushToast} />;
      case 'telemedicine': return <TelemedicineWorkspace onToast={pushToast} />;
      case 'communication': return <CommunicationWorkspace onToast={pushToast} />;
      default: return <AdminWorkspace onToast={pushToast} onNavigate={setActiveModule} />;
    }
  };

  const currentMod = MODULES.find((m) => m.id === activeModule);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">H+</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, color: '#fff' }}>Aurelia HMS</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>Enterprise Suite (A–Z)</div>
          </div>
        </div>

        <div className="sidebar-search">
          <input
            value={navQuery}
            onChange={(e) => setNavQuery(e.target.value)}
            placeholder="Filter modules A–Z..."
          />
        </div>

        <nav className="sidebar-nav">
          {groupedNav.map(([groupName, items]) => (
            <div key={groupName}>
              <div className="nav-group-label">{groupName}</div>
              {items.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`nav-item ${activeModule === m.id ? 'active' : ''}`}
                    onClick={() => {
                      setActiveModule(m.id);
                      setMobileMenu(false);
                    }}
                  >
                    <span className="nav-code">{m.code}</span>
                    <Icon size={15} />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="btn btn-secondary btn-sm no-print" onClick={() => setMobileMenu((v) => !v)}>
              <Menu size={16} />
            </button>
            <span className="badge badge-info">Module {currentMod?.code}</span>
            <strong style={{ fontSize: 14 }}>{currentMod?.label}</strong>
          </div>

          <div className="topbar-right">
            <button type="button" className="btn btn-primary btn-sm no-print" onClick={() => setAiOpen((v) => !v)}>
              <Bot size={15} /> AI Assistant
            </button>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Active Role:</span>
            <select
              className="select"
              style={{ width: 220, padding: '5px 8px' }}
              value={actorIdx}
              onChange={(e) => handleActorChange(e.target.value)}
            >
              {ACTORS.map((a, idx) => (
                <option key={a.name} value={idx}>
                  {a.role} — {a.name}
                </option>
              ))}
            </select>
          </div>
        </header>

        <main className="content-body">{renderWorkspace()}</main>
      </div>

      <AiChatbot
        open={aiOpen}
        onToggle={setAiOpen}
        activeModule={activeModule}
        actorRole={ACTORS[actorIdx].role}
        onNavigate={setActiveModule}
        onToast={pushToast}
      />

      <div className="toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type === 'error' ? 'error' : ''}`}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
