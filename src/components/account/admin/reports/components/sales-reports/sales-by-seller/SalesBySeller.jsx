import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FaArrowDown,
  FaArrowUp,
  FaChevronDown,
  FaChevronRight,
  FaStore,
  FaMedal,
  FaSearch,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchSellerSalesReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BasisNotice from '../../commons/BasisNotice';
import {
  formatChange,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';
import SellerAvatar from './SellerAvatar';
import SellerTrend from './SellerTrend';

const METRICS = [
  { key: 'sales', label: 'Revenue', money: true },
  { key: 'transactions', label: 'Transactions', money: false },
  { key: 'average', label: 'Avg spent', money: true },
];

const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';

const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

const pctChange = (a, b) =>
  b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : null;

const Change = ({ value }) => {
  const text = formatChange(value);
  if (!text) return <span className="text-text-gray">new</span>;
  const Icon = value >= 0 ? FaArrowUp : FaArrowDown;
  return (
    <span
      className={`inline-flex items-center gap-1 ${value >= 0 ? 'text-green-700' : 'text-error'}`}
    >
      {text} <Icon className="text-[10px]" />
    </span>
  );
};

/*
  "Sales by Seller" tab: the period's sales (the same ones as Total Sales, on the Gross/Net and
  discount switches) by the seller who made them, ranked by revenue, transactions or average spent.
  Clicking a seller opens their sales trend (SellerTrend). Compare adds each seller's change.
  Gives the page its branch list, insight and export through onLoaded.
*/
const SalesBySeller = ({ filters, onLoaded }) => {
  const {
    from,
    to,
    branchIds,
    compare,
    exclude = null,
    taxBasis,
    discounts,
  } = filters;
  const requestKey = JSON.stringify({
    from,
    to,
    branchIds,
    compare,
    exclude,
    taxBasis,
    discounts,
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [metricKey, setMetricKey] = useState('sales');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null); // the seller whose trend is open
  const [expanded, setExpanded] = useState(() => new Set()); // sellers showing their branches
  const toggleExpanded = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchSellerSalesReportService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      if (response.data) setData(response.data);
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const money = useCallback(
    (value, opts) => formatMoney(value, data?.currency, opts),
    [data?.currency]
  );
  const metric = METRICS.find((m) => m.key === metricKey) || METRICS[0];
  const format = useCallback(
    (v, opts) => (metric.money ? money(v, opts) : formatCount(v, opts)),
    [metric.money, money]
  );

  const shownCompare = data?.compareTotals ? compare : null;
  const periodName = rangeLabel(from, to);
  const compareName = shownCompare
    ? rangeLabel(shownCompare.from, shownCompare.to)
    : null;
  const branchNames = useMemo(
    () =>
      branchIds.length
        ? (data?.filters.branches || [])
            .filter((b) => branchIds.includes(b._id))
            .map((b) => b.name)
        : ['All branches'],
    [branchIds, data]
  );

  // ranked by the chosen figure (sellers with no sales in the period last)
  const ranked = useMemo(() => {
    const list = data?.sellers || [];
    return [...list]
      .sort(
        (a, b) =>
          (b.transactions > 0) - (a.transactions > 0) ||
          b[metricKey] - a[metricKey] ||
          b.sales - a.sales
      )
      .map((s, i) => ({ ...s, rank: s.transactions > 0 ? i + 1 : null }));
  }, [data, metricKey]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term
      ? ranked.filter(
          (s) =>
            s.name.toLowerCase().includes(term) ||
            String(s.staffId || '')
              .toLowerCase()
              .includes(term)
        )
      : ranked;
  }, [ranked, search]);

  // insight and export for the page (the open trend gives its own)
  useEffect(() => {
    if (!data || selected) return;
    const t = data.totals;
    const top = ranked[0];
    let insight = `${periodName}: ${formatCount(t.sellers)} seller(s) made ${formatCount(t.transactions)} sale(s) for ${money(t.sales)}.`;
    if (top?.transactions > 0) {
      insight += ` Top by ${metric.label.toLowerCase()}: ${top.name} (${format(top[metricKey])}${metricKey === 'sales' ? `, ${top.share}% of sales` : ''}).`;
      const top3 = ranked.filter((s) => s.transactions > 0).slice(0, 3);
      if (t.sellers > 3 && t.sales > 0) {
        const share =
          Math.round((top3.reduce((s, x) => s + x.sales, 0) / t.sales) * 1000) /
          10;
        insight += ` The top 3 made ${share}% of sales.`;
      }
    }
    if (shownCompare && data.change) {
      const c = formatChange(data.change.sales);
      if (c) insight += ` Sales ${c} against ${compareName}.`;
      const movers = data.sellers
        .filter(
          (s) => s.change?.sales !== null && s.change?.sales !== undefined
        )
        .sort((a, b) => b.change.sales - a.change.sales);
      if (movers[0]?.change.sales > 0) {
        insight += ` Biggest rise: ${movers[0].name} (${formatChange(movers[0].change.sales)}).`;
      }
      const left = data.sellers.filter(
        (s) => !s.transactions && s.compare?.transactions
      ).length;
      if (left) insight += ` ${left} seller(s) sold then but not now.`;
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Sales by Seller',
        fileName: `sales-by-seller_${from}_${to}`,
        metadata: {
          Report: 'Sales by Seller',
          Period: periodName,
          ...(compareName ? { 'Compared with': compareName } : {}),
          Branches: branchNames,
          'Ranked by': metric.label,
          Figures: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts`,
          Generated: new Date().toLocaleString(),
        },
        data: ranked.map((s) => ({
          Rank: s.rank ?? '',
          Seller: s.name,
          'Staff ID': s.staffId || '',
          Sales: s.sales,
          Transactions: s.transactions,
          'Avg spent': s.average,
          'Share of sales (%)': s.share,
          ...Object.fromEntries(
            (data.methods || []).map((m) => [
              m.label,
              s.methods?.[m.value] || 0,
            ])
          ),
          Unpaid: s.unpaid || 0,
          Branches: s.branches
            .filter((b) => b.transactions > 0)
            .map((b) => `${b.name}: ${b.sales} (${b.transactions})`)
            .join('; '),
          ...(compareName
            ? {
                [`Sales ${compareName}`]: s.compare?.sales ?? 0,
                'Sales change (%)': s.change?.sales ?? '',
              }
            : {}),
        })),
        totals: {
          Rank: '',
          Seller: `Total (${t.sellers} sellers)`,
          'Staff ID': '',
          Sales: t.sales,
          Transactions: t.transactions,
          'Avg spent': t.average,
          'Share of sales (%)': t.sales > 0 ? 100 : 0,
          ...Object.fromEntries(
            (data.methods || []).map((m) => [
              m.label,
              t.methods?.[m.value] || 0,
            ])
          ),
          Unpaid: t.unpaid || 0,
          Branches: '',
          ...(compareName
            ? {
                [`Sales ${compareName}`]: data.compareTotals.sales,
                'Sales change (%)': data.change?.sales ?? '',
              }
            : {}),
        },
      },
    });
  }, [
    data,
    selected,
    ranked,
    metricKey,
    metric.label,
    format,
    money,
    shownCompare,
    compareName,
    periodName,
    branchNames,
    from,
    to,
    onLoaded,
  ]);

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

  if (selected) {
    return (
      <SellerTrend
        key={selected._id}
        seller={selected}
        filters={filters}
        periodName={periodName}
        compareName={compareName}
        branchNames={branchNames}
        onLoaded={onLoaded}
        onBack={() => setSelected(null)}
      />
    );
  }

  const t = data.totals;
  const ct = shownCompare ? data.compareTotals : null;
  const top = ranked[0]?.transactions > 0 ? ranked[0] : null;
  // payment types: what customers paid each seller, per method used in the period (as in Sales
  // by Payment Type), and what is still unpaid
  const payMethods = (data.methods || []).filter(
    (m) => (t.methods?.[m.value] || 0) > 0
  );
  const showUnpaid = (t.unpaid || 0) > 0;
  const payCols = payMethods.length + (showUnpaid ? 1 : 0);
  const sellerDiff = ct ? t.sellers - ct.sellers : 0;
  const excludedLine = (summary) =>
    data.exclude && summary
      ? `${formatCount(summary.count)} sale${summary.count === 1 ? '' : 's'} left out (${[
          data.exclude.aboveAmount &&
            `above ${money(data.exclude.aboveAmount)}`,
          data.exclude.scheduledOrders && 'scheduled orders',
        ]
          .filter(Boolean)
          .join(' or ')}): ${money(summary.amount)}`
      : null;

  return (
    <div
      className={`flex flex-col gap-4 bg-white transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      <BasisNotice basis={data.basis} money={money} showDiscounts={false} />

      {data.exclude && (
        <div className="mx-3 sm:mx-5 rounded-lg bg-green-shadow7 px-3 py-2 text-xs flex flex-wrap gap-x-4 gap-y-1">
          <span className="font-semibold">Filters on:</span>
          {excludedLine(data.excluded) && (
            <span>{excludedLine(data.excluded)}</span>
          )}
          {shownCompare && excludedLine(data.compareExcluded) && (
            <span>
              {compareName}: {excludedLine(data.compareExcluded)}
            </span>
          )}
        </div>
      )}

      {/* headline figures */}
      <section className="flex flex-wrap justify-center gap-3 px-3 sm:px-4">
        <KpiCard
          title="Total Number of Sellers"
          value={formatCount(t.sellers)}
          subText={
            ct
              ? sellerDiff
                ? `${Math.abs(sellerDiff)} seller${Math.abs(sellerDiff) === 1 ? '' : 's'} ${sellerDiff > 0 ? 'more' : 'fewer'} than ${compareName}`
                : `same as ${compareName}`
              : 'with at least one sale'
          }
          change={data.change?.sellers}
          showChange={Boolean(ct)}
        />
        <KpiCard
          title="Avg. Sales per Seller"
          value={money(t.sellers ? t.sales / t.sellers : 0)}
          subText={`${money(t.sales)} in all`}
          color="bg-[#EE7D00]"
        />
        <KpiCard
          title={`Top Seller By ${metric.label}`}
          value={top ? top.name : '-'}
          subText={top ? format(top[metricKey]) : 'no sales'}
          RightBatch={{
            show: Boolean(top),
            batch: () => (
              <FaMedal className="text-2xl m-2" style={{ color: '#E5A800' }} />
            ),
          }}
        />
      </section>

      {/* ranking table */}
      <section className="mx-3 sm:mx-5 mb-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 h-10 rounded-lg border border-gray-border px-3 focus-within:border-brand-blue w-full sm:max-w-xs">
            <FaSearch className="text-text-gray shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sellers or staff ID"
              className="w-full bg-transparent outline-none text-sm"
            />
          </div>
          <div
            className="flex rounded-lg border border-gray-border p-0.5"
            role="group"
            aria-label="Rank by"
          >
            {METRICS.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setMetricKey(m.key)}
                aria-pressed={metricKey === m.key}
                className={`px-3 py-1.5 rounded-md text-sm ${metricKey === m.key ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
              >
                By {m.label.toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        {rows.length ? (
          <div className="max-h-[65vh] overflow-auto rounded-lg border border-gray-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-shadow10 z-10">
                <tr>
                  <th className={`${th} text-center w-14`}>Rank</th>
                  <th className={`${th} text-left`}>Seller</th>
                  <th className={`${th} text-left`}>Branches</th>
                  <th className={`${th} text-right`}>Sales</th>
                  <th className={`${th} text-right`}>Transactions</th>
                  <th className={`${th} text-right`}>Avg spent</th>
                  <th className={`${th} text-right`}>Share</th>
                  {payMethods.map((m) => (
                    <th
                      key={m.value}
                      className={`${th} text-right`}
                      title={`What customers paid by ${m.label}`}
                    >
                      {m.label}
                    </th>
                  ))}
                  {showUnpaid && <th className={`${th} text-right`}>Unpaid</th>}
                  {ct && (
                    <th className={`${th} text-right`}>
                      {metric.label} vs{' '}
                      <span className="normal-case">{compareName}</span>
                    </th>
                  )}
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <React.Fragment key={s._id}>
                    <tr
                      onClick={() => setSelected(s)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setSelected(s);
                      }}
                      tabIndex={0}
                      title={`See ${s.name}'s sales trend`}
                      className={`border-t border-gray-border cursor-pointer hover:bg-gray-shadow10 focus:bg-gray-shadow10 outline-none ${s.transactions ? '' : 'text-text-gray'}`}
                    >
                      <td className={`${td} text-center`}>
                        {s.rank === 1 ? (
                          <FaMedal
                            className="inline text-lg"
                            style={{ color: '#E5A800' }}
                            title="1st"
                          />
                        ) : s.rank ? (
                          <span className="text-xs font-semibold">
                            {ordinal(s.rank)}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className={td}>
                        <span className="flex items-center gap-2">
                          <SellerAvatar
                            id={s._id}
                            name={s.name}
                            photo={s.photo}
                            size={32}
                          />
                          <span className="min-w-0">
                            <span className="block font-medium text-brand-green truncate max-w-[180px]">
                              {s.name}
                            </span>
                            {s.staffId && (
                              <span className="block text-xs text-text-gray">
                                {s.staffId}
                              </span>
                            )}
                          </span>
                        </span>
                      </td>
                      <td className={td}>
                        {s.branches.length === 1 ? (
                          <span className="text-xs text-text-gray">
                            {s.branches[0].name}
                          </span>
                        ) : s.branches.length > 1 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleExpanded(s._id);
                            }}
                            aria-expanded={expanded.has(s._id)}
                            className="inline-flex items-center gap-1 rounded-md border border-gray-border px-2 py-1 text-xs text-brand-blue hover:bg-white"
                          >
                            <FaStore className="text-[10px]" />
                            {s.branches.length} branches
                            <FaChevronDown
                              className={`text-[10px] transition-transform ${expanded.has(s._id) ? 'rotate-180' : ''}`}
                            />
                          </button>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className={`${td} text-right font-medium`}>
                        {money(s.sales)}
                      </td>
                      <td className={`${td} text-right`}>
                        {formatCount(s.transactions)}
                      </td>
                      <td className={`${td} text-right`}>
                        {s.transactions ? money(s.average) : '-'}
                      </td>
                      <td className={`${td} text-right`}>{s.share}%</td>
                      {payMethods.map((m) => (
                        <td key={m.value} className={`${td} text-right`}>
                          {money(s.methods?.[m.value] || 0)}
                        </td>
                      ))}
                      {showUnpaid && (
                        <td
                          className={`${td} text-right ${s.unpaid > 0 ? 'text-error' : ''}`}
                        >
                          {money(s.unpaid || 0)}
                        </td>
                      )}
                      {ct && (
                        <td className={`${td} text-right`}>
                          <Change value={s.change?.[metricKey]} />
                        </td>
                      )}
                      <td className={`${td} text-text-gray`}>
                        <FaChevronRight className="text-xs" />
                      </td>
                    </tr>
                    {/* the seller's sales in each branch (share: of this seller's sales) */}
                    {expanded.has(s._id) &&
                      s.branches.map((b) => (
                        <tr
                          key={b._id}
                          className="bg-gray-shadow10/60 text-xs text-text-black"
                        >
                          <td className={td} />
                          <td
                            className={`${td} pl-12 text-text-gray`}
                            colSpan={2}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <FaStore className="text-[10px]" /> {b.name}
                            </span>
                          </td>
                          <td className={`${td} text-right`}>
                            {money(b.sales)}
                          </td>
                          <td className={`${td} text-right`}>
                            {formatCount(b.transactions)}
                          </td>
                          <td className={`${td} text-right`}>
                            {b.transactions ? money(b.average) : '-'}
                          </td>
                          <td
                            className={`${td} text-right`}
                            title="Of this seller's sales"
                          >
                            {b.share}%
                          </td>
                          {payCols > 0 && <td colSpan={payCols} />}
                          {ct && (
                            <td className={`${td} text-right`}>
                              <Change
                                value={pctChange(
                                  b[metricKey],
                                  b.compare?.[metricKey] || 0
                                )}
                              />
                            </td>
                          )}
                          <td />
                        </tr>
                      ))}
                  </React.Fragment>
                ))}
              </tbody>
              <tfoot className="sticky bottom-0 bg-white">
                <tr className="border-t-2 border-gray-border font-semibold">
                  <td className={td} />
                  <td className={td}>Total · {t.sellers} sellers</td>
                  <td className={td} />
                  <td className={`${td} text-right`}>{money(t.sales)}</td>
                  <td className={`${td} text-right`}>
                    {formatCount(t.transactions)}
                  </td>
                  <td className={`${td} text-right`}>{money(t.average)}</td>
                  <td className={`${td} text-right`}>
                    {t.sales > 0 ? '100%' : '0%'}
                  </td>
                  {payMethods.map((m) => (
                    <td key={m.value} className={`${td} text-right`}>
                      {money(t.methods?.[m.value] || 0)}
                    </td>
                  ))}
                  {showUnpaid && (
                    <td className={`${td} text-right text-error`}>
                      {money(t.unpaid)}
                    </td>
                  )}
                  {ct && (
                    <td className={`${td} text-right`}>
                      <Change value={data.change?.[metricKey]} />
                    </td>
                  )}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <p className="text-sm text-text-gray py-8 text-center">
            {search
              ? 'No seller matches your search.'
              : 'No sales in this period.'}
          </p>
        )}
        <p className="text-xs text-text-gray">
          A sale counts for the seller at the till when it was completed (for a
          scheduled order, the one who fulfilled it). Click a seller to see
          their sales trend.
        </p>
      </section>
    </div>
  );
};

export default SalesBySeller;
