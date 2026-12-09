import React, { useCallback, useEffect, useState } from 'react';
import { FaListUl } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import ItemBreakdownTable from '@/components/account/common/item-breakdown/ItemBreakdownTable';
import { fetchItemSalesReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';

/*
  "Item Sales Breakdown" tab: the items (materials) the period's sales took from the stock, added
  up, to reconcile stock: each product's components with the options chosen, its packaging, and a
  prepared material as one item (its ingredients came off when it was made). Free products given
  as rewards are shown apart. Cost is what the stock cost (the batches on each sale).
  The same breakdown for sales still on a till (offline, not yet here): Unsynced data, on that
  device. Gives the page its branch list, insight and export through onLoaded.
*/
const TYPE_LABEL = { raw: 'Raw', prepared: 'Prepared', packaging: 'Packaging' };

const ItemSalesBreakdown = ({ filters, onLoaded }) => {
  const { from, to, branchIds, exclude = null } = filters;
  const requestKey = JSON.stringify({ from, to, branchIds, exclude });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchItemSalesReportService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      if (response.data) setData(response.data);
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const money = useCallback(
    (value) => formatMoney(value, data?.currency),
    [data?.currency]
  );

  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const top = data.items[0];
    const insight = t.items
      ? `Between ${rangeLabel(from, to)}, ${formatCount(t.sales)} sale${t.sales === 1 ? '' : 's'} used ${t.items} item${t.items === 1 ? '' : 's'} from the stock, costing ${money(t.cost)}.${
          top
            ? ` The most: ${top.material.name.toUpperCase()} (${formatCount(top.total)} ${top.material.unit}, ${money(top.cost)}).`
            : ''
        }${t.withoutBreakdown ? ` ${t.withoutBreakdown} older sale${t.withoutBreakdown === 1 ? ' has' : 's have'} no breakdown.` : ''}`
      : '';
    const branchNames =
      (branchIds || []).length && data.filters.branches
        ? data.filters.branches
            .filter((b) => branchIds.includes(String(b._id)))
            .map((b) => b.name)
            .join(', ')
        : 'All branches';
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: data.items.length
        ? {
            title: 'Item Sales Breakdown',
            fileName: `item-sales-breakdown_${from}_${to}`,
            metadata: {
              Report: 'Item Sales Breakdown',
              Period: rangeLabel(from, to),
              Branches: branchNames,
              Items:
                'what the sales took from the stock; a prepared material is one item',
              Cost: 'the cost of the stock taken (the batches on each sale)',
              Generated: new Date().toLocaleString(),
            },
            data: data.items.map((i) => ({
              Item: i.material.name.toUpperCase(),
              Type: TYPE_LABEL[i.material.type] || '',
              Category: i.material.category,
              Unit: i.material.unit,
              'Used by sales': i.sold,
              'Given as rewards': i.rewards,
              Total: i.total,
              Sales: i.sales,
              Cost: i.cost,
            })),
            totals: {
              Item: 'Total',
              Type: '',
              Category: '',
              Unit: '',
              'Used by sales': '',
              'Given as rewards': '',
              Total: '',
              Sales: data.totals.sales,
              Cost: data.totals.cost,
            },
          }
        : null,
    });
  }, [data, from, to, branchIds, money, onLoaded]);

  if (error && !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <ErrorInterface error={error} />
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="text-brand-blue text-sm hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <Spinner />;
  const t = data.totals;

  return (
    <div className="flex flex-col gap-3 p-2 md:p-4">
      <section className="flex flex-wrap justify-center gap-3">
        <KpiCard
          title="Items used"
          value={formatCount(t.items)}
          subText="different items taken from the stock"
          color="bg-brand-blue"
        />
        <KpiCard
          title="Their cost"
          value={money(t.cost)}
          subText="what the stock taken cost"
          color="bg-amber-600"
        />
        <KpiCard
          title="Sales"
          value={formatCount(t.sales)}
          subText={
            t.withoutBreakdown
              ? `${t.withoutBreakdown} older one${t.withoutBreakdown === 1 ? '' : 's'} without a breakdown`
              : 'every one with its breakdown'
          }
          color="bg-brand-green"
        />
      </section>

      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold text-text-black flex items-center gap-2">
            <FaListUl className="text-brand-blue" /> Item Sales Breakdown
          </h2>
          <p className="text-xs text-text-gray">
            What the period&apos;s sales took from the stock, added up: the
            products&apos; items with the options chosen and their packaging. A
            prepared material is one item. Sales still on a till (offline) show
            under Unsynced data on that device.
          </p>
        </div>
        <div className={loading ? 'opacity-60 pointer-events-none' : ''}>
          <ItemBreakdownTable
            rows={data.items}
            money={money}
            emptyMessage="No sales took stock in this period."
          />
        </div>
      </section>
    </div>
  );
};

export default ItemSalesBreakdown;
