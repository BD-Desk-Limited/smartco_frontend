'use client';
import React from 'react';
import { ROLE_TEXT } from '../role-changes/RoleChangeModal';

/*
  A deleted user once had this email or staff ID. The admin chooses:
    Bring back the old account  as it was (its details, branches and permissions); the form is
                                not used.
    Create a new user           from the form. The old account is archived: it keeps its name so
                                its past activity still shows, but it can never sign in or come
                                back, and its email and staff ID go to the new user.
*/
const day = (d) => (d ? new Date(d).toLocaleDateString() : '-');

const PastUserFound = ({ matches, loading, onRestore, onNew, onClose }) => (
  <div
    className="fixed inset-0 bg-black bg-opacity-60 z-[80] flex items-center justify-center p-3"
    onClick={onClose}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label="A past user had these details"
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 flex flex-col gap-3 text-sm text-text-black"
    >
      <h2 className="font-bold text-base">Someone used these details before</h2>
      <p className="text-text-gray">
        {matches.length > 1
          ? 'This email and staff ID belong to two accounts that were deleted:'
          : 'An account with this email or staff ID was deleted:'}
      </p>
      <ul className="flex flex-col gap-2">
        {matches.map((m) => (
          <li
            key={m._id}
            className="rounded-lg border p-3 grid grid-cols-2 gap-x-3 gap-y-0.5"
          >
            <span className="col-span-2 font-semibold">{m.fullName}</span>
            <span className="text-text-gray">Staff ID</span>
            <span>{m.staffId || '-'}</span>
            <span className="text-text-gray">Email</span>
            <span className="break-all">{m.email}</span>
            <span className="text-text-gray">Phone</span>
            <span>{m.phoneNumber || '-'}</span>
            <span className="text-text-gray">Role</span>
            <span>{ROLE_TEXT[m.role] || m.role}</span>
            <span className="text-text-gray">
              {m.role === 'admin' ? 'Team' : 'Branches'}
            </span>
            <span className="capitalize">
              {m.role === 'admin' ? m.team || '-' : m.branch.join(', ') || '-'}
            </span>
            <span className="text-text-gray">Added</span>
            <span>{day(m.createdAt)}</span>
            <span className="text-text-gray">Last signed in</span>
            <span>{day(m.lastLoggedIn)}</span>
            <span className="text-text-gray">Deleted</span>
            <span>{day(m.deletedAt)}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        {matches.length === 1 && (
          <button
            type="button"
            disabled={loading}
            onClick={onRestore}
            className="rounded-lg border-2 border-brand-green p-3 text-left hover:bg-green-50 disabled:opacity-50"
          >
            <span className="font-semibold block">
              Bring back the old account
            </span>
            <span className="text-text-gray">
              The same person is back. Their account returns as it was, with its
              details, branches and permissions. What you typed in the form is
              not used.
            </span>
          </button>
        )}
        <button
          type="button"
          disabled={loading}
          onClick={onNew}
          className="rounded-lg border-2 border-gray-300 p-3 text-left hover:bg-gray-50 disabled:opacity-50"
        >
          <span className="font-semibold block">Create a new user</span>
          <span className="text-text-gray">
            A different person, or a fresh start. The new user is made from the
            form. The old account is archived: it keeps its name so its past
            sales and activity still show, but it can never sign in or come
            back.
          </span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-9 px-3 rounded-md border border-gray-300 hover:bg-gray-50 self-start"
        >
          Cancel
        </button>
      </div>
    </div>
  </div>
);

export default PastUserFound;
