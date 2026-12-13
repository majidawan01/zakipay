async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    credentials: 'same-origin',
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { status: res.status, ...data };
  return data;
}

export const api = {
  login: (body) => request('/api/auth/login', { method: 'POST', body }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  me: () => request('/api/auth/me'),
  meta: () => request('/api/meta'),
  getUsers: () => request('/api/users'),
  createUser: (body) => request('/api/users', { method: 'POST', body }),
  patchUser: (id, body) => request(`/api/users/${id}`, { method: 'PATCH', body }),
  createReceipt: (body) => request('/api/receipts', { method: 'POST', body }),
  getReceipt: (id) => request(`/api/receipts/${id}`),
  listReceipts: (params) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') qs.set(k, v);
    }
    return request(`/api/receipts?${qs}`);
  },
  getReceiptSummary: (params) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') qs.set(k, v);
    }
    return request(`/api/receipts/summary?${qs}`);
  },
  voidReceipt: (id, reason) => request(`/api/receipts/${id}/void`, { method: 'POST', body: { reason } }),
};
