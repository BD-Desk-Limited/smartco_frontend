'use client';
import React, { useEffect, useRef, useState } from 'react';
import { FaImage, FaPlus } from 'react-icons/fa';
import { usePlan } from '@/utilities/planFeatures';
import UpgradeHint from '@/components/account/common/UpgradeHint';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import {
  fetchBrandsService,
  createBrandService,
  updateBrandService,
  deleteBrandService,
} from '@/services/companyServices';

/*
  Brands (My Profile > Company Information; Plus and up, admins): a business with more than one
  brand. Each branch shows one brand, or the business itself: the brand's name and logo on that
  branch's till and receipts, and its logo and banner in the online store (banners: Online store >
  Branding). Store links stay under the business's. A brand still shown by a branch can't be removed.
*/
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_NAME = 60;

const Logo = ({ url, size = 'h-12 w-12' }) => (
  <div
    className={`${size} shrink-0 overflow-hidden rounded-lg border border-gray-border bg-gray-shadow10 flex items-center justify-center`}
  >
    {url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" className="h-full w-full object-contain" />
    ) : (
      <FaImage className="h-5 w-5 text-text-gray" aria-hidden="true" />
    )}
  </div>
);

// the add / edit form. brand: null to add one
const BrandForm = ({ brand, branches, brands, onCancel, onSaved }) => {
  const [name, setName] = useState(brand?.name || '');
  const [chosen, setChosen] = useState(
    () => new Set((brand?.branches || []).map((b) => b._id))
  );
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const input = useRef(null);

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    // the preview of the picture just chosen (released when another is chosen)
    const t = setTimeout(() => setPreview(url), 0);
    return () => {
      clearTimeout(t);
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!TYPES.includes(f.type))
      return setError('Choose a JPEG, PNG or WebP picture.');
    if (f.size > 2 * 1024 * 1024) return setError('The logo is at most 2 MB.');
    setError(null);
    setRemoveLogo(false);
    setFile(f);
  };
  const toggle = (id) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const shownLogo = file ? preview : removeLogo ? null : brand?.logo || null;
  const brandName = (id) => brands.find((b) => b._id === id)?.name;

  const save = async () => {
    if (!name.trim()) return setError('Give the brand a name.');
    setBusy(true);
    setError(null);
    const payload = {
      name: name.trim(),
      ...(file ? { logo: file } : {}),
      ...(removeLogo && !file ? { removeLogo: true } : {}),
      branches: [...chosen],
    };
    const r = brand
      ? await updateBrandService(brand._id, payload)
      : await createBrandService(payload);
    setBusy(false);
    if (r.error) return setError(r.error);
    onSaved(r.data, r.message);
  };

  return (
    <div className="rounded-xl border border-brand-blue/40 bg-white p-4 flex flex-col gap-4">
      <p className="text-sm font-semibold text-text-black">
        {brand ? `Edit ${brand.name}` : 'New brand'}
      </p>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-semibold">Brand name</span>
        <input
          value={name}
          maxLength={MAX_NAME}
          onChange={(e) => setName(e.target.value)}
          className="h-10 rounded-md border border-gray-border px-3 max-w-sm"
        />
      </label>
      <div className="flex items-center gap-3 flex-wrap">
        <Logo url={shownLogo} size="h-16 w-16" />
        <div className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">Logo</span>
          <span>Square works best. JPEG, PNG or WebP, up to 2 MB.</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="rounded-md border border-gray-border px-3 py-1.5"
            >
              {shownLogo ? 'Change' : 'Add logo'}
            </button>
            {shownLogo && (
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setPreview(null);
                  setRemoveLogo(true);
                }}
                className="rounded-md border border-gray-border px-3 py-1.5"
              >
                Remove
              </button>
            )}
          </div>
          <input
            ref={input}
            type="file"
            accept={TYPES.join(',')}
            onChange={pick}
            className="hidden"
            aria-label="Choose the brand's logo"
          />
        </div>
      </div>
      <fieldset className="flex flex-col gap-1 text-sm">
        <legend className="font-semibold mb-1">
          Branches that show this brand
        </legend>
        {branches.map((b) => {
          const other =
            b.brand && b.brand !== brand?._id ? brandName(b.brand) : null;
          return (
            <label
              key={b._id}
              className="flex items-center gap-2 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={chosen.has(b._id)}
                onChange={() => toggle(b._id)}
                className="h-4 w-4 accent-brand-green"
              />
              {b.name}
              {other && !chosen.has(b._id) && (
                <span className="text-xs text-text-gray">(now {other})</span>
              )}
              {other && chosen.has(b._id) && (
                <span className="text-xs text-amber-700">
                  (moves from {other})
                </span>
              )}
            </label>
          );
        })}
        <span className="text-xs text-text-gray mt-1">
          Branches not ticked under any brand show the business itself.
        </span>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={save}
          className="rounded-md bg-brand-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy ? 'Saving…' : 'Save brand'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="rounded-md border border-gray-border px-4 py-2 text-sm"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};

