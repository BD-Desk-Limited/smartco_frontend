'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { FaShoppingBag } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { fetchPackagingReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BasisNotice from '../../commons/BasisNotice';
import StockItemDetail from '../../inventory-reports/material-stock-levels/StockItemDetail';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';

/*
  Profit Reports > "Packaging": packaging (bags, boxes...) planned against used. Packaging never
  shows on the till and comes off the stock with every sale, so:
    planned  what the recipes say went with the sales (and production)
    used     what really went, from the stock: only a stock take can show the difference
    saved    planned - used at the average cost: packaging not handed out (eat-in customers, one
             bag for two items) when positive, more used than planned when negative
  Not counted in the period: used = planned (nothing to compare with yet).
  Per order: planned and used for each sale at the branch. A row opens the packaging's stock page.
  % of sales: what packaging saved (or over-used) against sales (Net / Gross, after / before cash
  discounts: the toolbar switches): the margin points it added or took off. Gross profit (sales -
  cost of sales - waste - shrinkage) already has it in; "had it gone as planned" backs it out.
*/
const qty = (n) => formatCount(n);
const perOrder = (n) =>
  n == null
    ? '—'
    : Number(n).toLocaleString('en', { maximumFractionDigits: 2 });
const signed = (n) =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatCount(Math.abs(n))}`;
const tone = (n) =>
  n > 1e-6 ? 'text-green-700' : n < -1e-6 ? 'text-error' : 'text-text-gray';
const pctText = (n) =>
  n == null
    ? '—'
    : `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('en', { maximumFractionDigits: 2 })}%`;
const dayText = (value) =>
  new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });

const PackagingReport = ({
  filters,
  onLoaded,
  detail = null,
  openDetail,
  goBack,
}) => {
  const { from, to, branchIds, taxBasis, discounts } = filters;
  const requestKey = JSON.stringify({
    from,
    to,
    branchIds,
    taxBasis,
    discounts,
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchPackagingReportService(JSON.parse(requestKey)).then((response) => {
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
  const signedMoney = useCallback(
    (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${money(Math.abs(n))}`,
    [money]
  );

  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const best = data.rows.find((r) => r.savedValue > 0);
    const worst = [...data.rows].reverse().find((r) => r.savedValue < 0);
    const insight = t.items
      ? `Between ${rangeLabel(from, to)}, packaging cost ${money(t.usedCost)}${
          t.percentOfSales != null ? ` (${t.percentOfSales}% of sales)` : ''
        } against ${money(t.plannedCost)} planned by the recipes. ${
          t.counted
            ? `${t.net >= 0 ? `${money(t.net)} was saved` : `${money(Math.abs(t.net))} more was used than planned`}.${
                best
                  ? ` Most saved: ${best.material.name.toUpperCase()} (${money(best.savedValue)}).`
                  : ''
              }${
                worst
                  ? ` Most over-used: ${worst.material.name.toUpperCase()} (${money(Math.abs(worst.savedValue))}).`
                  : ''
              }`
            : 'No packaging was counted in this period, so what was saved or over-used is not known yet.'
        }${
          t.counted && t.salesPercent != null
            ? ` That is ${pctText(t.salesPercent)} of sales: the margin points packaging ${t.net >= 0 ? 'added' : 'took off'}.`
            : ''
        }`
      : '';
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: data.rows.length
        ? {
            title: 'Packaging',
            fileName: `packaging_${from}_${to}`,
            metadata: {
              Report: 'Packaging: planned against used',
              Period: rangeLabel(from, to),
              Planned:
                'what the recipes say went with the sales (and production)',
              Used: 'what went from the stock; differs only where a stock take counted it',
              Price:
                'average cost of the stock held now (else the latest cost)',
              Profit: `gross profit: sales (${data.basis?.tax === 'gross' ? 'gross, including tax' : 'net, excluding tax'}, ${data.basis?.discounts === 'include' ? 'before' : 'after'} cash discounts) - cost of sales; running expenses not included`,
              Generated: new Date().toLocaleString(),
            },
            data: data.rows.map((r) => ({
              Packaging: r.material.name.toUpperCase(),
              Branch: r.branch.name,
              Unit: r.material.unit,
              Planned: r.planned,
              Used: r.used,
              Difference: r.difference,
              'Planned per order': r.plannedPerOrder ?? '',
              'Used per order': r.usedPerOrder ?? '',
              'Unit price': r.unitPrice,
              'Planned cost': r.plannedCost,
              'Used cost': r.usedCost,
              'Saved (+) / over-used (−)': r.savedValue,
              '% of sales': r.salesPercent ?? '',
              Counted: r.counted ? new Date(r.counted).toLocaleString() : '',
            })),
            totals: {
              Packaging: 'Total',
              Branch: '',
              Unit: '',
              Planned: '',
              Used: '',
              Difference: '',
              'Planned per order': '',
              'Used per order': '',
              'Unit price': '',
              'Planned cost': t.plannedCost,
              'Used cost': t.usedCost,
              'Saved (+) / over-used (−)': t.net,
              '% of sales': t.salesPercent ?? '',
              Counted: '',
            },
          }
        : null,
    });
  }, [data, from, to, money, onLoaded]);

  // a packaging's stock page, here (its other links, e.g. to a conversion, are Inventory tabs)
  if (detail?.kind === 'stock') {
    return (
      <StockItemDetail
        detail={detail}
        filters={filters}
        onBack={goBack}
        openDetail={(nav, next) => {
          if (nav === 'material-stock-levels') openDetail?.('packaging', next);
        }}
      />
    );
  }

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
  const manyBranches = new Set(data.rows.map((r) => r.branch._id)).size > 1;
  const open = (r) =>
    openDetail?.('packaging', {
      kind: 'stock',
      itemKind: 'material',
      item: { _id: r.material._id, name: r.material.name },
      branch: r.branch,
    });

  return (
    <div className="flex flex-col gap-3 p-2 md:p-4">
      <section className="flex flex-wrap justify-center gap-3">
        <KpiCard
          title="Packaging used"
          value={money(t.usedCost)}
          subText={
            t.percentOfSales != null
              ? `${t.percentOfSales}% of ${money(t.sales)} sales`
              : 'no sales in this period'
          }
          color="bg-brand-blue"
        />
        <KpiCard
          title="Planned by recipes"
          value={money(t.plannedCost)}
          subText={`with ${qty(t.orders)} sale${t.orders === 1 ? '' : 's'}`}
          color="bg-amber-600"
        />
        <KpiCard
          title={t.net >= 0 ? 'Saved' : 'Over-used'}
          value={money(Math.abs(t.net))}
          subText={
            t.counted
              ? `saved ${money(t.saved)} · over-used ${money(Math.abs(t.overUsed))}`
              : 'not counted in this period'
          }
          color={t.net < 0 ? 'bg-error' : 'bg-brand-green'}
        />
        <KpiCard
          title="Of sales"
          value={t.counted ? pctText(t.salesPercent) : '—'}
          subText={
            t.sales
              ? `margin points ${t.net >= 0 ? 'added' : 'lost'} · gross profit ${money(t.grossProfit)}, ${money(t.profitWithout)} had it gone as planned`
              : 'no sales in this period'
          }
          color={t.net < 0 ? 'bg-error' : 'bg-brand-green'}
        />
        <KpiCard
          title="Counted"
          value={`${qty(t.counted)} of ${qty(t.items)}`}
          subText="packaging a stock take counted in the period"
          color="bg-brand-blue"
        />
      </section>

      <BasisNotice
        basis={data.basis}
        money={money}
        showDiscounts={false}
        taxNote={`profit = ${money(t.sales)} sales ${
          data.basis?.tax === 'gross' ? 'including' : 'excluding'
        } tax, ${data.basis?.discounts === 'include' ? 'before' : 'after'} cash discounts, − ${money(
          t.costOfSales
        )} cost of sales − ${money(t.otherCosts)} waste and shrinkage = ${money(t.grossProfit)}, with what packaging saved or over-used already in it. Running expenses are not included.`}
      />

      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold text-text-black flex items-center gap-2">
            <FaShoppingBag className="text-brand-blue" /> Packaging: planned
            against used
          </h2>
          <p className="text-xs text-text-gray">
            Packaging comes off the stock with every sale, as the recipes say.
            Only a stock take shows what was really used: more left than
            expected is packaging saved (e.g. eat-in customers); less is
            over-used. Not counted in the period: used is taken as planned.
          </p>
        </div>

        <div className={loading ? 'opacity-60 pointer-events-none' : ''}>
          <ResponsiveTable
            align="right"
            rows={data.rows}
            getRowKey={(r) => `${r.material._id}|${r.branch._id}`}
            onRowClick={open}
            maxHeightClass="md:max-h-[65vh]"
            emptyMessage="No packaging used in this period. Packaging is a material type: set it on the material."
            columns={[
              {
                key: 'item',
                header: 'Packaging',
                align: 'left',
                mobile: 'title',
                sticky: true,
                cell: (r) => (
                  <span className="font-medium uppercase">
                    {r.material.name}
                    <span className="block text-[11px] font-normal normal-case text-text-gray whitespace-nowrap">
                      {r.material.unit}
                      {manyBranches ? ` · ${r.branch.name}` : ''}
                      {r.counted
                        ? ` · counted ${dayText(r.counted)}`
                        : ' · not counted'}
                    </span>
                  </span>
                ),
              },
              {
                key: 'planned',
                header: 'Planned',
                mobile: 'field',
                cell: (r) => qty(r.planned),
              },
              {
                key: 'used',
                header: 'Used',
                mobile: 'field',
                cell: (r) => qty(r.used),
              },
              {
                key: 'difference',
                header: 'Difference',
                mobile: 'hidden',
                cell: (r) => (
                  <span className={`whitespace-nowrap ${tone(r.difference)}`}>
                    {r.counted || r.difference ? signed(r.difference) : '—'}
                  </span>
                ),
              },
              {
                key: 'perOrder',
                header: 'Per order',
                mobile: 'subtitle',
                mobileLabel: 'Per order (planned → used)',
                cell: (r) => (
                  <span className="whitespace-nowrap">
                    {perOrder(r.plannedPerOrder)} → {perOrder(r.usedPerOrder)}
                  </span>
                ),
              },
              {
                key: 'unitPrice',
                header: 'Unit price',
                mobile: 'hidden',
                cell: (r) => (
                  <span className="whitespace-nowrap">
                    {money(r.unitPrice)}
                  </span>
                ),
              },
              {
                key: 'plannedCost',
                header: 'Planned cost',
                mobile: 'hidden',
                cell: (r) => (
                  <span className="whitespace-nowrap">
                    {money(r.plannedCost)}
                  </span>
                ),
              },
              {
                key: 'usedCost',
                header: 'Used cost',
                mobile: 'field',
                cell: (r) => (
                  <span className="whitespace-nowrap">{money(r.usedCost)}</span>
                ),
              },
              {
                key: 'saved',
                header: 'Saved / over-used',
                mobile: 'badge',
                cell: (r) => (
                  <span
                    className={`whitespace-nowrap font-semibold ${tone(r.savedValue)}`}
                  >
                    {r.counted || r.savedValue
                      ? signedMoney(r.savedValue)
                      : '—'}
                  </span>
                ),
              },
              {
                key: 'profit',
                header: '% of sales',
                mobile: 'hidden',
                cell: (r) => (
                  <span className={`whitespace-nowrap ${tone(r.savedValue)}`}>
                    {r.counted || r.savedValue ? pctText(r.salesPercent) : '—'}
                  </span>
                ),
              },
            ]}
            footer={
              data.rows.length > 0 && (
                <p className="px-3 py-2 text-sm text-right border-t border-gray-border">
                  Total: planned <b>{money(t.plannedCost)}</b> · used{' '}
                  <b>{money(t.usedCost)}</b> ·{' '}
                  <b className={tone(t.net)}>{signedMoney(t.net)}</b>
                  {t.counted && t.salesPercent != null
                    ? ` (${pctText(t.salesPercent)} of sales)`
                    : ''}
                </p>
              )
            }
          />
        </div>
      </section>
    </div>
  );
};

export default PackagingReport;
