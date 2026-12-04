'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { FaBlender, FaCashRegister, FaUserTag } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import {
  fetchMyStaffService,
  setStaffPositionService,
} from '@/services/myStaffServices';

/*
  Manager > My staffs: the staff at the manager's branches, and where each works. The position
  decides where they land when they sign in at the sales point:
    Seller      the till
    Production  a production station: record production (a manager approves it), record waste
                and count stock; no selling
  It takes effect the next time they sign in. Later, with shifts, staff are invited to a shift
  when it is created and get their position there.
*/
export const POSITIONS = [
  {
    value: 'seller',
    label: 'Seller',
    note: 'Lands on the till',
    Icon: FaCashRegister,
  },
  {
    value: 'production',
    label: 'Production',
    note: 'Lands on the production station: production, waste, stock counts',
    Icon: FaBlender,
  },
];

const MyStaffs = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState('');
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let live = true;
    fetchMyStaffService().then((r) => {
      if (!live) return;
      if (r.error) setError(r.error);
      else setData(r.data);
    });
    return () => {
      live = false;
    };
  }, []);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.staff || []).filter(
      (s) =>
        (!term ||
          s.fullName.toLowerCase().includes(term) ||
          s.staffId.toLowerCase().includes(term)) &&
        (!branch || s.branches.some((b) => b._id === branch))
    );
  }, [data, search, branch]);

  if (error) return <p className="p-6 text-sm text-error">{error}</p>;
  if (!data) return <Spinner />;

  const change = async (staff, position) => {
    if (position === staff.position) return;
    setBusy(staff._id);
    setMessage(null);
    const r = await setStaffPositionService(staff._id, position);
    setBusy(null);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    setData((d) => ({
      ...d,
      staff: d.staff.map((s) => (s._id === staff._id ? r.data : s)),
    }));
    setMessage({ error: false, text: r.message });
  };
  const count = (p) => data.staff.filter((s) => s.position === p).length;

  return (
    <div className="flex flex-col gap-4 p-3 md:p-6 max-w-5xl w-full mx-auto text-text-black">
      <div>
        <h1 className="text-xl font-semibold flex items-center gap-2">
          <FaUserTag className="text-brand-blue" /> My staffs
        </h1>
        <p className="text-sm text-text-gray">
          Choose where each of your staff works. It decides where they land when
          they sign in at the sales point, from their next sign-in.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {POSITIONS.map((p) => (
          <div
            key={p.value}
            className="bg-white rounded-xl p-4 shadow-sm flex items-start gap-3"
          >
            <p.Icon className="mt-1 text-brand-blue text-lg shrink-0" />
            <div>
              <p className="font-semibold">
                {p.label}{' '}
                <span className="text-text-gray font-normal">
                  · {count(p.value)}
                </span>
              </p>
              <p className="text-xs text-text-gray">{p.note}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="bg-white rounded-xl p-4 md:p-5 shadow-sm flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find by name or staff ID"
            aria-label="Find a staff member"
            className="h-9 flex-1 min-w-[12rem] rounded-md border border-gray-border px-2 text-sm"
          />
          {data.branches.length > 1 && (
            <select
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              aria-label="Branch"
              className="h-9 rounded-md border border-gray-border px-2 text-sm"
            >
              <option value="">All branches</option>
              {data.branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>
        {message && (
          <p
            role="status"
            className={`text-sm ${message.error ? 'text-error' : 'text-green-700'}`}
          >
            {message.text}
          </p>
        )}
        <ResponsiveTable
          align="left"
          rows={rows}
          emptyMessage={
            data.staff.length
              ? 'No staff match.'
              : 'No staff at your branches yet. Your admin adds staff in Users.'
          }
          columns={[
            {
              key: 'name',
              header: 'Staff',
              mobile: 'title',
              cell: (s) => (
                <span className="flex items-center gap-2">
                  {s.profilePictureUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={s.profilePictureUrl}
                      alt=""
                      className="h-8 w-8 rounded-full object-cover"
                    />
                  ) : (
                    <span className="h-8 w-8 rounded-full bg-gray-shadow9 flex items-center justify-center text-xs font-semibold">
                      {s.fullName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span>
                    <span className="font-medium">{s.fullName}</span>
                    <span className="block text-[11px] text-text-gray">
                      {s.staffId}
                      {s.active ? '' : ' · inactive'}
                    </span>
                  </span>
                </span>
              ),
            },
            {
              key: 'branches',
              header: 'Branches',
              mobile: 'subtitle',
              cell: (s) => (
                <span className="text-sm">
                  {s.branches.map((b) => b.name).join(', ')}
                </span>
              ),
            },
            {
              key: 'position',
              header: 'Position',
              mobile: 'wide',
              cell: (s) => (
                <div
                  role="radiogroup"
                  aria-label={`${s.fullName}'s position`}
                  className="inline-flex rounded-md border border-gray-border overflow-hidden"
                >
                  {POSITIONS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      role="radio"
                      aria-checked={s.position === p.value}
                      disabled={busy === s._id}
                      onClick={() => change(s, p.value)}
                      title={p.note}
                      className={`h-9 px-3 text-sm flex items-center gap-1 disabled:opacity-50 ${
                        s.position === p.value
                          ? 'bg-brand-blue text-white'
                          : 'bg-white text-text-black hover:bg-gray-shadow10'
                      }`}
                    >
                      <p.Icon /> {p.label}
                    </button>
                  ))}
                </div>
              ),
            },
          ]}
        />
      </section>
    </div>
  );
};

export default MyStaffs;
