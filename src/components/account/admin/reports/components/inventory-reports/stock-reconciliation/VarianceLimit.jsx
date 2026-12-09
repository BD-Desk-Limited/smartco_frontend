'use client';
import React, { useEffect, useState } from 'react';
import {
  fetchStockTakeSettingsService,
  saveStockTakeSettingsService,
} from '@/services/stockTakeServices';

/*
  The company's variance limit: when a counted figure differs from what was expected by more than
  this % (either way), the reviewer must give a reason (or ask for a recount) before posting.
  Admins set it; managers see it. Default 5%.
*/
const VarianceLimit = () => {
  const [setting, setSetting] = useState(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let live = true;
    fetchStockTakeSettingsService().then((r) => {
      if (!live) return;
      if (r.error) setMessage({ error: true, text: r.error });
      else {
        setSetting(r.data);
        setDraft(String(r.data.reasonPercent));
      }
    });
    return () => {
      live = false;
    };
  }, []);

  if (!setting) {
    return message ? (
      <p className="text-sm text-error">{message.text}</p>
    ) : null;
  }

  const value = Number(draft);
  const valid = draft.trim() !== '' && value >= 0 && value <= 100;
  const save = async () => {
    setBusy(true);
    setMessage(null);
    const r = await saveStockTakeSettingsService({ reasonPercent: value });
    setBusy(false);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    setSetting(r.data);
    setDraft(String(r.data.reasonPercent));
    setMessage({ error: false, text: 'Saved.' });
  };

  return (
    <div className="flex flex-col gap-2 text-sm text-text-black">
      <p className="text-xs text-text-gray">
        When a counted item differs from what was expected by more than this,
        either way, the reviewer must give a reason (or recount it) before the
        stock take can be posted.
      </p>
      {setting.canEdit ? (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2">
            <span>Ask for a reason over ±</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              max={100}
              step="any"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-label="Variance limit, percent"
              className="h-9 w-20 rounded-md border border-gray-border px-2"
            />
            <span>%</span>
          </label>
          <button
            type="button"
            onClick={save}
            disabled={busy || !valid || value === setting.reasonPercent}
            className="h-9 px-4 rounded-md bg-brand-blue text-white disabled:opacity-40"
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      ) : (
        <p>
          A reason is needed over <b>±{setting.reasonPercent}%</b>. Your admin
          sets this.
        </p>
      )}
      {message && (
        <p
          role="status"
          className={`text-sm ${message.error ? 'text-error' : 'text-green-700'}`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
};

export default VarianceLimit;