const CompanyBrands = () => {
  const plan = usePlan();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null); // null | 'new' | brand
  const [message, setMessage] = useState(null);
  const [confirm, confirmModal] = useConfirm();

  useEffect(() => {
    let live = true;
    fetchBrandsService().then((r) => {
      if (!live) return;
      if (r.error) setError(r.error);
      else setData(r.data);
    });
    return () => {
      live = false;
    };
  }, []);

  if (error) return null; // not an admin, or offline: the section stays out of the way
  if (!data) return null;
  const has = !plan.name || plan.has('brands');
  if (!has && !data.brands.length)
    return (
      <section className="flex flex-col gap-2 border-t border-gray-border pt-5">
        <h3 className="text-sm font-semibold text-text-black">Brands</h3>
        <UpgradeHint feature="brands" compact />
      </section>
    );

  const saved = (next, text) => {
    setData(next);
    setEditing(null);
    setMessage({ text });
  };
  const remove = async (brand) => {
    const ok = await confirm({
      title: `Remove ${brand.name}?`,
      message: 'Its logo and banner are deleted too.',
      confirmText: 'Remove',
      danger: true,
    });
    if (!ok) return;
    const r = await deleteBrandService(brand._id);
    if (r.error) return setMessage({ error: true, text: r.error });
    saved(r.data, r.message);
  };

  return (
    <section className="flex flex-col gap-3 border-t border-gray-border pt-5">
      {confirmModal}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold text-text-black">Brands</h3>
          <p className="text-sm max-w-xl">
            For a business with more than one brand: each branch shows its
            brand&apos;s name and logo on the till, on receipts and in the
            online store (each brand&apos;s banner is set in Online store ›
            Branding). Store links stay under your business.
          </p>
        </div>
        {data.canEdit && has && !editing && (
          <button
            type="button"
            onClick={() => {
              setMessage(null);
              setEditing('new');
            }}
            className="flex items-center gap-2 rounded-md bg-brand-blue px-4 py-2 text-sm font-semibold text-white"
          >
            <FaPlus aria-hidden="true" /> Add brand
          </button>
        )}
      </div>
      {!has && (
        <p className="text-sm text-amber-700">
          Your plan no longer includes brands: every branch shows the business
          until you move back to Plus or above. Your brands are kept.
        </p>
      )}
      {message && (
        <p
          role={message.error ? 'alert' : 'status'}
          className={`text-sm ${message.error ? 'text-red-600' : 'text-green-700'}`}
        >
          {message.text}
        </p>
      )}
      {editing === 'new' && (
        <BrandForm
          brand={null}
          branches={data.branches}
          brands={data.brands}
          onCancel={() => setEditing(null)}
          onSaved={saved}
        />
      )}
      {data.brands.length === 0 && editing !== 'new' && (
        <p className="text-sm">No brands: every branch shows the business.</p>
      )}
      <ul className="flex flex-col gap-2">
        {data.brands.map((b) =>
          editing?._id === b._id ? (
            <li key={b._id}>
              <BrandForm
                brand={b}
                branches={data.branches}
                brands={data.brands}
                onCancel={() => setEditing(null)}
                onSaved={saved}
              />
            </li>
          ) : (
            <li
              key={b._id}
              className="flex items-center gap-3 rounded-xl border border-gray-border p-3"
            >
              <Logo url={b.logo} />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-text-black truncate">
                  {b.name}
                </p>
                <p className="text-xs">
                  {b.branches.length
                    ? b.branches.map((x) => x.name).join(', ')
                    : 'No branch shows it yet'}
                </p>
              </div>
              {data.canEdit && has && !editing && (
                <button
                  type="button"
                  onClick={() => {
                    setMessage(null);
                    setEditing(b);
                  }}
                  className="rounded-md border border-gray-border px-3 py-1.5 text-sm"
                >
                  Edit
                </button>
              )}
              {data.canEdit && !editing && (
                <button
                  type="button"
                  onClick={() => remove(b)}
                  className="rounded-md border border-gray-border px-3 py-1.5 text-sm"
                >
                  Remove
                </button>
              )}
            </li>
          )
        )}
      </ul>
    </section>
  );
};

export default CompanyBrands;
