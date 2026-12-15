import React, { useEffect, useMemo, useState } from 'react';
import { Search, Plus, Edit2, Trash2, X, Printer } from 'lucide-react';
import { api } from '../api';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, sub, icon: Icon, tone = 'primary' }) {
  const toneStyles = {
    primary: { background: '#ccfbf1', color: '#0f766e' },
    danger: { background: '#fee2e2', color: '#dc2626' },
    warning: { background: '#fef3c7', color: '#d97706' },
    info: { background: '#dbeafe', color: '#2563eb' },
    success: { background: '#dcfce7', color: '#16a34a' }
  };
  return (
    <div className="stat-card">
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
      {Icon && (
        <div className="stat-icon" style={toneStyles[tone] || toneStyles.primary}>
          <Icon size={20} />
        </div>
      )}
    </div>
  );
}

export function StatusBadge({ value }) {
  const v = String(value || '').toLowerCase();
  let cls = 'badge-neutral';
  if (/(active|paid|available|approved|completed|clean|settled|delivered|given|eligible|present|processed|reported|resolved)/.test(v)) {
    cls = 'badge-success';
  } else if (/(waiting|pending|partial|cleaning|processing|scheduled|preparing|ordered|en route|in review|in progress|orange|yellow|medium)/.test(v)) {
    cls = 'badge-warning';
  } else if (/(cancel|occupied|emergency|critical|red|dirty|expired|rejected|absent|severe|refund|high|unpaid)/.test(v)) {
    cls = 'badge-danger';
  } else if (/(admitted|consultation|dispatched|cashless|collected|in chamber|online)/.test(v)) {
    cls = 'badge-info';
  }
  return <span className={`badge ${cls}`}>{value || '—'}</span>;
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="tabs">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`tab-btn ${active === t.id ? 'active' : ''}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {t.count !== undefined ? ` (${t.count})` : ''}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, title, onClose, children, footer, large = false }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={`modal-card ${large ? 'modal-lg' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function DataTable({ columns, rows = [], searchPlaceholder = 'Search...', extraToolbar, emptyText = 'No records found.' }) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!query.trim()) return rows;
    const q = query.toLowerCase();
    return rows.filter((r) =>
      Object.values(r).some((val) => val !== null && val !== undefined && String(val).toLowerCase().includes(q))
    );
  }, [rows, query]);

  return (
    <div>
      <div className="table-toolbar">
        <div className="search-box">
          <Search size={15} />
          <input
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
          />
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {extraToolbar}
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key || c.label}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={columns.length} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                  {emptyText}
                </td>
              </tr>
            ) : (
              filtered.map((row, idx) => (
                <tr key={row.id ?? idx}>
                  {columns.map((c) => (
                    <td key={c.key || c.label}>
                      {c.render ? c.render(row) : (row[c.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DynamicFormFields({ fields, form, setForm }) {
  const update = (name, val) => setForm((prev) => ({ ...prev, [name]: val }));
  return (
    <div className="form-grid">
      {fields.map((f) => (
        <div key={f.name} className="form-field" style={f.full ? { gridColumn: '1 / -1' } : undefined}>
          <label>
            {f.label}
            {f.required ? ' *' : ''}
          </label>
          {f.type === 'select' ? (
            <select
              className="select"
              value={form[f.name] ?? ''}
              onChange={(e) => update(f.name, e.target.value)}
            >
              <option value="">Select {f.label}...</option>
              {(f.options || []).map((opt) => {
                const val = typeof opt === 'object' ? opt.value : opt;
                const lbl = typeof opt === 'object' ? opt.label : opt;
                return (
                  <option key={val} value={val}>
                    {lbl}
                  </option>
                );
              })}
            </select>
          ) : f.type === 'textarea' ? (
            <textarea
              className="textarea"
              rows={f.rows || 3}
              value={form[f.name] ?? ''}
              onChange={(e) => update(f.name, e.target.value)}
              placeholder={f.placeholder || ''}
            />
          ) : (
            <input
              className="input"
              type={f.type || 'text'}
              value={form[f.name] ?? ''}
              onChange={(e) => update(f.name, e.target.value)}
              placeholder={f.placeholder || ''}
            />
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * Reusable CRUD Panel backed by /api/v1/resources/:resource
 */
export function ResourceCrudPanel({
  resource,
  title,
  addLabel = 'Add Record',
  columns,
  fields,
  defaults = {},
  onToast,
  extraRowActions,
  extraToolbar,
  allowCreate = true,
  allowEdit = true,
  allowDelete = true,
  onAfterChange
}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [form, setForm] = useState(defaults);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.list(resource);
      setRows(data);
    } catch (err) {
      onToast?.(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [resource]);

  const openCreate = () => {
    setEditingRow(null);
    setForm({ ...defaults });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditingRow(row);
    setForm({ ...row });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingRow) {
        await api.update(resource, editingRow.id, form);
        onToast?.('Record updated');
      } else {
        await api.create(resource, form);
        onToast?.('Record created');
      }
      setModalOpen(false);
      await load();
      onAfterChange?.();
    } catch (err) {
      onToast?.(err.message, 'error');
    }
  };

  const handleDelete = async (row) => {
    if (!window.confirm('Delete this record?')) return;
    try {
      await api.remove(resource, row.id);
      onToast?.('Record deleted');
      await load();
      onAfterChange?.();
    } catch (err) {
      onToast?.(err.message, 'error');
    }
  };

  const fullCols = [
    ...columns,
    ...(allowEdit || allowDelete || extraRowActions
      ? [
          {
            key: '__actions',
            label: 'Actions',
            render: (row) => (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {extraRowActions?.(row, load)}
                {allowEdit && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(row)}>
                    <Edit2 size={13} />
                  </button>
                )}
                {allowDelete && (
                  <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => handleDelete(row)}>
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            )
          }
        ]
      : [])
  ];

  return (
    <div className="card">
      {title && <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>{title}</h3>}
      {loading ? (
        <div style={{ padding: 24, color: 'var(--text-muted)' }}>Loading...</div>
      ) : (
        <DataTable
          columns={fullCols}
          rows={rows}
          extraToolbar={
            <>
              {extraToolbar}
              {allowCreate && (
                <button type="button" className="btn btn-primary" onClick={openCreate}>
                  <Plus size={15} /> {addLabel}
                </button>
              )}
            </>
          }
        />
      )}

      <Modal
        open={modalOpen}
        title={editingRow ? `Edit ${title || 'Record'}` : addLabel}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="crud-modal-form" className="btn btn-primary">
              Save
            </button>
          </>
        }
      >
        <form id="crud-modal-form" onSubmit={handleSave}>
          <DynamicFormFields fields={fields} form={form} setForm={setForm} />
        </form>
      </Modal>
    </div>
  );
}

export function PrintButton({ label = 'Print' }) {
  return (
    <button type="button" className="btn btn-secondary no-print" onClick={() => window.print()}>
      <Printer size={15} /> {label}
    </button>
  );
}
