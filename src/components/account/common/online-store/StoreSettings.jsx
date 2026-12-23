'use client';
import React, { useState } from 'react';
import {
  copyBranchSettingsService,
  setBranchSettingsService,
} from '@/services/onlineStoreServices';
import { Switch } from './storeStatus';

/*
  A branch's Store settings tab (backend: utilities/storeRules.js): opening hours, pick-up times,
  who pays the service fee, how online orders reach the till, and how made-to-order items reach the
  kitchen. Managers set their own branches; admins every branch, and can copy one branch's settings
  to others. Nothing saved yet: the defaults show. The last save shows who made it and when.
*/
const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const WEEK = [1, 2, 3, 4, 5, 6, 0]; // shown Monday first
const btn =
  'rounded-lg border border-gray-border px-3 py-1.5 text-sm hover:bg-background-1 disabled:opacity-50';
const primary =
  'rounded-lg bg-brand-green text-white px-4 py-1.5 text-sm disabled:opacity-50';
const input = 'rounded-lg border border-gray-border px-2 py-1 text-sm';

const naira = (n) =>
  `₦${Number(n).toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const when = (at) =>
  new Date(at).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const Card = ({ title, about, children }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-3">
    <div>
      <h3 className="font-semibold">{title}</h3>
      {about && <p className="text-xs text-text-gray">{about}</p>}
    </div>
    {children}
  </div>
);

// a whole number of minutes (or days), typed as text so it can be cleared while typing
const NumberField = ({ label, help, value, onChange, min, max, unit }) => (
  <label className="flex flex-col gap-1 text-sm">
    <span className="font-medium">{label}</span>
    <span className="flex items-center gap-2">
      <input
        type="number"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${input} w-24`}
      />
      {unit && <span className="text-text-gray">{unit}</span>}
    </span>
    {help && <span className="text-xs text-text-gray">{help}</span>}
  </label>
);

const Choice = ({ name, checked, onChange, title, about }) => (
  <label
    className={`flex cursor-pointer gap-2 rounded-lg border p-2 ${checked ? 'border-brand-green bg-green-50' : 'border-gray-border'}`}
  >
    <input
      type="radio"
      name={name}
      checked={checked}
      onChange={onChange}
      className="mt-1"
    />
    <span className="flex flex-col">
      <span className="text-sm font-medium">{title}</span>
      {about && <span className="text-xs text-text-gray">{about}</span>}
    </span>
  </label>
);

const asDraft = (v) => ({
  ...v,
  hours: v.hours.map((h) => ({ ...h })),
  cutoff: v.cutoff || '',
  leadMinutes: String(v.leadMinutes),
  daysAhead: String(v.daysAhead),
  slotCap: String(v.slotCap),
  popupMinutes: String(v.popupMinutes),
  noShowMinutes: String(v.noShowMinutes ?? 120),
  bigOrderQty: String(v.bigOrderQty ?? 0),
  approveMinutes: String(v.approveMinutes ?? 30),
  acceptMinutes: String(v.acceptMinutes),
  payMinutes: String(v.payMinutes),
});
const NUMBER_FIELDS = [
  'leadMinutes',
  'daysAhead',
  'slotCap',
  'popupMinutes',
  'noShowMinutes',
  'bigOrderQty',
  'approveMinutes',
  'acceptMinutes',
  'payMinutes',
];
const toSend = (d) => ({
  ...Object.fromEntries(NUMBER_FIELDS.map((k) => [k, Number(d[k])])),
  hours: d.hours,
  cutoff: d.cutoff || null,
  slotMinutes: Number(d.slotMinutes),
  passFee: d.passFee,
  kitchen: d.kitchen,
});

