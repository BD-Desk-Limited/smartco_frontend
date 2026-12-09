'use client';
import React, { useEffect, useState } from 'react';
import { FaArrowLeft, FaCheck, FaTimes } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { fetchConversionDetailService } from '@/services/reportServices';
import {
  approveConversionService,
  rejectConversionService,
} from '@/services/conversionServices';
import { formatCount, formatMoney } from '../../../reportFormat';

/*
  Drill-in from Material Conversions (or from an item's page): one conversion in full. Each
  ingredient: the recipe, the total used (waste included), how much was wasted and what it cost, the
  good part against the recipe, and the batches it came from; the batch it made; who made it and who
  approved or rejected it. A branch manager can approve a waiting one (its stock moves then) or
  reject it with a reason. The material made and each ingredient open their own stock page.
*/
const qty = (n) => formatCount(n);
const signed = (n) => `${n > 0 ? '+' : ''}${qty(n)}`;
const when = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
const STATUS = {
  approved: { label: 'Approved', className: 'bg-green-100 text-green-800' },
  pending: {
    label: 'Waiting for approval',
    className: 'bg-amber-100 text-amber-800',
  },
  rejected: { label: 'Rejected', className: 'bg-red-100 text-red-800' },
};

const ConversionDetail = ({ id, onBack, openDetail }) => {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ key: null, data: null, error: null });
  const [busy, setBusy] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let live = true;
    fetchConversionDetailService(id).then((response) => {
      if (live) {
        setResult({
          key: `${id}:${version}`,
          data: response.data || null,
          error: response.error || null,
        });
      }
    });
    return () => {
      live = false;
    };
  }, [id, version]);

  const data = result.data;
  const loading = result.key !== `${id}:${version}`;
  const money = (v) => formatMoney(v, data?.currency);
  const openStock = (material) =>
    openDetail('material-stock-levels', {
      kind: 'stock',
      itemKind: 'material',
      item: material,
      branch: data.branch,
    });

  const review = async (action) => {
    setMessage(null);
    if (action === 'reject' && !reason.trim()) {
      setMessage({ error: true, text: 'Say why it is rejected.' });
      return;
    }
    setBusy(action);
    const response =
      action === 'approve'
        ? await approveConversionService(id)
        : await rejectConversionService(id, reason.trim());
    setBusy(null);
    if (response.error) {
      setMessage({ error: true, text: response.error });
      return;
    }
    setMessage({ error: false, text: response.message });
    setRejecting(false);
    setVersion((v) => v + 1);
  };

  const back = (
    <button
      type="button"
      onClick={onBack}
      className="self-start flex items-center gap-2 text-sm text-brand-blue hover:underline"
    >
      <FaArrowLeft /> Back
    </button>
  );

  if (loading && !data) return <Spinner />;
  if (!data) {
    return (
      <div className="flex flex-col gap-3 p-2 md:p-4">
        {back}
        <ErrorInterface error={result.error || 'Could not load it.'} />
      </div>
    );
  }

  const status = STATUS[data.status] || STATUS.pending;

  return (
    <div className="flex flex-col gap-3 p-2 md:p-4">
      {back}
      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-text-gray">
              Conversion · {data.branch.name} · {when(data.createdAt)}
            </p>
            <h2 className="text-xl font-semibold">
              Made {qty(data.quantity)} {data.material.unit}{' '}
              <button
                type="button"
                onClick={() => openStock(data.material)}
                className="uppercase text-brand-blue hover:underline"
              >
                {data.material.name}
              </button>
            </h2>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
          >
            {status.label}
          </span>
        </div>

        <dl className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <div>
            <dt className="text-[11px] text-text-gray">Made by</dt>
            <dd className="font-medium">{data.madeBy || '—'}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-text-gray">
              {data.status === 'rejected' ? 'Rejected by' : 'Approved by'}
            </dt>
            <dd className="font-medium">
              {data.status === 'approved'
                ? `${data.approvedBy || '—'}, ${when(data.approvedAt)}`
                : data.status === 'rejected'
                  ? `${data.rejectedBy || '—'}, ${when(data.rejectedAt)}`
                  : 'Not yet'}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-text-gray">Ingredients cost</dt>
            <dd className="font-medium">
              {data.status === 'approved'
                ? `${money(data.cost)} (${money(data.unitCost)} / ${data.material.unit || 'unit'})`
                : 'When approved'}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-text-gray">Expires</dt>
            <dd className="font-medium">{when(data.expiryDate)}</dd>
          </div>
          {data.batch && (
            <div>
              <dt className="text-[11px] text-text-gray">Batch made</dt>
              <dd className="font-medium">
                <span className="font-mono">{data.batch.number}</span> · balance{' '}
                {qty(data.batch.balance)} of {qty(data.batch.quantity)}
              </dd>
            </div>
          )}
          {data.wasteCost > 0 && (
            <div>
              <dt className="text-[11px] text-text-gray">Waste</dt>
              <dd className="font-medium text-error">
                {money(data.wasteCost)}
              </dd>
            </div>
          )}
        </dl>

        {(data.note || data.wasteNote || data.reviewNote) && (
          <div className="flex flex-col gap-1 text-sm">
            {data.note && <p>Note: {data.note}</p>}
            {data.wasteNote && (
              <p className="text-error">Waste: {data.wasteNote}</p>
            )}
            {data.reviewNote && (
              <p className="text-amber-800">
                Sent back because: {data.reviewNote}
              </p>
            )}
          </div>
        )}

        {data.canReview && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex flex-col gap-2">
            <p className="text-sm text-amber-900">
              This is waiting for your approval. Approving takes the ingredients
              off the stock and adds what was made.
            </p>
            {rejecting && (
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Why is it rejected? (e.g. the amount used looks wrong)"
                className="w-full rounded-md border border-gray-border p-2 text-sm"
              />
            )}
            <div className="flex flex-wrap gap-2">
              {!rejecting && (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => review('approve')}
                  className="h-9 px-4 rounded-md bg-brand-green text-white text-sm flex items-center gap-2 hover:bg-green-shadow1 disabled:opacity-50"
                >
                  <FaCheck /> {busy === 'approve' ? 'Approving…' : 'Approve'}
                </button>
              )}
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() =>
                  rejecting ? review('reject') : setRejecting(true)
                }
                className="h-9 px-4 rounded-md border border-red-300 text-red-700 text-sm flex items-center gap-2 hover:bg-red-50 disabled:opacity-50"
              >
                <FaTimes />{' '}
                {busy === 'reject'
                  ? 'Rejecting…'
                  : rejecting
                    ? 'Reject with this reason'
                    : 'Reject'}
              </button>
              {rejecting && (
                <button
                  type="button"
                  onClick={() => setRejecting(false)}
                  className="h-9 px-3 text-sm text-text-gray hover:underline"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        )}
        {message && (
          <p
            role="status"
            className={`text-sm ${message.error ? 'text-error' : 'text-green-800'}`}
          >
            {message.text}
          </p>
        )}
      </section>

      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Ingredients</h3>
        <p className="text-xs text-text-gray">
          Used is everything taken from stock, waste included. Good is used −
          wasted: compared with the recipe it shows a yield difference that was
          not waste.
        </p>
        <ResponsiveTable
          align="left"
          dense
          rows={data.inputs}
          getRowKey={(i) => i.material._id}
          columns={[
            {
              key: 'name',
              header: 'Ingredient',
              mobile: 'title',
              cell: (i) => (
                <button
                  type="button"
                  onClick={() => openStock(i.material)}
                  className="text-left text-brand-blue hover:underline"
                >
                  {i.material.name}
                </button>
              ),
            },
            {
              key: 'recipe',
              header: 'Recipe',
              cell: (i) => `${qty(i.recipe)} ${i.material.unit}`,
            },
            {
              key: 'used',
              header: 'Used (incl. waste)',
              cell: (i) => `${qty(i.used)} ${i.material.unit}`,
            },
            {
              key: 'wasted',
              header: 'Wasted',
              cell: (i) =>
                i.wasted > 0 ? (
                  <span className="text-error">
                    {qty(i.wasted)} {i.material.unit}
                    {data.status === 'approved' && (
                      <span className="block text-[11px]">
                        {money(i.wasteCost)}
                      </span>
                    )}
                  </span>
                ) : (
                  '—'
                ),
            },
            {
              key: 'good',
              header: 'Good vs recipe',
              cell: (i) => (
                <span>
                  {qty(i.good)}{' '}
                  {i.difference !== 0 && (
                    <span
                      className={
                        i.difference > 0 ? 'text-amber-700' : 'text-blue-700'
                      }
                    >
                      ({signed(i.difference)})
                    </span>
                  )}
                </span>
              ),
            },
            {
              key: 'batches',
              header: 'Taken from',
              mobile: 'wide',
              cell: (i) =>
                i.batches.length ? (
                  <span className="text-xs">
                    {i.batches.map((b) => (
                      <span key={b.batch._id} className="block">
                        <span className="font-mono">{b.batch.number}</span>:{' '}
                        {qty(b.quantity)} at {money(b.unitCost)}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="text-xs text-text-gray">
                    {data.status === 'approved' ? '—' : 'When approved'}
                  </span>
                ),
            },
          ]}
        />
      </section>
    </div>
  );
};

export default ConversionDetail;
