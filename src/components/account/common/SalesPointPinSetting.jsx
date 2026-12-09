'use client';
import React, { useState } from 'react';
import { FaCashRegister } from 'react-icons/fa';
import { useAuth } from '@/contexts/authContext';
import { setMySalesPointPinService } from '@/services/authServices';

/*
  A manager's (or admin's) own sales point PIN (My profile). With it they sign in at the sales
  point (staff ID + PIN), and they are asked for it whenever they go to the sales point from their
  console. Setting or changing it needs their account password. 6 digits.
*/
const field =
  'h-10 w-full rounded-md border border-gray-border px-3 text-sm text-text-black bg-white';

const SalesPointPinSetting = () => {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ password: '', pin: '', repeatPin: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const has = Boolean(user?.hasSalesPointPin);
  const digits = (v) => v.replace(/\D/g, '').slice(0, 6);
  const ready =
    form.password && /^\d{6}$/.test(form.pin) && form.pin === form.repeatPin;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const r = await setMySalesPointPinService(form);
    setBusy(false);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    setForm({ password: '', pin: '', repeatPin: '' });
    setMessage({
      error: false,
      text: r.message || 'Your sales point PIN is set.',
    });
    // the signed-in user now has one (the sales point asks for it)
    setUser?.((u) => (u ? { ...u, hasSalesPointPin: true } : u));
  };

  return (
    <form
      onSubmit={save}
      className="bg-white rounded-xl p-4 md:p-6 flex flex-col gap-4 max-w-lg w-full text-text-black"
    >
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <FaCashRegister className="text-brand-blue" /> Sales point PIN
        </h2>
        <p className="text-sm text-text-gray">
          Sign in at the sales point with your staff ID ({user?.staffId || '—'})
          and this PIN. You are also asked for it when you go to the sales point
          from here.{' '}
          {has
            ? 'You have one set; change it below.'
            : 'You have none yet: set one to use the sales point.'}
        </p>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        Your account password
        <input
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          className={field}
        />
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm">
          {has ? 'New PIN' : 'PIN'} (6 digits)
          <input
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            value={form.pin}
            onChange={(e) => setForm({ ...form, pin: digits(e.target.value) })}
            className={field}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Repeat it
          <input
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            value={form.repeatPin}
            onChange={(e) =>
              setForm({ ...form, repeatPin: digits(e.target.value) })
            }
            className={field}
          />
        </label>
      </div>
      {form.repeatPin.length === 6 && form.pin !== form.repeatPin && (
        <p className="text-xs text-error">The two PINs do not match.</p>
      )}
      {message && (
        <p
          role="status"
          className={`text-sm ${message.error ? 'text-error' : 'text-green-700'}`}
        >
          {message.text}
        </p>
      )}
      <button
        type="submit"
        disabled={!ready || busy}
        className="self-start h-10 px-5 rounded-md bg-brand-green text-white text-sm disabled:opacity-50"
      >
        {busy ? 'Saving…' : has ? 'Change PIN' : 'Set PIN'}
      </button>
    </form>
  );
};

export default SalesPointPinSetting;
