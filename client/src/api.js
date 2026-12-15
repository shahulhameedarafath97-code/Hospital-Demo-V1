const BASE = '/api/v1';

let currentActor = { name: 'Dr. Arvind Mehta', role: 'Super Admin' };

export function setApiActor(actor) {
  currentActor = actor;
}

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Actor-Name': currentActor.name,
      'X-Actor-Role': currentActor.role,
      ...(options.headers || {})
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  list: (resource, params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    return request(`/resources/${resource}${qs ? `?${qs}` : ''}`);
  },
  create: (resource, body) => request(`/resources/${resource}`, { method: 'POST', body: JSON.stringify(body) }),
  update: (resource, id, body) => request(`/resources/${resource}/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  remove: (resource, id) => request(`/resources/${resource}/${id}`, { method: 'DELETE' }),
  getWorkflow: (path) => request(`/workflows${path}`),
  postWorkflow: (path, body) => request(`/workflows${path}`, { method: 'POST', body: JSON.stringify(body) }),
  aiConfig: () => request('/ai/config'),
  saveAiConfig: (body) => request('/ai/config', { method: 'POST', body: JSON.stringify(body) }),
  testAi: () => request('/ai/test', { method: 'POST', body: '{}' }),
  aiHistory: () => request('/ai/history'),
  clearAiHistory: () => request('/ai/history', { method: 'DELETE' }),
  aiChat: (body) => request('/ai/chat', { method: 'POST', body: JSON.stringify(body) })
};

export function formatCurrency(val) {
  const n = Number(val || 0);
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}
