'use client';
import React from 'react';
import Link from 'next/link';
import Spinner from '@/components/account/common/Spinner';
import { getAllUsersByCompanyId } from '@/services/usersServices';
import { formatDay } from '../permissions/permissionText';
import { ROLE_TEXT } from '../role-changes/RoleChangeModal';

/*
  Users who are gone.
    Deleted   they can be brought back: create a user with their email or staff ID and choose
              "Bring back the old account".
    Archived  their email or staff ID went to a new user. Kept only so their past activity still
              shows under their name; they cannot sign in or come back.
*/
const TABS = [
  ['deleted', 'Deleted'],
  ['archived', 'Archived'],
];

const PastUsers = () => {
  const [tab, setTab] = React.useState('deleted');
  const [lists, setLists] = React.useState({});
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    let live = true;
    getAllUsersByCompanyId(tab).then((r) => {
      if (!live) return;
      if (r.error) setError(r.error);
      else {
        setError('');
        setLists((l) => ({ ...l, [tab]: r.data || [] }));
      }
    });
    return () => {
      live = false;
    };
  }, [tab]);

  const rows = lists[tab];
  const archived = tab === 'archived';

  return (
    <div className="flex flex-col gap-3 text-sm text-text-black">
      <div className="flex flex-wrap gap-1">
        {TABS.map(([key, text]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 rounded-md text-sm ${tab === key ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
          >
            {text}
          </button>
        ))}
      </div>
      <p className="text-text-gray">
        {archived
          ? 'Their email or staff ID was given to a new user, so these accounts can no longer sign in or come back. They are kept so their past sales, counts and approvals still show under their name.'
          : 'Deleted users can come back. Create a user with the same email or staff ID and you will be asked whether to bring the old account back as it was, or create a new user (the old account is then archived).'}
      </p>
      {error && (
        <p role="alert" className="text-red-600">
          {error}
        </p>
      )}
      {!rows && !error ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs text-text-gray">
              <tr>
                <th className="p-2 sticky left-0 bg-gray-50">Name</th>
                <th className="p-2">Staff ID</th>
                <th className="p-2">Email</th>
                <th className="p-2">Role</th>
                <th className="p-2">Branches / team</th>
                <th className="p-2">{archived ? 'Archived' : 'Deleted'}</th>
              </tr>
            </thead>
            <tbody>
              {!rows?.length && (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-text-gray">
                    {archived ? 'No archived users.' : 'No deleted users.'}
                  </td>
                </tr>
              )}
              {(rows || []).map((u) => (
                <tr key={u._id} className="border-t">
                  <td className="p-2 font-semibold sticky left-0 bg-white">
                    <Link
                      href={`/pages/account/admin/users-management/user-details?id=${u._id}`}
                      className="hover:underline"
                    >
                      {u.fullName}
                    </Link>
                  </td>
                  <td className="p-2">
                    {archived ? u.archived?.staffId || '-' : u.staffId || '-'}
                  </td>
                  <td className="p-2">
                    {archived ? u.archived?.email || '-' : u.email}
                  </td>
                  <td className="p-2">{ROLE_TEXT[u.role] || u.role}</td>
                  <td className="p-2 capitalize">
                    {u.role === 'admin'
                      ? u.team?.name || '-'
                      : (u.branch || []).map((b) => b?.name).join(', ') || '-'}
                  </td>
                  <td className="p-2">
                    {formatDay(archived ? u.archivedAt : u.deletedAt) || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default PastUsers;
