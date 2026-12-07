'use client';
import React, { useEffect, useState } from 'react';
import { FaBoxOpen, FaPen, FaPlus, FaTrashAlt } from 'react-icons/fa';
import BarcodeField from '@/components/account/common/BarcodeField';
import Spinner from '@/components/account/common/Spinner';
import { barcodeProblem, cleanBarcode } from '@/utilities/barcode';
import {
  addMaterialPackService,
  fetchMaterialPacksService,
  removeMaterialPackService,
  updateMaterialPackService,
} from '@/services/stockSetupServices';
import { packLabel } from '@/utilities/packs';
import UpgradeHint from '@/components/account/common/UpgradeHint';
import { usePlan } from '@/utilities/planFeatures';
import { useConfirm } from '@/components/account/common/ConfirmModal';

/*
  A material's pack sizes, e.g. "Box of 120" = 120 pcs. Used on purchases ("5 × Box of 250") and in
  stock counts ("3 boxes + 15 pcs"). A pack can have its own barcode, so scanning the box adds the
  whole box. Two boxes of different sizes are two packs.
  Each pack is used at some branches, or at every branch (only admins make those). Admins with
  Materials Management change any; a branch manager adds packs for their own branches (e.g. what
  they buy on the open market) and changes only those. The server says what each person may do.
*/
const EMPTY = { name: '', quantity: '', barcode: '', branches: [], all: false };

