import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import './UsersPage.css';

export default function UsersPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['users'], queryFn: api.getUsers });

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', username: '', password: '', role: 'operator', code: '' });
  const [formError, setFormError] = useState('');

  const createMut = useMutation({
    mutationFn: api.createUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setShowForm(false);
      setForm({ name: '', username: '', password: '', role: 'operator', code: '' });
      setFormError('');
    },
    onError: (err) => setFormError(err.error || 'تېروتنه وشوه'),
  });

  const patchMut = useMutation({
    mutationFn: ({ id, body }) => api.patchUser(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  });

  const handleCreate = (e) => {
    e.preventDefault();
    setFormError('');
    createMut.mutate(form);
  };

  const toggleActive = (user) => {
    patchMut.mutate({ id: user._id, body: { active: !user.active } });
  };

  const [resetId, setResetId] = useState(null);
  const [resetPw, setResetPw] = useState('');
  const [resetError, setResetError] = useState('');

  const resetMut = useMutation({
    mutationFn: ({ id, password }) => api.patchUser(id, { password }),
    onSuccess: () => {
      setResetId(null);
      setResetPw('');
      setResetError('');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => setResetError(err.error || 'تېروتنه وشوه'),
  });

  if (isLoading) return <div className="loading-page" dir="rtl">لوډ کیږي...</div>;

  const users = Array.isArray(data) ? data : [];

  return (
    <div className="users-page" dir="rtl" lang="ps">
      <div className="users-header">
        <h1>کارونکي</h1>
        <button className="btn-add" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'لغوه' : '+ نوی کارونکی'}
        </button>
      </div>

      {showForm && (
        <form className="user-form" onSubmit={handleCreate}>
          {formError && <div className="form-error">{formError}</div>}
          <div className="form-row">
            <div className="form-field">
              <label>نوم</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-field">
              <label>د کارونکي نوم</label>
              <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} dir="ltr" required />
            </div>
          </div>
          <div className="form-row">
            <div className="form-field">
              <label>پټنوم</label>
              <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} dir="ltr" required />
            </div>
            <div className="form-field">
              <label>کوډ</label>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} dir="ltr" required />
            </div>
          </div>
          <div className="form-row">
            <div className="form-field">
              <label>رول</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="operator">آپریټر</option>
                <option value="admin">اډمین</option>
              </select>
            </div>
            <div className="form-field">
              <button type="submit" className="btn-save" disabled={createMut.isPending}>
                {createMut.isPending ? 'صبر وکړئ...' : 'خوندي کړئ'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="users-table-wrap">
        <table className="users-table">
          <thead>
            <tr>
              <th>نوم</th>
              <th>د کارونکي نوم</th>
              <th>کوډ</th>
              <th>رول</th>
              <th>حالت</th>
              <th>عملیات</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id} className={!u.active ? 'row-disabled' : ''}>
                <td>{u.name}</td>
                <td dir="ltr">{u.username}</td>
                <td dir="ltr">{u.code}</td>
                <td>{u.role === 'admin' ? 'اډمین' : 'آپریټر'}</td>
                <td>
                  <span className={`badge ${u.active ? 'badge-active' : 'badge-inactive'}`}>
                    {u.active ? 'فعال' : 'غیر فعال'}
                  </span>
                </td>
                <td className="actions-cell">
                  <button
                    className={`btn-toggle ${u.active ? 'btn-disable' : 'btn-enable'}`}
                    onClick={() => toggleActive(u)}
                    disabled={patchMut.isPending}
                  >
                    {u.active ? 'غیر فعال' : 'فعال'}
                  </button>
                  <button className="btn-reset" onClick={() => { setResetId(u._id); setResetPw(''); setResetError(''); }}>
                    پټنوم بدلول
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {resetId && (
        <div className="modal-overlay" onClick={() => setResetId(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h2>پټنوم بدلول</h2>
            {resetError && <div className="form-error">{resetError}</div>}
            <form onSubmit={(e) => { e.preventDefault(); resetMut.mutate({ id: resetId, password: resetPw }); }}>
              <div className="form-field">
                <label>نوی پټنوم</label>
                <input type="password" value={resetPw} onChange={(e) => setResetPw(e.target.value)} dir="ltr" required />
              </div>
              <div className="modal-actions">
                <button type="submit" className="btn-save" disabled={resetMut.isPending}>
                  {resetMut.isPending ? 'صبر وکړئ...' : 'خوندي کړئ'}
                </button>
                <button type="button" className="btn-cancel" onClick={() => setResetId(null)}>لغوه</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
