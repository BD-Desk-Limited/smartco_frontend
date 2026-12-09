'use client';
import React, { useState } from 'react';

/*
  The codes for an email / phone change (company: CompanyInformation; own: PersonalInformation).
    sentTo: { current, email, phone } (masked; email / phone null when that code is not needed)
    onConfirm(codes) -> { data | error }: the confirm call; onVerified(data) once it worked
    onResend() -> { data | error }: send fresh codes (the old ones stop working)
*/
const CODE_INPUT =
  'mt-1 border border-gray-border rounded-md p-2 w-full focus:outline-none text-base tracking-widest text-text-black focus:ring-2 focus:ring-brand-blue';

const ContactCodes = ({
  sentTo,
  currentLabel = 'email',
  onConfirm,
  onResend,
  onVerified,
  onClose,
}) => {
  const [codes, setCodes] = useState({
    currentCode: '',
    emailCode: '',
    phoneCode: '',
  });
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);

  const fields = [
    {
      key: 'currentCode',
      label: `Code sent to the current ${currentLabel} (${sentTo.current})`,
    },
    sentTo.email && {
      key: 'emailCode',
      label: `Code sent to the new email (${sentTo.email})`,
    },
    sentTo.phone && {
      key: 'phoneCode',
      label: `Code texted to the new number (${sentTo.phone})`,
    },
  ].filter(Boolean);

  const ready = fields.every((f) => /^\d{6}$/.test(codes[f.key].trim()));

  const confirm = async () => {
    setBusy('confirm');
    setMessage(null);
    const response = await onConfirm({
      currentCode: codes.currentCode.trim(),
      emailCode: codes.emailCode.trim() || undefined,
      phoneCode: codes.phoneCode.trim() || undefined,
    });
    setBusy(null);
    if (response.error) {
      setMessage({ error: true, text: response.error });
      return;
    }
    onVerified(response.data);
  };

  const resend = async () => {
    setBusy('resend');
    setMessage(null);
    const response = await onResend();
    setBusy(null);
    setCodes({ currentCode: '', emailCode: '', phoneCode: '' });
    setMessage(
      response.error
        ? { error: true, text: response.error }
        : { error: false, text: 'New codes sent. The old ones no longer work.' }
    );
  };

  return (
    <div className="inset-0 z-50 flex justify-center items-center fixed bg-black bg-opacity-80 p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-codes-title"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !busy) confirm();
        }}
        className="bg-white rounded-xl w-full max-w-md p-5 flex flex-col gap-4"
      >
        <h2
          id="contact-codes-title"
          className="text-lg font-semibold text-text-black"
        >
          Confirm the change
        </h2>
        <p className="text-sm text-text-gray">
          Enter the 6-digit codes we sent. They expire in 10 minutes. If you can
          no longer open the current {currentLabel}, contact SmartCo support.
        </p>
        {fields.map((f) => (
          <label key={f.key} className="text-sm font-semibold text-text-gray">
            {f.label}
            <input
              value={codes[f.key]}
              onChange={(e) =>
                setCodes((prev) => ({
                  ...prev,
                  [f.key]: e.target.value.replace(/\D/g, '').slice(0, 6),
                }))
              }
              inputMode="numeric"
              autoComplete="one-time-code"
              className={CODE_INPUT}
            />
          </label>
        ))}
        {message && (
          <p
            role="status"
            className={`text-sm ${message.error ? 'text-red-700' : 'text-green-800'}`}
          >
            {message.text}
          </p>
        )}
        <div className="flex flex-row flex-wrap justify-end gap-3">
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={resend}
            className="px-4 py-2 rounded-md text-sm text-brand-blue hover:underline disabled:opacity-50"
          >
            {busy === 'resend' ? 'Sending…' : 'Send new codes'}
          </button>
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={onClose}
            className="px-4 py-2 rounded-md text-sm bg-gray-shadow5 text-text-black hover:bg-gray-shadow4 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!ready || Boolean(busy)}
            className="px-4 py-2 rounded-md text-sm bg-brand-blue text-white hover:bg-blue-shadow5 disabled:opacity-50"
          >
            {busy === 'confirm' ? 'Checking…' : 'Confirm'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ContactCodes;