const PackForm = ({
  draft,
  setDraft,
  info,
  busy,
  onSave,
  onCancel,
  saveLabel,
}) => {
  const unit = info.unit;
  const toggle = (id) =>
    setDraft({
      ...draft,
      branches: draft.branches.includes(id)
        ? draft.branches.filter((b) => b !== id)
        : [...draft.branches, id],
    });
  return (
    <div className="flex flex-col gap-3 rounded-md bg-gray-50 border border-gray-border p-3">
      <div className="grid grid-cols-[1fr_8rem] gap-2 items-end">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Name</span>
          <input
            value={draft.name}
            maxLength={40}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="e.g. Box of 120"
            className="h-9 rounded-md border border-gray-border px-2 bg-white"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Holds</span>
          <span className="flex items-center gap-1">
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={draft.quantity}
              onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}
              placeholder="0"
              className="h-9 w-full rounded-md border border-gray-border px-2 bg-white"
            />
            <span className="text-xs text-text-gray whitespace-nowrap">
              {unit}
            </span>
          </span>
        </label>
        <div className="col-span-2">
          <BarcodeField
            label="Pack barcode"
            value={draft.barcode}
            onChange={(barcode) => setDraft({ ...draft, barcode })}
            bad={Boolean(barcodeProblem(cleanBarcode(draft.barcode)))}
          />
        </div>
      </div>
      <fieldset className="flex flex-col gap-1 text-sm">
        <legend className="font-medium mb-1">Used at</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {info.allBranchesAllowed && (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.all}
                onChange={(e) => setDraft({ ...draft, all: e.target.checked })}
              />
              Every branch
            </label>
          )}
          {!draft.all &&
            info.branches.map((b) => (
              <label key={b._id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.branches.includes(b._id)}
                  onChange={() => toggle(b._id)}
                />
                {b.name}
              </label>
            ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-9 px-3 text-sm text-text-gray hover:underline"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={busy}
          className="h-9 px-4 rounded-md bg-brand-blue text-white text-sm disabled:opacity-50"
        >
          {busy ? 'Saving…' : saveLabel}
        </button>
      </div>
    </div>
  );
};

const MaterialPacks = ({ materialId }) => {
  const [askConfirm, confirmModal] = useConfirm();
  const [info, setInfo] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [form, setForm] = useState(null); // { id: null (new) | packId, draft }
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let live = true;
    fetchMaterialPacksService(materialId).then((response) => {
      if (!live) return;
      if (response.error) setLoadError(response.error);
      else setInfo(response.data);
    });
    return () => {
      live = false;
    };
  }, [materialId]);

  if (loadError) return <p className="text-sm text-error">{loadError}</p>;
  if (!info) return <Spinner />;
  const unit = info.unit;

  const startAdd = () => {
    setMessage(null);
    setForm({
      id: null,
      draft: {
        ...EMPTY,
        all: info.allBranchesAllowed,
        // a manager with one branch: it is the one
        branches: info.branches.length === 1 ? [info.branches[0]._id] : [],
      },
    });
  };
  const startEdit = (p) => {
    setMessage(null);
    setForm({
      id: p._id,
      draft: {
        name: p.name,
        quantity: String(p.quantity),
        barcode: p.barcode || '',
        branches: p.branches.map((b) => b._id),
        all: p.allBranches,
      },
    });
  };

  const done = (response) => {
    setBusy(false);
    if (response.error) {
      setMessage({ error: true, text: response.error });
      return;
    }
    setInfo({ ...info, packs: response.data });
    setForm(null);
    setMessage({ error: false, text: response.message });
  };

  const save = async () => {
    const d = form.draft;
    if (!d.name.trim()) {
      return setMessage({ error: true, text: 'Give the pack a name.' });
    }
    if (!(Number(d.quantity) > 0)) {
      return setMessage({
        error: true,
        text: `How many ${unit || 'units'} are in one ${d.name.trim()}?`,
      });
    }
    const problem = barcodeProblem(cleanBarcode(d.barcode));
    if (problem) return setMessage({ error: true, text: problem });
    if (!d.all && !d.branches.length) {
      return setMessage({
        error: true,
        text: 'Choose the branches this pack is used at.',
      });
    }
    const body = {
      name: d.name.trim(),
      quantity: Number(d.quantity),
      barcode: cleanBarcode(d.barcode),
      branches: d.all ? [] : d.branches,
    };
    setBusy(true);
    setMessage(null);
    done(
      form.id
        ? await updateMaterialPackService(materialId, form.id, body)
        : await addMaterialPackService(materialId, body)
    );
  };

  const remove = async (p) => {
    if (
      !(await askConfirm(
        `Remove ${p.name}? Purchases already made in it keep showing it.`
      ))
    ) {
      return;
    }
    setBusy(true);
    setMessage(null);
    done(await removeMaterialPackService(materialId, p._id));
  };

  return (
    <section className="flex flex-col gap-3 rounded-md border border-gray-border p-3 md:p-4 text-text-black">
      {confirmModal}
      <div>
        <h2 className="font-semibold flex items-center gap-2">
          <FaBoxOpen className="text-brand-blue" /> Pack sizes
        </h2>
        <p className="text-xs text-text-gray">
          How this material comes packed, e.g. &quot;Box of 120&quot;. Used when
          recording purchases and counting stock. Give a pack its own barcode
          and scanning the box adds the whole box.
        </p>
      </div>

      {info.packs.length === 0 ? (
        <p className="text-sm text-text-gray">No pack sizes yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-gray-border">
          {info.packs.map((p) =>
            form?.id === p._id ? (
              <li key={p._id} className="py-2">
                <PackForm
                  draft={form.draft}
                  setDraft={(draft) => setForm({ ...form, draft })}
                  info={info}
                  busy={busy}
                  onSave={save}
                  onCancel={() => setForm(null)}
                  saveLabel="Save"
                />
              </li>
            ) : (
              <li
                key={p._id}
                className="py-2 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <span className="flex flex-col">
                  <span className="font-semibold">{packLabel(p, unit)}</span>
                  <span className="text-xs text-text-gray">
                    {p.allBranches
                      ? 'Every branch'
                      : p.branches.map((b) => b.name).join(', ')}
                    {p.barcode && (
                      <span className="ml-2 font-mono">{p.barcode}</span>
                    )}
                  </span>
                </span>
                {p.editable ? (
                  <span className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(p)}
                      disabled={busy}
                      aria-label={`Edit ${p.name}`}
                      className="h-8 w-8 rounded-md border border-gray-border flex items-center justify-center"
                    >
                      <FaPen />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(p)}
                      disabled={busy}
                      aria-label={`Remove ${p.name}`}
                      className="h-8 w-8 rounded-md border border-red-300 text-red-700 flex items-center justify-center"
                    >
                      <FaTrashAlt />
                    </button>
                  </span>
                ) : (
                  info.canAdd && (
                    <span className="text-[11px] text-text-gray">
                      Set by an admin
                    </span>
                  )
                )}
              </li>
            )
          )}
        </ul>
      )}

      {form && form.id === null ? (
        <PackForm
          draft={form.draft}
          setDraft={(draft) => setForm({ ...form, draft })}
          info={info}
          busy={busy}
          onSave={save}
          onCancel={() => setForm(null)}
          saveLabel="Add pack size"
        />
      ) : (
        info.canAdd && (
          <button
            type="button"
            onClick={startAdd}
            className="self-start h-9 px-3 rounded-md border border-brand-blue text-brand-blue text-sm flex items-center gap-2"
          >
            <FaPlus /> Add a pack size
          </button>
        )
      )}
      {message && (
        <p
          role="status"
          className={`text-sm ${message.error ? 'text-error' : 'text-green-700'}`}
        >
          {message.text}
        </p>
      )}
    </section>
  );
};

// pack sizes need the pack_sizes plan feature: without it, a one-line upgrade hint
const MaterialPacksOnPlan = (props) => {
  const plan = usePlan();
  if (plan.name && !plan.has('pack_sizes')) {
    return (
      <div className="py-2">
        <UpgradeHint feature="pack_sizes" compact />
      </div>
    );
  }
  return <MaterialPacks {...props} />;
};

export default MaterialPacksOnPlan;
