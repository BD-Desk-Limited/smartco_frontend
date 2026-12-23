'use client';
import React, { useEffect, useRef, useState } from 'react';
import { FaImage, FaStore } from 'react-icons/fa';
import { setStoreBrandingService } from '@/services/onlineStoreServices';

/*
  The Branding tab on the Online store overview: what customers see at the top of every branch's
  store in the customer app. Admins change it; managers see it.
    logo           square, JPEG / PNG / WebP, up to 2 MB
    banner         wide (about 3:1), up to 5 MB
    business type  from SmartCo's list (backend configs/BUSINESS_TYPES.js), or Other with its words
  A preview shows the banner with the logo on it, as the customer app does.
*/
const LIMITS = { logo: 2, banner: 5 }; // MB, as the server
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const PicturePicker = ({
  label,
  help,
  shape,
  current,
  picked,
  onPick,
  onRemove,
  canEdit,
  busy,
}) => {
  const ref = useRef(null);
  const shown = picked ? picked.url : current;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{label}</span>
      <div
        className={`flex items-center justify-center overflow-hidden rounded-lg border border-gray-border bg-background-1 ${shape}`}
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt={label} className="h-full w-full object-cover" />
        ) : (
          <FaImage className="text-2xl text-gray-shadow7" aria-hidden="true" />
        )}
      </div>
      <span className="text-xs text-text-gray">{help}</span>
      {canEdit && (
        <span className="flex flex-wrap gap-2">
          <input
            ref={ref}
            type="file"
            accept={TYPES.join(',')}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) onPick(file);
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => ref.current?.click()}
            className="rounded-lg border border-gray-border px-3 py-1.5 text-sm hover:bg-background-1 disabled:opacity-50"
          >
            {shown ? 'Change' : 'Add a picture'}
          </button>
          {shown && (
            <button
              type="button"
              disabled={busy}
              onClick={onRemove}
              className="rounded-lg px-3 py-1.5 text-sm text-text-gray hover:text-error hover:underline disabled:opacity-50"
            >
              Remove
            </button>
          )}
        </span>
      )}
    </div>
  );
};

