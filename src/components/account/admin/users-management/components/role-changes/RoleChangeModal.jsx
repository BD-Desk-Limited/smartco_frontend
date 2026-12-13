'use client';
import React from 'react';
import { FaTimes } from 'react-icons/fa';
import { getAllBranchesByCompanyId } from '@/services/branchServices';
import {
  getAllTeamsByCompanyID,
  requestRoleChangeService,
} from '@/services/usersServices';

/*
  Ask for a user's role to change (a promotion or demotion). Two admins with the Users permission
  sign it: you are the first, a second admin signs on the Role changes page. The super admin's
  request is applied at once.
*/
export const ROLE_TEXT = {
  seller: 'Staff',
  manager: 'Manager',
  admin: 'Admin',
};
const ORDER = ['seller', 'manager', 'admin'];

const input =
  'h-9 rounded-md border border-gray-300 px-2 text-sm bg-white text-text-black';

const RoleChangeModal = ({ user, isSuperAdmin, onClose, onDone }) => {
  const current = user?.role;
  const [role, setRole] = React.useState('');
  const [branches, setBranches] = React.useState(
    (user?.branch || []).map((b) => String(b?._id ?? b))
  );
  const [team, setTeam] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [lists, setLists] = React.useState({ branches: [], teams: [] });
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let live = true;
    Promise.all([getAllBranchesByCompanyId(), getAllTeamsByCompanyID()]).then(
      ([b, t]) => {
        if (!live) return;
        setLists({ branches: b.data || [], teams: t.data || [] });
        if (b.error) setError(b.error);
      }
    );
    return () => {
      live = false;
    };
  }, []);

  const toggle = (id) =>
    setBranches((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
    );

  const needsBranch = role === 'seller' || role === 'manager';
  const ready =
    role &&
    reason.trim() &&
    (needsBranch ? branches.length > 0 : team.trim().length > 0);
  const up = ORDER.indexOf(role) > ORDER.indexOf(current);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await requestRoleChangeService({
      userId: user._id,
      role,
      ...(needsBranch ? { branches } : { team: team.trim() }),
      reason: reason.trim(),
    });
    setBusy(false);
    if (r.error) return setError(r.error);
    onDone(r.message, r.data);
  };

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 z-[80] flex items-center justify-center p-3"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Change role"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 flex flex-col gap-3 text-sm text-text-black"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-bold text-base">Change role</h2>
            <p className="text-text-gray">
              {user?.fullName} is {ROLE_TEXT[current]?.toLowerCase()} now.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-full hover:bg-gray-100"
          >
            <FaTimes />
          </button>
        </div>

        <p className="rounded-lg bg-gray-50 border px-3 py-2 text-xs text-text-gray">
          {isSuperAdmin
            ? 'As the super admin, your signature is enough: the change is made at once.'
            : 'You sign it first. It changes once a second admin with the Users permission signs it on the Role changes page.'}{' '}
          They are signed out everywhere when it changes. Moving between staff
          (till PIN) and manager or admin (password) emails them new sign-in
          details. Permissions the new role cannot hold are taken away.
        </p>

        <div className="flex flex-col gap-1">
          <span className="text-xs text-text-gray">New role</span>
          <div className="flex flex-wrap gap-2">
            {ORDER.filter((r) => r !== current).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={role === r}
                onClick={() => setRole(r)}
                className={`h-9 px-4 rounded-md border-2 font-semibold ${role === r ? 'bg-brand-green text-white border-brand-green' : 'border-gray-300'}`}
              >
                {ROLE_TEXT[r]}
              </button>
            ))}
          </div>
          {role && (
            <span className="text-xs text-text-gray">
              {up ? 'A promotion' : 'A demotion'}: {ROLE_TEXT[current]} to{' '}
              {ROLE_TEXT[role]}.
            </span>
          )}
        </div>

        {needsBranch && (
          <fieldset className="flex flex-col gap-1">
            <legend className="text-xs text-text-gray">
              Branches they work at
            </legend>
            <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
              {lists.branches.map((b) => (
                <label
                  key={b._id}
                  className="flex items-center gap-1.5 rounded-md border px-2 py-1 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={branches.includes(String(b._id))}
                    onChange={() => toggle(String(b._id))}
                  />
                  <span className="capitalize">{b.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {role === 'admin' && (
          <label className="flex flex-col text-xs text-text-gray">
            Team or department
            <input
              list="role-change-teams"
              value={team}
              maxLength={60}
              onChange={(e) => setTeam(e.target.value)}
              placeholder="Pick one or type a new team"
              className={input}
            />
            <datalist id="role-change-teams">
              {lists.teams.map((t) => (
                <option key={t._id} value={t.name} />
              ))}
            </datalist>
          </label>
        )}

        <label className="flex flex-col text-xs text-text-gray">
          Why (it shows to the admin who signs, and in the activity log)
          <textarea
            value={reason}
            maxLength={300}
            rows={2}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Promoted to lead the Ikeja branch"
            className="rounded-md border border-gray-300 p-2 text-sm text-text-black"
          />
        </label>

        {error && (
          <p role="alert" className="text-red-600">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy || !ready}
            className="h-9 px-4 rounded-md bg-brand-green text-white font-semibold disabled:opacity-50"
          >
            {isSuperAdmin ? 'Change role' : 'Sign and ask'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3 rounded-md border border-gray-300 hover:bg-gray-50"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

export default RoleChangeModal;
