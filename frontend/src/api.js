const BASE = '/api';

async function request(path, options = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method: options.method || 'GET',
    headers: options.form ? undefined : { 'Content-Type': 'application/json' },
    body: options.form || (options.body === undefined ? undefined : JSON.stringify(options.body))
  });
  let data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) throw new Error(data.error || `请求失败 (${response.status})`);
  return data;
}

export const api = {
  health: () => request('/jiankang'),
  network: () => request('/jiedian/zhuangtai'),
  syncNode: (id) => request(`/jiedian/tongbu/${id}`, { method: 'POST' }),
  ledger: () => request('/jiedian/qukuai'),
  architecture: () => request('/lian/jiegou'),
  stats: () => request('/tongji'),
  roles: () => request('/jiaose'),
  batches: (keyword = '') => request(`/shangpin${keyword ? `?batchId=${encodeURIComponent(keyword)}` : ''}`),
  createBatch: (body) => request('/shangpin', { method: 'POST', body }),
  submitEvent: (body) => request('/suyuan/shijian', { method: 'POST', body }),
  trace: (batchId) => request(`/suyuan/${encodeURIComponent(batchId)}`),
  documents: () => request('/danzheng'),
  uploadDocument: (form) => request('/danzheng/shangchuan', { method: 'POST', form }),
  verifyDocument: (form) => request('/danzheng/heyan', { method: 'POST', form })
};

export function shortHash(value, head = 10, tail = 6) {
  const text = String(value || '');
  return text.length > head + tail + 3 ? `${text.slice(0, head)}…${text.slice(-tail)}` : text;
}

export function formatTime(value) {
  const time = Number(value);
  if (!Number.isFinite(time) || time <= 0) return '—';
  const d = new Date(time);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
