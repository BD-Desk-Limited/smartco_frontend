'use client';
import React, { useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { FaCopy, FaDownload } from 'react-icons/fa';

/*
  The online store's links: <customer app>/<business part>/<branch part>
  (NEXT_PUBLIC_SMARTCO_CUSTOMER_URL; the parts' rules: utilities/storeSlug.js on the backend).
*/
const BASE = (process.env.NEXT_PUBLIC_SMARTCO_CUSTOMER_URL || '').replace(
  /\/+$/,
  ''
);
export const linkFor = (companySlug, branchSlug) =>
  companySlug && branchSlug ? `${BASE}/${companySlug}/${branchSlug}` : null;
export const linkPrefix = (companySlug) =>
  `${BASE.replace(/^https?:\/\//, '')}/${companySlug ? `${companySlug}/` : ''}`;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const tidy = (s) => s.trim().toLowerCase();
const slugValid = (s) => s.length >= 3 && s.length <= 40 && SLUG_RE.test(s);

const btn =
  'inline-flex items-center gap-1 rounded-lg border border-gray-border px-2 py-1 text-xs hover:bg-background-1 disabled:opacity-50';

export const CopyLink = ({ link }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={btn}
      disabled={!link}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(link);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setCopied(false);
        }
      }}
    >
      <FaCopy aria-hidden="true" /> {copied ? 'Copied' : 'Copy link'}
    </button>
  );
};

/*
  A link part to set: the saved one, or the suggestion to accept. Changing a saved one asks first
  (the old link stops working wherever it was shared).
    onSave(slug) -> Promise<boolean>; confirm: useConfirm's
*/
export const LinkPartEditor = ({
  label,
  help,
  prefix,
  saved,
  suggestion,
  canEdit,
  busy,
  onSave,
  confirm,
}) => {
  const [text, setText] = useState(saved || suggestion || '');
  const value = tidy(text);
  const valid = slugValid(value);
  const changed = value !== (saved || '');
  const save = async () => {
    if (saved && changed) {
      const yes = await confirm({
        title: 'Change the link',
        message: `The old link (…/${saved}) will stop working wherever it was shared or printed, QR codes included. Change it to …/${value}?`,
        confirmText: 'Change link',
        danger: true,
      });
      if (!yes) return;
    }
    await onSave(value);
  };
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-semibold">{label}</span>
      {help && <p className="text-xs text-text-gray">{help}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-lg border border-gray-border bg-background-1 text-sm">
          <span className="px-2 text-text-gray">{prefix}</span>
          <input
            value={text}
            disabled={!canEdit || busy}
            onChange={(e) => setText(e.target.value)}
            maxLength={40}
            aria-label={label}
            className="w-44 rounded-r-lg border-l border-gray-border bg-white px-2 py-1"
          />
        </span>
        {canEdit && (
          <button
            type="button"
            disabled={busy || !valid || !changed}
            onClick={save}
            className="rounded-lg bg-brand-green text-white px-3 py-1 text-sm disabled:opacity-50"
          >
            {saved ? 'Save' : 'Use this'}
          </button>
        )}
        {!saved && suggestion && value === suggestion && (
          <span className="text-xs text-text-gray">
            Suggested, not saved yet
          </span>
        )}
      </div>
      {canEdit && text && !valid && (
        <p className="text-xs text-red-700">
          3 to 40 lowercase letters, numbers and single hyphens.
        </p>
      )}
    </div>
  );
};

// the branch's QR code, and a PNG of it with the branch name under it, to print
export const StoreQr = ({ link, branchName, businessName }) => {
  const wrap = useRef(null);
  const download = () => {
    const qr = wrap.current?.querySelector('canvas');
    if (!qr) return;
    const pad = 40;
    const out = document.createElement('canvas');
    out.width = qr.width + pad * 2;
    out.height = qr.height + pad * 2 + 90;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(qr, pad, pad);
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'center';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText(branchName, out.width / 2, qr.height + pad + 50);
    ctx.font = '22px sans-serif';
    ctx.fillText('Scan to order online', out.width / 2, qr.height + pad + 85);
    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `${businessName || 'store'}-${branchName}-qr.png`
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, '-');
    a.click();
  };
  if (!link) return null;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div
        ref={wrap}
        className="rounded-lg border border-gray-border p-2 bg-white"
      >
        <QRCodeCanvas
          value={link}
          size={512}
          style={{ width: 128, height: 128 }}
        />
      </div>
      <button type="button" className={btn} onClick={download}>
        <FaDownload aria-hidden="true" /> Download QR code
      </button>
    </div>
  );
};
