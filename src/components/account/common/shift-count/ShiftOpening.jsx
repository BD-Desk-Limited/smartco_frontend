'use client';
import React, { useEffect, useState } from 'react';
import { FaExclamationTriangle } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import {
  MaterialPicker,
  useMaterials,
} from '@/components/account/common/shift-issues/ShiftIssues';
import { fmt } from '@/components/account/common/stock-take/CountCard';
import StationPicker, { useChosenStation } from './StationPicker';
import {
  changeShiftOpeningService,
  fetchShiftOpeningService,
  shiftHandoverService,
} from '@/services/shiftServices';

/*
  The stock the shift started with, per work station: the last shift's closing count at each
  station, or the last stock take's WIP count at each (whichever is newer); what was not counted at
  a station shows as "Not at a station". Each station is taken over separately: staff choose
  their station, check the figures, and confirm or say what does not match (e.g. the seller the
  counter, production the kitchen). A manager changes or adds a figure at a station, with a reason
  (kept on the shift); that station checks it again.
    member: on the shift (signs for a station); manager: may change figures (sees every station);
    open: the shift is open
*/
const btn = 'h-9 px-3 rounded-md text-sm font-semibold disabled:opacity-50';
const field =
  'h-9 rounded-md border border-gray-border px-2 text-sm bg-white text-text-black';
const NONE = 'none'; // "Not at a station"
const when = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
const STATUS = {
  waiting: { label: 'to confirm', className: 'bg-amber-100 text-amber-800' },
  disputed: { label: 'disputed', className: 'bg-red-100 text-red-800' },
  confirmed: { label: 'confirmed', className: 'bg-green-100 text-green-800' },
};
const valueOf = (station) => station.area || NONE;

const sourceText = (o) =>
  o.source === 'shift'
    ? `From the closing of shift ${o.number}${o.at ? ` (${when(o.at)})` : ''}.`
    : o.source === 'stockTake'
      ? `From the WIP count of stock take ${o.number}${o.at ? ` (${when(o.at)})` : ''}.`
      : 'No earlier count: the shift starts from nothing at the work stations.';

const Handover = ({ shiftId, station, onDone }) => {
  const [disputing, setDisputing] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { handover } = station;
  const send = async (confirm) => {
    setBusy(true);
    setError('');
    const area = station.area || NONE;
    const r = await shiftHandoverService(
      shiftId,
      confirm ? { area, confirm: true } : { area, confirm: false, note }
    );
    setBusy(false);
    if (r.error) setError(r.error);
    else onDone(r.data);
  };
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-blue-50 border border-blue-200 text-text-black px-3 py-2 text-sm">
      <p>
        {handover.status === 'disputed'
          ? `Disputed by ${handover.by || 'staff'}: ${handover.note}. Check again and confirm once it is sorted.`
          : `Check the stock at ${station.name} against these figures, then confirm you take it over.`}
      </p>
      {disputing ? (
        <div className="flex flex-col gap-2">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="What does not match? e.g. Flour: 3 kg, not 5 kg"
            aria-label="What does not match"
            className="rounded-md border border-gray-border px-2 py-1 text-sm bg-white"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || !note.trim()}
              onClick={() => send(false)}
              className={`${btn} bg-red-600 text-white`}
            >
              Send to the managers
            </button>
            <button
              type="button"
              onClick={() => setDisputing(false)}
              className={`${btn} border border-gray-border bg-white`}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => send(true)}
            className={`${btn} bg-brand-blue text-white`}
          >
            It matches: I take it over
          </button>
          <button
            type="button"
            onClick={() => setDisputing(true)}
            className={`${btn} border border-red-300 text-red-700 bg-white`}
          >
            Something does not match
          </button>
        </div>
      )}
      {error && <p className="text-red-600">{error}</p>}
    </div>
  );
};

