'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { FaCheck, FaStar } from 'react-icons/fa';
import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '@/components/account/admin/shell/SubHeader';
import PageDescription from '@/components/account/common/PageDescription';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import UsersManagementSidebar from '../UsersManagementSidebar';
import {
  fetchGrantReviewService,
  fetchPermissionsService,
} from '@/services/usersServices';
import PermissionCellModal from './PermissionCellModal';
import GrantReviewModal from './GrantReviewModal';
import UndoGrantsModal from './UndoGrantsModal';
import PermissionsLog from './PermissionsLog';
import { formatDay } from './permissionText';

/*
  User management > Permissions: every admin's permissions in one table (who has what, who gave it,
  who can give it to others), one change at a time, the review after someone loses a permission,
  undo of recent grants, and the activity log. Rules on the server: utilities/permissions.js.
*/
const selectedSubMenu = { name: 'Permissions', link: '/permissions' };
const th =
  'px-2 py-2 font-medium text-xs text-text-gray whitespace-nowrap text-center';

const Cell = ({ cell, superAdmin }) => {
  if (superAdmin) {
    return (
      <span title="Super admin: everything" className="text-amber-500">
        <FaStar className="inline" aria-hidden />
        <span className="sr-only">Super admin</span>
      </span>
    );
  }
  if (!cell?.granted) {
    return (
      <span className="text-gray-300" aria-label="No">
        ·
      </span>
    );
  }
  return cell.canGrant ? (
    <span className="text-amber-500">
      <FaStar className="inline" aria-hidden />
      <span className="sr-only">Has it, can give it</span>
    </span>
  ) : (
    <span className="text-brand-green">
      <FaCheck className="inline" aria-hidden />
      <span className="sr-only">Has it</span>
    </span>
  );
};

const titleOf = (cell, person, permission) => {
  if (person.superAdmin) return `${person.fullName}: super admin`;
  if (!cell?.granted) return `${permission.label}: no`;
  const by = cell.grantedBy
    ? ` · given by ${cell.grantedBy.fullName}${cell.grantedOn ? ` on ${formatDay(cell.grantedOn)}` : ''}`
    : '';
  return `${permission.label}: ${cell.canGrant ? 'has it, can give it' : 'has it'}${by}`;
};