const StoreBranding = ({ data, onSaved }) => {
  const saved = data.branding || {};
  const canEdit = Boolean(data.canEditBranding);
  const [type, setType] = useState(saved.businessType || '');
  const [other, setOther] = useState(saved.businessTypeOther || '');
  const [picked, setPicked] = useState({}); // field -> { file, url }
  const [removed, setRemoved] = useState({}); // field -> true
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  // the previews' object URLs, freed when replaced or when the tab closes
  useEffect(
    () => () =>
      Object.values(picked).forEach((p) => URL.revokeObjectURL(p.url)),
    [picked]
  );

  const pick = (field) => (file) => {
    setError(null);
    if (!TYPES.includes(file.type)) {
      setError('Pictures: JPEG, PNG or WebP.');
      return;
    }
    if (file.size > LIMITS[field] * 1024 * 1024) {
      setError(`The ${field} is at most ${LIMITS[field]} MB.`);
      return;
    }
    setPicked((p) => ({
      ...p,
      [field]: { file, url: URL.createObjectURL(file) },
    }));
    setRemoved((r) => ({ ...r, [field]: false }));
  };
  const remove = (field) => () => {
    setPicked((p) => {
      const next = { ...p };
      delete next[field];
      return next;
    });
    setRemoved((r) => ({ ...r, [field]: true }));
  };
  const currentOf = (field) => (removed[field] ? null : saved[field]);

  const typeChanged =
    type !== (saved.businessType || '') ||
    (type === 'other' && other.trim() !== (saved.businessTypeOther || ''));
  const changed =
    typeChanged ||
    Object.keys(picked).length > 0 ||
    Object.entries(removed).some(([f, r]) => r && saved[f]);
  const otherMissing = type === 'other' && !other.trim();

  const save = async () => {
    setBusy(true);
    setError(null);
    const form = new FormData();
    if (typeChanged) {
      form.append('businessType', type);
      if (type === 'other') form.append('businessTypeOther', other.trim());
    }
    for (const field of ['logo', 'banner']) {
      if (picked[field]) form.append(field, picked[field].file);
      else if (removed[field] && saved[field])
        form.append(`remove${field[0].toUpperCase()}${field.slice(1)}`, 'true');
    }
    const response = await setStoreBrandingService(form);
    setBusy(false);
    if (response.error) {
      setError(response.error);
      return;
    }
    setPicked({});
    setRemoved({});
    onSaved(response.data, response.message);
  };

  const logo = picked.logo?.url || currentOf('logo');
  const banner = picked.banner?.url || currentOf('banner');
  const typeLabel =
    type === 'other'
      ? other.trim()
      : data.businessTypes?.find((t) => t.key === type)?.label || '';

  return (
    <div className="p-3 flex flex-col gap-4">
      <p className="text-xs text-text-gray">
        What customers see at the top of every branch’s store in the customer
        app, and on links shared.
        {!canEdit && ' An admin sets these.'}
      </p>

      {/* the customer app's header, as it will look */}
      <section aria-label="Preview" className="max-w-md">
        <span className="text-xs font-medium text-text-gray">Preview</span>
        <div className="mt-1 overflow-hidden rounded-xl border border-gray-border bg-white">
          <div className="h-24 bg-blue-shadow10">
            {banner && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={banner} alt="" className="h-full w-full object-cover" />
            )}
          </div>
          <div className="flex items-end gap-3 px-3 pb-3 -mt-6">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-white shadow">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt="" className="h-full w-full object-cover" />
              ) : (
                <FaStore
                  className="text-xl text-brand-blue"
                  aria-hidden="true"
                />
              )}
            </span>
            <span className="flex flex-col pb-0.5">
              <span className="font-semibold">
                {data.companyName || 'Your business'}
              </span>
              <span className="text-xs text-text-gray">
                {typeLabel || 'Business type not set'}
              </span>
            </span>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <PicturePicker
          label="Logo"
          help="Square works best. JPEG, PNG or WebP, up to 2 MB."
          shape="h-24 w-24"
          current={currentOf('logo')}
          picked={picked.logo}
          onPick={pick('logo')}
          onRemove={remove('logo')}
          canEdit={canEdit}
          busy={busy}
        />
        <PicturePicker
          label="Banner"
          help="Wide, about 3 to 1 (e.g. 1200 × 400). Up to 5 MB."
          shape="h-24 w-full max-w-sm"
          current={currentOf('banner')}
          picked={picked.banner}
          onPick={pick('banner')}
          onRemove={remove('banner')}
          canEdit={canEdit}
          busy={busy}
        />
      </div>

      <label className="flex flex-col gap-1 text-sm max-w-sm">
        <span className="font-medium">Business type</span>
        <select
          value={type}
          disabled={!canEdit || busy}
          onChange={(e) => setType(e.target.value)}
          className="h-10 rounded-md border border-gray-border bg-white px-2"
        >
          <option value="">Not set</option>
          {(data.businessTypes || []).map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>
        <span className="text-xs text-text-gray">
          Helps customers find you. Not on the list? Choose Other and type it.
        </span>
      </label>
      {type === 'other' && (
        <label className="flex flex-col gap-1 text-sm max-w-sm">
          <span className="font-medium">What kind of business?</span>
          <input
            value={other}
            maxLength={40}
            disabled={!canEdit || busy}
            onChange={(e) => setOther(e.target.value)}
            placeholder="e.g. Suya spot"
            className={`h-10 rounded-md border px-3 ${otherMissing ? 'border-error' : 'border-gray-border'}`}
          />
        </label>
      )}

      {error && <p className="text-sm text-red-700">{error}</p>}
      {canEdit && (
        <div>
          <button
            type="button"
            disabled={!changed || otherMissing || busy}
            onClick={save}
            className="rounded-lg bg-brand-blue px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Save branding'}
          </button>
        </div>
      )}
    </div>
  );
};

export default StoreBranding;
