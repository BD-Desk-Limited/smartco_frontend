'use client';
import React, { useRef, useState } from 'react';
import { FaImage } from 'react-icons/fa';
import { useAuth } from '@/contexts/authContext';
import { setCompanyLogoService } from '@/services/companyServices';
import { useConfirm } from '@/components/account/common/ConfirmModal';

/*
  The business's logo (My Profile > Company Information): one picture for the till's header,
  receipts and the online store (Online store > Branding changes the same one). Admins change it;
  everyone else sees it. JPEG, PNG or WebP, up to 2 MB, square works best (as the server checks).
*/
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_MB = 2;

const CompanyLogo = ({ logo, onSaved }) => {
  const { user, setUser } = useAuth();
  const canEdit = user?.role === 'admin' || user?.superAdmin === true;
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { error?, text }
  const [confirm, confirmModal] = useConfirm();

  const save = async (file) => {
    setBusy(true);
    setMessage(null);
    const r = await setCompanyLogoService(file);
    setBusy(false);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    const url = r.data?.logo || null;
    setUser((prev) => ({ ...prev, companyLogo: url }));
    onSaved?.(url);
    setMessage({ text: r.message });
  };

  const pick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!TYPES.includes(file.type)) {
      setMessage({ error: true, text: 'Choose a JPEG, PNG or WebP picture.' });
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setMessage({ error: true, text: `The logo is at most ${MAX_MB} MB.` });
      return;
    }
    save(file);
  };

  const remove = async () => {
    const ok = await confirm({
      title: 'Remove the logo?',
      message:
        'The till, receipts and the online store will show no logo until you add one again.',
      confirmText: 'Remove',
      danger: true,
    });
    if (ok) save(null);
  };

  return (
    <section className="flex flex-col gap-2 border-t border-gray-border pt-5">
      {confirmModal}
      <h3 className="text-sm font-semibold text-text-black">Business logo</h3>
      <div className="flex flex-row items-center gap-4 flex-wrap">
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-gray-border bg-gray-shadow10 flex items-center justify-center">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logo}
              alt="Business logo"
              className="h-full w-full object-contain"
            />
          ) : (
            <FaImage className="h-7 w-7 text-text-gray" aria-hidden="true" />
          )}
        </div>
        <div className="flex flex-col gap-2 max-w-md">
          <p className="text-sm">
            Shown on the till, on receipts and in your online store. Square
            works best. JPEG, PNG or WebP, up to {MAX_MB} MB.
          </p>
          {canEdit && (
            <div className="flex gap-2 flex-wrap">
              <button
                type="button"
                disabled={busy}
                onClick={() => input.current?.click()}
                className="rounded-md bg-brand-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy ? 'Saving…' : logo ? 'Change logo' : 'Add logo'}
              </button>
              {logo && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={remove}
                  className="rounded-md border border-gray-border px-4 py-2 text-sm disabled:opacity-50"
                >
                  Remove
                </button>
              )}
              <input
                ref={input}
                type="file"
                accept={TYPES.join(',')}
                onChange={pick}
                className="hidden"
                aria-label="Choose a logo picture"
              />
            </div>
          )}
          {message && (
            <p
              role={message.error ? 'alert' : 'status'}
              className={`text-sm ${message.error ? 'text-red-600' : 'text-green-700'}`}
            >
              {message.text}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};

export default CompanyLogo;
