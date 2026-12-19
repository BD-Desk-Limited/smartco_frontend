'use client';
import React, { useState } from 'react';
import Modal from '@/components/account/admin/ui/Modal';
import PhoneHint from '@/components/account/common/PhoneHint';
import {
  createSuppliersService,
  updateSupplierService,
} from '@/services/purchaseAndSupplyServices';
import {
  PHONE_PLACEHOLDER,
  verifyEmail,
  verifyPhoneNumber,
} from '@/utilities/verifyInput';

/*
  Add a supplier, or change one (supplier: the one to change, or null).
  Name, address, email and phone are required; the email is how SmartCo knows the same supplier
  across businesses, so it can't be changed after adding.
*/
const input =
  'h-10 rounded-md border border-gray-border px-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-brand-blue disabled:bg-gray-100 disabled:text-text-gray';
const labelText = 'text-xs font-medium text-text-gray';

const FIELDS = ['name', 'contactPerson', 'email', 'phone', 'address', 'notes'];

const SupplierForm = ({ supplier, onClose, onSaved }) => {
  const editing = !!supplier?._id;
  const [form, setForm] = useState(() =>
    Object.fromEntries(FIELDS.map((k) => [k, supplier?.[k] || '']))
  );
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const check = () => {
    for (const [k, label] of [
      ['name', 'the supplier’s name'],
      ['email', 'an email'],
      ['phone', 'a phone number'],
      ['address', 'an address'],
    ]) {
      if (!form[k].trim()) return `Please enter ${label}.`;
    }
    if (!editing && !verifyEmail(form.email.trim()).passed) {
      return 'Please enter a valid email address.';
    }
    const phone = verifyPhoneNumber(form.phone.trim());
    if (!phone.passed) return phone.message;
    return null;
  };

  const save = async (e) => {
    e.preventDefault();
    const problem = check();
    if (problem) return setError(problem);
    setSaving(true);
    setError(null);
    const body = Object.fromEntries(FIELDS.map((k) => [k, form[k].trim()]));
    if (editing) delete body.email;
    const { data, error: failed } = editing
      ? await updateSupplierService(supplier._id, body)
      : await createSuppliersService([body]);
    setSaving(false);
    if (failed) return setError(failed);
    onSaved(editing ? data : data?.[0]);
  };

  return (
    <Modal
      onClose={saving ? undefined : onClose}
      label={editing ? 'Edit supplier' : 'Add a supplier'}
      size="lg"
    >
      <form
        onSubmit={save}
        className="flex flex-col h-full sm:h-auto sm:w-[36rem] max-w-full"
      >
        <div className="px-4 py-3 border-b border-gray-border">
          <h2 className="text-base font-semibold">
            {editing ? 'Edit supplier' : 'Add a supplier'}
          </h2>
          <p className="text-xs text-text-gray">
            Fields marked * are required.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className={labelText}>Supplier name *</span>
            <input
              className={input}
              value={form.name}
              onChange={set('name')}
              maxLength={120}
              placeholder="e.g. Fresh Farms Ltd"
              autoFocus
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelText}>Email *</span>
            <input
              className={input}
              type="email"
              value={form.email}
              onChange={set('email')}
              maxLength={254}
              disabled={editing}
              placeholder="orders@supplier.com"
            />
            {editing && (
              <span className="text-xs text-text-gray">
                The email can’t be changed. To use a new one, add the supplier
                again with it.
              </span>
            )}
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelText}>Phone *</span>
            <input
              className={input}
              type="tel"
              value={form.phone}
              onChange={set('phone')}
              placeholder={PHONE_PLACEHOLDER}
            />
            <PhoneHint />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelText}>Contact person</span>
            <input
              className={input}
              value={form.contactPerson}
              onChange={set('contactPerson')}
              maxLength={120}
              placeholder="Who you talk to"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelText}>Address *</span>
            <input
              className={input}
              value={form.address}
              onChange={set('address')}
              maxLength={300}
            />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className={labelText}>Notes</span>
            <textarea
              className={`${input} h-20 py-2`}
              value={form.notes}
              onChange={set('notes')}
              maxLength={1000}
              placeholder="e.g. delivers on Mondays, pays on 30 days"
            />
          </label>
        </div>

        <div className="px-4 py-3 border-t border-gray-border flex flex-col gap-2">
          {error && (
            <p className="text-sm text-error" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="h-10 px-4 rounded-md border border-gray-border text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-4 rounded-md bg-brand-blue text-white text-sm disabled:opacity-60"
            >
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add supplier'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default SupplierForm;
