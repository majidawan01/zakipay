import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/useToast';
import Icon from '../components/Icon';
import ps from '../i18n/ps';
import './UsersPage.css';

const EMPTY = { name: '', username: '', password: '', code: '', role: 'operator' };
const t = ps.users;

export default function UsersPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user: me } = useAuth();
  const { data, isLoading, isError } = useQuery({ queryKey: ['users'], queryFn: api.getUsers });

  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [resetUser, setResetUser] = useState(null);
  const [resetPw, setResetPw] = useState('');
  const [resetError, setResetError] = useState('');

  const errorText = (err) => err?.error || (err?.status ? ps.common.error : ps.common.networkError);

  const createMut = useMutation({
    mutationFn: (body) => api.createUser(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setForm(EMPTY);
      setFormError('');
      toast.success(ps.toast.userCreated);
    },
    onError: (err) => {
      setFormError(errorText(err));
      toast.error(errorText(err));
    },
  });

  const activeMut = useMutation({
    mutationFn: ({ id, active }) => api.patchUser(id, { active }),
    onSuccess: (_data, { active }) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(active ? ps.toast.userEnabled : ps.toast.userDisabled);
    },
    onError: (err) => toast.error(errorText(err)),
  });

  const resetMut = useMutation({
    mutationFn: ({ id, password }) => api.patchUser(id, { password }),
    onSuccess: () => {
      setResetUser(null);
      setResetPw('');
      setResetError('');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(ps.toast.passwordReset);
    },
    onError: (err) => {
      setResetError(errorText(err));
      toast.error(errorText(err));
    },
  });

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const isMe = (u) => String(u._id) === String(me?.id);
  const users = Array.isArray(data) ? data : [];

  return (
    <div className="page users-page" dir="rtl" lang="ps">
      <div className="page-header">
        <div className="page-header-text">
          <h1 className="page-title">{ps.pages.users.title}</h1>
          <p className="page-description">{ps.pages.users.description}</p>
        </div>
      </div>

      <section className="card users-card" aria-labelledby="users-card-title">
        <div className="card-header">
          <span className="card-header-icon"><Icon name="users" /></span>
          <div>
            <h2 id="users-card-title" className="card-title">{t.addTitle}</h2>
          </div>
        </div>

        <form
          className="add-user-row"
          onSubmit={(e) => { e.preventDefault(); setFormError(''); createMut.mutate(form); }}
        >
          <div className="ui-field">
            <label className="field-label-ui" htmlFor="nu-name">{t.name}</label>
            <input id="nu-name" className="input" value={form.name} onChange={set('name')} required minLength={2} maxLength={100} />
          </div>
          <div className="ui-field">
            <label className="field-label-ui" htmlFor="nu-username">{t.username}</label>
            <input id="nu-username" className="input" value={form.username} onChange={set('username')} dir="ltr" required autoComplete="off" />
          </div>
          <div className="ui-field">
            <label className="field-label-ui" htmlFor="nu-password">{t.password}</label>
            <input id="nu-password" className="input" type="password" value={form.password} onChange={set('password')} dir="ltr" required minLength={6} autoComplete="new-password" />
          </div>
          <div className="ui-field field-code">
            <label className="field-label-ui" htmlFor="nu-code">{t.code}</label>
            <input id="nu-code" className="input" value={form.code} onChange={set('code')} dir="ltr" required maxLength={10} />
          </div>
          <div className="ui-field field-role">
            <label className="field-label-ui" htmlFor="nu-role">{t.role}</label>
            <select id="nu-role" className="select" value={form.role} onChange={set('role')}>
              <option value="operator">{ps.user.roles.operator}</option>
              <option value="admin">{ps.user.roles.admin}</option>
            </select>
          </div>
          <div className="add-user-submit">
            <button type="submit" className="ui-btn ui-btn-primary" disabled={createMut.isPending}>
              <Icon name="plus" size={18} />
              <span>{createMut.isPending ? ps.common.wait : t.add.replace('+ ', '')}</span>
            </button>
          </div>
        </form>
        {formError && <div className="alert alert-error add-user-error" role="alert"><Icon name="alert" size={18} /><span>{formError}</span></div>}

        <div className="users-table-area">
          {isLoading && <div className="loading-state">{ps.common.loading}</div>}
          {isError && <div className="alert alert-error">{ps.common.networkError}</div>}
          {users.length > 0 && (
            <div className="table-wrap">
              <table className="data-table stack-table users-table">
                <thead>
                  <tr>
                    <th>{t.name}</th>
                    <th>{t.username}</th>
                    <th>{t.code}</th>
                    <th>{t.role}</th>
                    <th>{t.status}</th>
                    <th className="col-actions">{t.actions}</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const self = isMe(u);
                    return (
                      <tr key={u._id} className={u.active ? '' : 'row-inactive'}>
                        <td data-label={t.name} className="cell-name">
                          <span className="user-name">{u.name}</span>
                          {self && <span className="pill pill-neutral you-pill">{t.you}</span>}
                        </td>
                        <td data-label={t.username}><span className="ltr">{u.username}</span></td>
                        <td data-label={t.code}><span className="ltr code-chip">{u.code}</span></td>
                        <td data-label={t.role}>{ps.user.roles[u.role] || u.role}</td>
                        <td data-label={t.status}>
                          <span className="status-cell">
                            <button
                              type="button"
                              role="switch"
                              className="switch"
                              aria-checked={u.active}
                              aria-label={`${u.name}: ${u.active ? t.active : t.inactive}`}
                              title={self ? t.cannotDisableSelf : undefined}
                              disabled={(self && u.active) || activeMut.isPending}
                              onClick={() => activeMut.mutate({ id: u._id, active: !u.active })}
                              data-testid={`switch-${u.username}`}
                            />
                            <span className={u.active ? 'status-on' : 'status-off'}>{u.active ? t.active : t.inactive}</span>
                          </span>
                        </td>
                        <td data-label={t.actions} className="col-actions">
                          <button
                            type="button"
                            className="ui-btn ui-btn-secondary reset-btn"
                            onClick={() => { setResetUser(u); setResetPw(''); setResetError(''); }}
                          >
                            <Icon name="key" size={18} />
                            <span>{t.resetPassword}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {resetUser && (
        <div className="modal-backdrop" onClick={() => !resetMut.isPending && setResetUser(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="reset-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="reset-title" className="modal-title">{t.resetPassword}</h2>
            <p className="modal-text">{resetUser.name} (<span className="ltr">{resetUser.username}</span>)</p>
            {resetError && <div className="alert alert-error" role="alert"><Icon name="alert" size={18} /><span>{resetError}</span></div>}
            <form onSubmit={(e) => { e.preventDefault(); resetMut.mutate({ id: resetUser._id, password: resetPw }); }}>
              <div className="ui-field reset-field">
                <label className="field-label-ui" htmlFor="reset-pw">{t.newPassword}</label>
                <input id="reset-pw" className="input" type="password" value={resetPw} onChange={(e) => setResetPw(e.target.value)} dir="ltr" required minLength={6} autoComplete="new-password" autoFocus />
              </div>
              <div className="modal-actions">
                <button type="submit" className="ui-btn ui-btn-primary" disabled={resetMut.isPending}>
                  {resetMut.isPending ? ps.common.wait : ps.common.save}
                </button>
                <button type="button" className="ui-btn ui-btn-secondary" onClick={() => setResetUser(null)} disabled={resetMut.isPending}>
                  {ps.common.cancel}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