// a station's figure: one already there, or a material added to it
const ChangeFigure = ({ shiftId, stations, items, startArea, onDone }) => {
  const materials = useMaterials(shiftId, true);
  const [area, setArea] = useState(startArea || '');
  const [material, setMaterial] = useState('');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const current = (a, m) =>
    items.find((i) => (i.area || NONE) === a && i.material === m);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await changeShiftOpeningService(shiftId, {
      area,
      material,
      quantity: Number(quantity),
      reason,
    });
    setBusy(false);
    if (r.error) setError(r.error);
    else onDone(r.data);
  };
  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-2 text-sm">
      <label className="flex flex-col gap-1">
        <span className="text-xs text-text-gray">Station</span>
        <select
          value={area}
          onChange={(e) => {
            setArea(e.target.value);
            const item = current(e.target.value, material);
            if (material) setQuantity(item ? String(item.quantity) : '0');
          }}
          className={field}
        >
          <option value="">Choose</option>
          {stations.map((s) => (
            <option key={valueOf(s)} value={valueOf(s)}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-col gap-1 w-56">
        <span className="text-xs text-text-gray">
          Material (there already, or a new one)
        </span>
        <MaterialPicker
          materials={materials}
          value={material}
          onChange={(id) => {
            setMaterial(id);
            const item = current(area, id);
            setQuantity(item ? String(item.quantity) : id ? '0' : '');
          }}
        />
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-xs text-text-gray">Opening figure</span>
        <input
          type="number"
          min={0}
          step="any"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className={`${field} w-28`}
        />
      </label>
      <label className="flex flex-col gap-1 flex-1 min-w-48">
        <span className="text-xs text-text-gray">Why</span>
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
          placeholder="e.g. Recounted with the incoming staff"
          className={field}
        />
      </label>
      <button
        type="submit"
        disabled={
          busy || !area || !material || quantity === '' || !reason.trim()
        }
        className={`${btn} bg-brand-blue text-white`}
      >
        Save
      </button>
      {error && <p className="w-full text-red-600">{error}</p>}
    </form>
  );
};

const StationStock = ({ station, dark, showName }) => {
  const s = STATUS[station.handover.status];
  const muted = dark ? 'opacity-80' : 'text-text-gray';
  return (
    <div className="flex flex-col gap-1">
      {(showName || s) && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          {showName && <span className="font-semibold">{station.name}</span>}
          {s && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.className}`}
            >
              {s.label}
            </span>
          )}
          {station.handover.by && (
            <span className={`text-xs ${muted}`}>
              {station.handover.status === 'disputed'
                ? `by ${station.handover.by}: ${station.handover.note}`
                : `by ${station.handover.by} · ${when(station.handover.at)}`}
            </span>
          )}
        </p>
      )}
      {station.items.length ? (
        <table className="w-full text-sm">
          <tbody className="divide-y divide-gray-border">
            {station.items.map((i) => (
              <tr key={i.material}>
                <td className="py-1">{i.name}</td>
                <td className="py-1 text-right font-medium">
                  {fmt(i.quantity)} {i.unit}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className={`text-sm ${muted}`}>Nothing here to start with.</p>
      )}
    </div>
  );
};

const ShiftOpening = ({
  shiftId,
  member = false,
  manager = false,
  open = true,
  dark = false,
  onChanged,
}) => {
  const [data, setData] = useState({ key: null, value: null, error: null });
  const [changing, setChanging] = useState(false);
  // staff choose their station (remembered for the count); managers see every station at first
  const [chosen, choose] = useChosenStation(shiftId, member);

  useEffect(() => {
    let live = true;
    fetchShiftOpeningService(shiftId).then((r) => {
      if (live)
        setData({
          key: shiftId,
          value: r.data || null,
          error: r.error || null,
        });
    });
    return () => {
      live = false;
    };
  }, [shiftId]);

  if (data.key !== shiftId) return <Spinner />;
  if (data.error) return <p className="text-sm text-red-600">{data.error}</p>;
  const o = data.value;
  const updated = (value) => {
    setData({ key: shiftId, value, error: null });
    setChanging(false);
    onChanged?.();
  };
  const muted = dark ? 'opacity-80' : 'text-text-gray';
  const stations = o.stations || [];
  const station = stations.find((s) => valueOf(s) === chosen) || null;
  const options = stations.map((s) => ({
    value: valueOf(s),
    label: `${s.name}${STATUS[s.handover.status] ? ` · ${STATUS[s.handover.status].label}` : ''}`,
  }));

  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className={`text-xs ${muted}`}>{sourceText(o)}</p>
      {o.source === 'shift' && !o.counted && (
        <p className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 text-xs">
          <FaExclamationTriangle className="shrink-0" />
          That shift closed without a count: these are its expected figures, not
          counted ones.
        </p>
      )}

      {stations.length === 0 ? (
        <p className={muted}>
          There are no work stations at this branch. A manager adds one under
          Storage areas (kind: work station).
        </p>
      ) : (
        <StationPicker
          stations={options}
          value={chosen}
          onChange={choose}
          dark={dark}
          label={member ? 'Which station are you taking over?' : 'Work station'}
          allLabel={member ? null : 'All stations'}
        />
      )}

      {station ? (
        <>
          <StationStock station={station} dark={dark} />
          {open &&
            member &&
            station.items.length > 0 &&
            ['waiting', 'disputed', 'none'].includes(
              station.handover.status
            ) && (
              <Handover
                key={`${valueOf(station)}_${station.handover.status}`}
                shiftId={shiftId}
                station={station}
                onDone={updated}
              />
            )}
        </>
      ) : member ? (
        stations.length > 0 && (
          <p className={`text-xs ${muted}`}>
            Choose your station to see its stock and confirm it.
          </p>
        )
      ) : (
        <div className="flex flex-col gap-3">
          {stations.map((s) => (
            <StationStock key={valueOf(s)} station={s} dark={dark} showName />
          ))}
        </div>
      )}

      {o.changes.length > 0 && (
        <ul className={`text-xs ${muted} flex flex-col gap-0.5`}>
          {o.changes.map((c, i) => (
            <li key={i}>
              {c.by} changed {c.name} at {c.areaName}: {fmt(c.from)} →{' '}
              {fmt(c.to)} · {c.reason} · {when(c.at)}
            </li>
          ))}
        </ul>
      )}

      {open && manager && stations.length > 0 && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setChanging((v) => !v)}
            className="self-start text-xs text-brand-blue hover:underline"
          >
            {changing ? 'Cancel' : 'Change or add an opening figure'}
          </button>
          {changing && (
            <ChangeFigure
              shiftId={shiftId}
              stations={stations}
              items={o.items}
              startArea={chosen}
              onDone={updated}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default ShiftOpening;