const PermissionsOverview = ({ pageDescription }) => {
  const [openSidebar, setOpenSidebar] = useState(false);
  const [tab, setTab] = useState('table');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [only, setOnly] = useState('');
  const [editing, setEditing] = useState(null);
  const [review, setReview] = useState(null);
  const [undoFor, setUndoFor] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    let current = true;
    fetchPermissionsService().then(({ data: next, error: failed }) => {
      if (!current) return;
      setError(failed || null);
      if (next) setData(next);
    });
    return () => {
      current = false;
    };
  }, [reload]);
  const refresh = () => setReload((n) => n + 1);

  const grantable = useMemo(
    () => new Set(data?.viewer.grantable || []),
    [data]
  );

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.users.filter(
      (u) =>
        (showInactive || u.is_active) &&
        (!q ||
          u.fullName?.toLowerCase().includes(q) ||
          u.staffId?.toLowerCase().includes(q)) &&
        (!only || u.superAdmin || u.cells[only]?.granted)
    );
  }, [data, search, showInactive, only]);

  const withMine = (items) =>
    items.map((i) => ({ ...i, mine: grantable.has(i.accessName) }));

  const openReview = async (person) => {
    setNotice(null);
    const { data: list, error: failed } = await fetchGrantReviewService(
      person._id
    );
    if (failed) return setNotice(failed);
    if (!list.items.length) {
      return setNotice(
        `Nothing to review: everything ${person.fullName} gave, they can still give.`
      );
    }
    setReview({ from: list.from, items: withMine(list.items) });
  };

  const saved = (person, result) => {
    setEditing(null);
    refresh();
    if (result.review?.length) {
      setReview({
        from: { _id: person._id, fullName: person.fullName },
        items: withMine(result.review),
      });
    }
  };

  if (error && !data) {
    return (
      <div className="p-5">
        <ErrorInterface error={error} />
      </div>
    );
  }

  const people = data?.users || [];

  return (
    <div>
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <div className="w-full">
        <SubHeader title="Permissions" />
      </div>
      <div className="flex flex-col md:flex-row gap-0 w-full h-full">
        <div className="min-w-fit">
          <UsersManagementSidebar
            selectedSubMenu={selectedSubMenu}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>
        <div className="flex flex-col h-full w-full min-w-0">
          <div className="bg-white p-3 md:p-5 mx-2 md:mx-5 mt-2 mb-6 rounded-md flex flex-col gap-4">
            <div className="flex flex-wrap gap-1">
              {[
                ['table', 'Who has what'],
                ['log', 'Activity'],
              ].map(([key, text]) => (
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

            {!data ? (
              <div className="flex justify-center py-10">
                <Spinner />
              </div>
            ) : tab === 'log' ? (
              <PermissionsLog people={people} />
            ) : (
              <>
                <p className="rounded-lg border border-gray-border bg-gray-shadow10 px-3 py-2 text-xs text-text-black">
                  <FaCheck className="inline text-brand-green" /> has it ·{' '}
                  <FaStar className="inline text-amber-500" /> has it and can
                  give it to other admins · Click a box to change it. You can
                  change only what you can give, and never your own. Taking a
                  permission from someone does not take what they gave others:
                  you will be asked whether to keep or take those.
                </p>

                <div className="flex flex-wrap items-end gap-2 text-sm">
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name or staff ID"
                    className="h-9 rounded-md border border-gray-border px-2 w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-brand-green"
                  />
                  <select
                    value={only}
                    onChange={(e) => setOnly(e.target.value)}
                    aria-label="Only people with"
                    className="h-9 rounded-md border border-gray-border px-2 focus:outline-none focus:ring-2 focus:ring-brand-green"
                  >
                    <option value="">Everyone</option>
                    {data.permissions.map((p) => (
                      <option key={p.name} value={p.name}>
                        Has {p.label}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-2 h-9 text-text-gray">
                    <input
                      type="checkbox"
                      checked={showInactive}
                      onChange={(e) => setShowInactive(e.target.checked)}
                    />
                    Show deactivated
                  </label>
                </div>

                {notice && (
                  <p className="text-sm text-text-gray" role="status">
                    {notice}
                  </p>
                )}

                <div className="rounded-xl border border-gray-border overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-shadow10">
                      <tr>
                        <th
                          className={`${th} text-left sticky left-0 bg-gray-shadow10 z-10`}
                        >
                          Admin
                        </th>
                        {data.permissions.map((p) => (
                          <th key={p.name} className={th} title={p.about}>
                            {p.label}
                          </th>
                        ))}
                        <th className={th}>Gave others</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((u) => {
                        const canAct =
                          !u.isMe &&
                          !u.superAdmin &&
                          (u.gave > 0 ||
                            Object.values(u.cells).some((c) => c.canGrant));
                        return (
                          <tr
                            key={u._id}
                            className={`border-t border-gray-border ${u.is_active ? '' : 'opacity-60'}`}
                          >
                            <td className="px-2 py-2 sticky left-0 bg-white z-10 whitespace-nowrap">
                              <div className="flex flex-col">
                                <span className="font-medium">
                                  {u.fullName}
                                  {u.isMe ? ' (you)' : ''}
                                </span>
                                <span className="text-xs text-text-gray">
                                  {u.superAdmin
                                    ? 'Super admin'
                                    : u.staffId || u.role}
                                  {u.is_active ? '' : ' · deactivated'}
                                </span>
                              </div>
                            </td>
                            {data.permissions.map((p) => {
                              const cell = u.cells[p.name];
                              const editable =
                                !u.isMe &&
                                !u.superAdmin &&
                                p.name in u.cells &&
                                grantable.has(p.name);
                              const label = titleOf(cell, u, p);
                              return (
                                <td
                                  key={p.name}
                                  className="px-1 py-1 text-center"
                                >
                                  {editable ? (
                                    <button
                                      type="button"
                                      title={label}
                                      aria-label={`${u.fullName}, ${label}. Change`}
                                      onClick={() =>
                                        setEditing({ person: u, permission: p })
                                      }
                                      className="w-9 h-9 rounded-md hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-brand-blue"
                                    >
                                      <Cell cell={cell} />
                                    </button>
                                  ) : (
                                    <span
                                      title={label}
                                      className="inline-flex w-9 h-9 items-center justify-center"
                                    >
                                      <Cell
                                        cell={cell}
                                        superAdmin={u.superAdmin}
                                      />
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                            <td className="px-2 py-2 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-2">
                                <span className="tabular-nums">
                                  {u.gave || '-'}
                                </span>
                                {canAct && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openReview(u)}
                                      className="text-xs text-brand-blue hover:underline"
                                    >
                                      Review
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setUndoFor(u)}
                                      className="text-xs text-red-600 hover:underline"
                                    >
                                      Undo recent
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {rows.length === 0 && (
                        <tr>
                          <td
                            colSpan={data.permissions.length + 2}
                            className="px-3 py-6 text-center text-text-gray"
                          >
                            No one matches.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-text-gray">
                  Gave others: how many permissions this person gave that people
                  still have. Review: decide on the ones they can no longer
                  give. Undo recent: take back what they gave in the last few
                  days.
                </p>
              </>
            )}
          </div>
          <PageDescription pageDescription={pageDescription} />
        </div>
      </div>

      {editing && (
        <PermissionCellModal
          person={editing.person}
          permission={editing.permission}
          onClose={() => setEditing(null)}
          onSaved={(result) => saved(editing.person, result)}
        />
      )}
      {review && (
        <GrantReviewModal
          from={review.from}
          items={review.items}
          onClose={() => setReview(null)}
          onDone={refresh}
        />
      )}
      {undoFor && (
        <UndoGrantsModal
          person={undoFor}
          onClose={() => setUndoFor(null)}
          onDone={refresh}
        />
      )}
    </div>
  );
};

export default PermissionsOverview;