const StoreSettings = ({ branch, settings, confirm, onSaved }) => {
  const [draft, setDraft] = useState(() => asDraft(settings.values));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [copying, setCopying] = useState(false);
  const [copyTo, setCopyTo] = useState(() => new Set());
  const dirty =
    JSON.stringify(toSend(draft)) !==
    JSON.stringify(toSend(asDraft(settings.values)));
  const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  const setDay = (day, change) =>
    setDraft((d) => ({
      ...d,
      hours: d.hours.map((h) => (h.day === day ? { ...h, ...change } : h)),
    }));
  const { limits } = settings;

  const run = async (fn) => {
    setBusy(true);
    setError(null);
    const response = await fn();
    setBusy(false);
    if (response.error) {
      setError(response.error);
      return false;
    }
    onSaved(response.data, response.message);
    return true;
  };
  const save = () =>
    run(() =>
      setBranchSettingsService(branch._id, { settings: toSend(draft) })
    );
  const reset = async () => {
    const yes = await confirm({
      title: 'Back to the defaults',
      message: `Put ${branch.name}'s store settings back to the defaults? Opening hours go back to the branch's own hours.`,
      confirmText: 'Use the defaults',
      danger: true,
    });
    if (yes) run(() => setBranchSettingsService(branch._id, { reset: true }));
  };
  const copy = async () => {
    const names = settings.otherBranches
      .filter((b) => copyTo.has(b._id))
      .map((b) => b.name);
    const yes = await confirm({
      title: 'Copy the settings',
      message: `Replace the store settings at ${names.join(', ')} with ${branch.name}'s saved settings?`,
      confirmText: 'Copy',
      danger: true,
    });
    if (!yes) return;
    if (await run(() => copyBranchSettingsService(branch._id, [...copyTo]))) {
      setCopying(false);
      setCopyTo(new Set());
    }
  };
  const monday = draft.hours.find((h) => h.day === 1);

  return (
    <div className="flex flex-col gap-4 p-3">
      <p className="text-xs text-text-gray">
        {settings.saved
          ? `Last changed by ${settings.updatedBy}${settings.updatedAt ? ` on ${when(settings.updatedAt)}` : ''}.`
          : 'Nothing saved yet: these are the defaults. Change what you need and save.'}
      </p>

      <Card
        title="Opening hours"
        about="When customers can order for pick-up. Closed every day means the store can't go live."
      >
        <div className="flex flex-col divide-y divide-gray-border">
          {WEEK.map((day) => {
            const h = draft.hours.find((x) => x.day === day);
            return (
              <div
                key={day}
                className="flex flex-wrap items-center gap-3 py-1.5 text-sm"
              >
                <span className="w-24 font-medium">{DAYS[day]}</span>
                <Switch
                  on={h.open}
                  onChange={(open) => setDay(day, { open })}
                  label={`${DAYS[day]} open`}
                />
                {h.open ? (
                  <span className="flex items-center gap-2">
                    <input
                      type="time"
                      value={h.from}
                      onChange={(e) => setDay(day, { from: e.target.value })}
                      aria-label={`${DAYS[day]} opens`}
                      className={input}
                    />
                    <span className="text-text-gray">to</span>
                    <input
                      type="time"
                      value={h.to}
                      onChange={(e) => setDay(day, { to: e.target.value })}
                      aria-label={`${DAYS[day]} closes`}
                      className={input}
                    />
                  </span>
                ) : (
                  <span className="text-text-gray">Closed</span>
                )}
              </div>
            );
          })}
        </div>
        <div>
          <button
            type="button"
            className={btn}
            onClick={() =>
              setDraft((d) => ({
                ...d,
                hours: d.hours.map((h) => ({ ...monday, day: h.day })),
              }))
            }
          >
            Use Monday’s hours every day
          </button>
        </div>
      </Card>

      <Card
        title="Pick-up times"
        about="What customers can choose when they book a pick-up."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label="Earliest pick-up"
            unit="minutes after ordering"
            help="Made-to-order items add their preparation time on top."
            value={draft.leadMinutes}
            min={limits.leadMinutes.min}
            max={limits.leadMinutes.max}
            onChange={(v) => set('leadMinutes', v)}
          />
          <NumberField
            label="Book ahead"
            unit="days"
            help="0: today only."
            value={draft.daysAhead}
            min={limits.daysAhead.min}
            max={limits.daysAhead.max}
            onChange={(v) => set('daysAhead', v)}
          />
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Same-day orders stop at</span>
            <span className="flex items-center gap-2">
              <input
                type="time"
                value={draft.cutoff}
                onChange={(e) => set('cutoff', e.target.value)}
                className={input}
              />
              {draft.cutoff && (
                <button
                  type="button"
                  className="text-xs text-brand-blue hover:underline"
                  onClick={() => set('cutoff', '')}
                >
                  At closing time
                </button>
              )}
            </span>
            <span className="text-xs text-text-gray">
              {draft.cutoff
                ? 'After this, customers can only book for another day.'
                : 'Empty: until closing time.'}
            </span>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Pick-up slots</span>
            <select
              value={draft.slotMinutes}
              onChange={(e) => set('slotMinutes', Number(e.target.value))}
              className={`${input} w-40`}
            >
              {limits.slotMinutes.map((m) => (
                <option key={m} value={m}>
                  Every {m} minutes
                </option>
              ))}
            </select>
          </label>
          <NumberField
            label="Orders per slot"
            unit="at most"
            help="0: no limit. A full slot isn't offered."
            value={draft.slotCap}
            min={limits.slotCap.min}
            max={limits.slotCap.max}
            onChange={(v) => set('slotCap', v)}
          />
        </div>
      </Card>

      <Card
        title="Service fee"
        about="Every online payment has a service fee for processing it. Choose who pays it."
      >
        <div className="grid gap-2 sm:grid-cols-2">
          <Choice
            name="passFee"
            checked={!draft.passFee}
            onChange={() => set('passFee', false)}
            title="Your store pays it"
            about="Customers pay your prices. The fee comes out of what you receive."
          />
          <Choice
            name="passFee"
            checked={draft.passFee}
            onChange={() => set('passFee', true)}
            title="The customer pays it"
            about="Added at checkout as a “Service fee” line, so you receive your full price."
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-text-gray">
                <th className="px-2 py-1 font-medium">Order of</th>
                <th className="px-2 py-1 font-medium text-right">
                  Customer pays
                </th>
                <th className="px-2 py-1 font-medium text-right">
                  Service fee
                </th>
                <th className="px-2 py-1 font-medium text-right">
                  You receive
                </th>
              </tr>
            </thead>
            <tbody>
              {settings.feeExamples.map((x) => {
                const v = draft.passFee ? x.customer : x.store;
                return (
                  <tr key={x.price} className="border-t border-gray-border">
                    <td className="px-2 py-1">{naira(x.price)}</td>
                    <td className="px-2 py-1 text-right">
                      {naira(v.customerPays)}
                    </td>
                    <td className="px-2 py-1 text-right">
                      {naira(v.serviceFee)}
                      <span className="block text-[10px] text-text-gray">
                        {draft.passFee ? 'paid by the customer' : 'paid by you'}
                      </span>
                    </td>
                    <td className="px-2 py-1 text-right font-medium">
                      {naira(v.storeGets)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card
        title="Online orders at the till"
        about="How online orders reach your cashiers, and what happens to orders nobody collects."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label="Booked orders pop up"
            unit="minutes before pick-up"
            help="Orders for “now” pop up straight away."
            value={draft.popupMinutes}
            min={limits.popupMinutes.min}
            max={limits.popupMinutes.max}
            onChange={(v) => set('popupMinutes', v)}
          />
          <NumberField
            label="Not collected: a no-show after"
            unit="minutes past pick-up"
            help="A paid order nobody collects by then is marked a no-show. The customer is refunded less the service charge (they bear it), and is told. A manager can mark it sooner from the till."
            value={draft.noShowMinutes}
            min={limits.noShowMinutes?.min ?? 15}
            max={limits.noShowMinutes?.max ?? 1440}
            onChange={(v) => set('noShowMinutes', v)}
          />
          <NumberField
            label="Big orders need a manager's OK above"
            unit="of one product (0: never)"
            help="An order with more than this of any one product goes to this branch's managers (and the admins) to accept or refuse before the customer pays. They see it in the online store's Big orders tab and the bell."
            value={draft.bigOrderQty}
            min={limits.bigOrderQty?.min ?? 0}
            max={limits.bigOrderQty?.max ?? 999}
            onChange={(v) => set('bigOrderQty', v)}
          />
          <NumberField
            label="Time to answer a big order"
            unit="minutes"
            help="Not answered in time: the order is refused and the customer told. Give managers time to check stock and timing."
            value={draft.approveMinutes}
            min={limits.approveMinutes?.min ?? 5}
            max={limits.approveMinutes?.max ?? 1440}
            onChange={(v) => set('approveMinutes', v)}
          />
          <NumberField
            label="Time to accept a “now” order"
            unit="minutes"
            help="Not accepted in time: it is declined, the customer is told and the manager notified."
            value={draft.acceptMinutes}
            min={limits.acceptMinutes.min}
            max={limits.acceptMinutes.max}
            onChange={(v) => set('acceptMinutes', v)}
          />
          <NumberField
            label="Time for the customer to pay"
            unit="minutes after accepting"
            help="Not paid in time: the order is cancelled."
            value={draft.payMinutes}
            min={limits.payMinutes.min}
            max={limits.payMinutes.max}
            onChange={(v) => set('payMinutes', v)}
          />
        </div>
      </Card>

      <Card
        title="Made-to-order items and the kitchen"
        about={`Made-to-order items are the listed products marked “Made to order” in the product form: ${settings.madeToOrder} at this branch now. Used by the kitchen screens of the waiting system (Premium plan).`}
      >
        <div className="grid gap-2 sm:grid-cols-2">
          <Choice
            name="kitchen"
            checked={draft.kitchen === 'auto'}
            onChange={() => set('kitchen', 'auto')}
            title="Send to the kitchen automatically"
            about="As soon as the order is paid, online or at the till. Nothing is made before it is paid."
          />
          <Choice
            name="kitchen"
            checked={draft.kitchen === 'manual'}
            onChange={() => set('kitchen', 'manual')}
            title="The cashier sends them"
            about="A “Send to kitchen” button on the order, once it is paid."
          />
        </div>
      </Card>

      {error && <p className="text-sm text-red-700">{error}</p>}

      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-gray-border bg-white p-3 shadow-sm">
        <button
          type="button"
          className={primary}
          disabled={busy || !dirty}
          onClick={save}
        >
          {busy ? 'Saving…' : 'Save settings'}
        </button>
        <button
          type="button"
          className={btn}
          disabled={busy || !dirty}
          onClick={() => setDraft(asDraft(settings.values))}
        >
          Undo changes
        </button>
        {settings.saved && (
          <button type="button" className={btn} disabled={busy} onClick={reset}>
            Back to the defaults
          </button>
        )}
        {settings.canCopy && settings.otherBranches.length > 0 && (
          <button
            type="button"
            className={`${btn} ml-auto`}
            disabled={busy}
            onClick={() => setCopying(!copying)}
            aria-expanded={copying}
          >
            Copy to other branches
          </button>
        )}
        {dirty && (
          <span className="w-full text-xs text-amber-800">
            You have changes that aren’t saved.
          </span>
        )}
        {copying && (
          <div className="w-full flex flex-col gap-2 border-t border-gray-border pt-2">
            <p className="text-xs text-text-gray">
              {dirty
                ? 'Save your changes first: the saved settings are what is copied.'
                : `Copy ${branch.name}’s saved settings, hours included, to:`}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {settings.otherBranches.map((b) => (
                <label key={b._id} className="flex items-center gap-1 text-sm">
                  <input
                    type="checkbox"
                    checked={copyTo.has(b._id)}
                    onChange={() =>
                      setCopyTo((s) => {
                        const next = new Set(s);
                        if (next.has(b._id)) next.delete(b._id);
                        else next.add(b._id);
                        return next;
                      })
                    }
                  />
                  {b.name}
                </label>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className={btn}
                onClick={() =>
                  setCopyTo(new Set(settings.otherBranches.map((b) => b._id)))
                }
              >
                All
              </button>
              <button
                type="button"
                className={primary}
                disabled={busy || dirty || !copyTo.size}
                onClick={copy}
              >
                Copy
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StoreSettings;
