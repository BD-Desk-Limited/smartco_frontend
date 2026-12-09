import React, { useState } from 'react';
import { FaTimes } from 'react-icons/fa';
import Modal from '@/components/account/admin/ui/Modal';
import { withShifts } from './ShiftFilter';

/*
  The Filters panel of the sales reports (tabs with `filterPanel`). Changes apply together on Apply.
    exclude.aboveAmount      leave out sales above this amount (bulk orders, one-off swings)
    exclude.scheduledOrders  leave out fulfilled scheduled orders (pre-orders)
    emptyDays                'count': a day without sales is a ₦0 day;
                             'closed': it is left out of daily averages and shown as a gap
*/
// sections: which parts of the panel the tab uses ('exclude', 'emptyDays')
export const FILTER_SECTIONS = ['exclude', 'emptyDays'];

export const activeFilterCount = (filters, sections = FILTER_SECTIONS) =>
  (sections.includes('exclude')
    ? (filters.exclude?.aboveAmount ? 1 : 0) +
      (filters.exclude?.scheduledOrders ? 1 : 0)
    : 0) +
  (sections.includes('emptyDays') && filters.emptyDays === 'closed' ? 1 : 0);

const ReportFilterPanel = ({
  filters,
  onApply,
  onClose,
  sections = FILTER_SECTIONS,
}) => {
  const [limitOn, setLimitOn] = useState(Boolean(filters.exclude?.aboveAmount));
  const [amount, setAmount] = useState(filters.exclude?.aboveAmount ?? '');
  const [scheduled, setScheduled] = useState(
    Boolean(filters.exclude?.scheduledOrders)
  );
  const [emptyDays, setEmptyDays] = useState(filters.emptyDays || 'count');
  const amountValue = Number(amount);
  const amountBad = limitOn && !(amountValue > 0);

  const apply = () => {
    if (amountBad) return;
    const aboveAmount = limitOn ? amountValue : null;
    onApply({
      // the Shift filter (filters.exclude.shifts) is chosen in the toolbar: kept as it is
      exclude: withShifts(
        aboveAmount || scheduled
          ? { aboveAmount, scheduledOrders: scheduled }
          : null,
        filters.exclude?.shifts
      ),
      // a section the tab does not use keeps its value for the tabs that do
      emptyDays: sections.includes('emptyDays')
        ? emptyDays
        : filters.emptyDays || 'count',
    });
  };

  const reset = () => {
    setLimitOn(false);
    setAmount('');
    setScheduled(false);
    setEmptyDays('count');
  };

  return (
    <Modal
      size="lg"
      label="Report filters"
      onClose={onClose}
      panelClass="sm:w-[30rem] text-text-black"
    >
      <div className="sticky top-0 z-10 bg-white border-b border-gray-border px-4 py-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Filters</h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="p-2 -mr-2 text-text-gray"
        >
          <FaTimes />
        </button>
      </div>

      <div className="px-4 py-4 flex flex-col gap-5 text-sm">
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">Sales to leave out</h3>
          <p className="text-text-gray leading-snug">
            One-off big sales can make a normal day look like a record. Leave
            them out to see the usual trade. The report says how many were left
            out.
          </p>
          <label className="flex items-start gap-3 rounded-lg border border-gray-border p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={limitOn}
              onChange={(e) => setLimitOn(e.target.checked)}
              className="h-5 w-5 mt-0.5 accent-brand-blue shrink-0"
            />
            <span className="flex-1 flex flex-col gap-2">
              <span>Sales above an amount (e.g. bulk orders)</span>
              {limitOn && (
                <span className="flex flex-col gap-1">
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 50000"
                    autoFocus
                    className={`h-10 w-full rounded-md border px-3 ${amountBad && amount !== '' ? 'border-error' : 'border-gray-border'}`}
                  />
                  <span className="text-xs text-text-gray">
                    A sale of more than this is left out.
                  </span>
                </span>
              )}
            </span>
          </label>
          <label className="flex items-start gap-3 rounded-lg border border-gray-border p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={scheduled}
              onChange={(e) => setScheduled(e.target.checked)}
              className="h-5 w-5 mt-0.5 accent-brand-blue shrink-0"
            />
            <span>
              Scheduled orders
              <span className="block text-xs text-text-gray">
                Pre-orders, counted on the day they were fulfilled.
              </span>
            </span>
          </label>
        </section>

        {sections.includes('emptyDays') && (
          <section className="flex flex-col gap-2">
            <h3 className="font-semibold">Days with no sales</h3>
            {[
              {
                key: 'count',
                label: 'Count them',
                hint: 'The business was open and sold nothing: a ₦0 day in the daily average.',
              },
              {
                key: 'closed',
                label: 'Treat them as closed',
                hint: 'Left out of the daily average and shown as gaps in the chart (e.g. shut-down days).',
              },
            ].map((o) => (
              <label
                key={o.key}
                className="flex items-start gap-3 rounded-lg border border-gray-border p-3 cursor-pointer"
              >
                <input
                  type="radio"
                  name="emptyDays"
                  checked={emptyDays === o.key}
                  onChange={() => setEmptyDays(o.key)}
                  className="h-5 w-5 mt-0.5 accent-brand-blue shrink-0"
                />
                <span>
                  {o.label}
                  <span className="block text-xs text-text-gray">{o.hint}</span>
                </span>
              </label>
            ))}
          </section>
        )}
      </div>

      <div className="sticky bottom-0 bg-white border-t border-gray-border px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex justify-between gap-3">
        <button
          type="button"
          onClick={reset}
          className="h-11 px-4 text-text-gray hover:underline"
        >
          Reset
        </button>
        <span className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-lg border border-gray-border text-text-gray hover:bg-gray-shadow10"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={amountBad}
            className="h-11 px-5 rounded-lg bg-brand-blue text-white hover:bg-blue-shadow1 disabled:opacity-50"
          >
            Apply
          </button>
        </span>
      </div>
    </Modal>
  );
};

export default ReportFilterPanel;
