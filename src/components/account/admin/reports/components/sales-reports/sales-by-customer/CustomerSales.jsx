import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaArrowDown, FaArrowUp, FaSearch } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchCustomerSalesReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BasisNotice from '../../commons/BasisNotice';
import {
  formatChange,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';
import { RankBadge } from '../sales-by-products/ProductRanking';

const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const pctChange = (a, b) =>
  b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : null;

const Change = ({ value, isNew }) => {
  const text = formatChange(value);
  if (!text)
    return <span className="text-text-gray">{isNew ? 'new' : '-'}</span>;
  const Icon = value >= 0 ? FaArrowUp : FaArrowDown;
  return (
    <span
      className={`inline-flex items-center gap-1 ${value >= 0 ? 'text-green-700' : 'text-error'}`}
    >
      {text} <Icon className="text-[10px]" />
    </span>
  );
};

// one bar split in two (linked / walk-in, new / returning), with the amounts under it
const SplitBar = ({ title, parts, money }) => {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-2">
      <h4 className="text-sm font-semibold">{title}</h4>
      <div className="flex h-3 rounded-full overflow-hidden bg-gray-shadow10">
        {total > 0 &&
          parts.map((p) => (
            <span
              key={p.label}
              style={{
                width: `${(p.value / total) * 100}%`,
                backgroundColor: p.color,
              }}
              title={`${p.label}: ${money(p.value)}`}
            />
          ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {parts.map((p) => (
          <span key={p.label} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: p.color }}
            />
            {p.label}: <span className="font-semibold">{money(p.value)}</span>
            <span className="text-text-gray">
              ({total > 0 ? Math.round((p.value / total) * 1000) / 10 : 0}%
              {p.note ? ` · ${p.note}` : ''})
            </span>
          </span>
        ))}
      </div>
    </div>
  );
};

/*
  "Customer Sales" tab: the period's sales (the same ones as Total Sales, on the Gross/Net and
  discount switches) to linked customers against walk-ins (no customer on the sale), new against
  returning customers (new: first sale ever at these branches is in the period), and the top
  customers by spend. Customer details stay in My Customers: only names and numbers here.
  Gives the page its branch list, insight and export through onLoaded.
*/
const CustomerSales = ({ filters, onLoaded }) => {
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
  const [search, setSearch] = useState('');
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchCustomerSalesReportService(JSON.parse(requestKey)).then((response) => {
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
  const shownCompare = data?.compareTotals ? compare : null;
  const periodName = rangeLabel(from, to);
  const compareName = shownCompare
    ? rangeLabel(shownCompare.from, shownCompare.to)
    : null;

  const rows = useMemo(() => {
    const list = (data?.customers || []).map((c, i) => ({ ...c, rank: i + 1 }));
    const term = search.trim().toLowerCase();
    return term
      ? list.filter(
          (c) =>
            c.name.toLowerCase().includes(term) ||
            String(c.customerNumber || '')
              .toLowerCase()
              .includes(term)
        )
      : list;
  }, [data, search]);

  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const top = data.customers[0];
    let insight = `${periodName}: ${t.linked.share}% of sales (${money(t.linked.sales)}) were to ${formatCount(t.customers)} linked customer(s); walk-ins made ${money(t.walkIn.sales)}.`;
    if (t.customers) {
      insight += ` ${formatCount(t.newCustomers)} new and ${formatCount(t.returningCustomers)} returning; ${formatCount(t.repeatCustomers)} came more than once. ${money(t.perCustomer)} spent per customer.`;
    }
    if (top) insight += ` Top customer: ${top.name} (${money(top.sales)}).`;
    if (t.redeemers.customers && t.nonRedeemers.customers) {
      insight += ` Customers who used a reward spent ${money(t.redeemers.perCustomer)} each, against ${money(t.nonRedeemers.perCustomer)} for the others.`;
    }
    if (shownCompare && data.change) {
      const c = formatChange(data.change.linkedSales);
      if (c) insight += ` Customer sales ${c} against ${compareName}.`;
    }
    const branchNames = branchIds.length
      ? data.filters.branches
          .filter((b) => branchIds.includes(b._id))
          .map((b) => b.name)
      : ['All branches'];
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Customer Sales',
        fileName: `customer-sales_${from}_${to}`,
        metadata: {
          Report: 'Customer Sales',
          Period: periodName,
          ...(compareName ? { 'Compared with': compareName } : {}),
          Branches: branchNames,
          'Linked customers': `${money(t.linked.sales)} (${t.linked.share}%) from ${t.linked.transactions} sales`,
          'Walk-ins': `${money(t.walkIn.sales)} (${t.walkIn.share}%) from ${t.walkIn.transactions} sales`,
          'New / returning customers': `${t.newCustomers} / ${t.returningCustomers}`,
          Figures: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts`,
          ...(data.customerCount > data.customers.length
            ? {
                Note: `top ${data.customers.length} of ${data.customerCount} customers`,
              }
            : {}),
          Generated: new Date().toLocaleString(),
        },
        data: data.customers.map((c, i) => ({
          Rank: i + 1,
          Customer: c.name,
          'Customer no.': c.customerNumber || '',
          Spend: c.sales,
          Sales: c.transactions,
          Visits: c.visits,
          'Share of customer sales (%)': c.share,
          New: c.isNew ? 'yes' : 'no',
          'Last visit': c.lastVisit
            ? new Date(c.lastVisit).toLocaleDateString()
            : '',
          ...(compareName
            ? { [`Spend ${compareName}`]: c.compare?.sales ?? 0 }
            : {}),
        })),
        totals: {
          Rank: '',
          Customer: `Linked customers (${t.customers})`,
          'Customer no.': '',
          Spend: t.linked.sales,
          Sales: t.linked.transactions,
          Visits: '',
          'Share of customer sales (%)': t.linked.sales > 0 ? 100 : 0,
          New: t.newCustomers,
          'Last visit': '',
          ...(compareName
            ? { [`Spend ${compareName}`]: data.compareTotals.linked.sales }
            : {}),
        },
      },
    });
  }, [
    data,
    money,
    shownCompare,
    compareName,
    periodName,
    branchIds,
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

  const t = data.totals;
  const ct = shownCompare ? data.compareTotals : null;
  const ch = shownCompare ? data.change : null;

  return (
    <div
      className={`flex flex-col gap-4 bg-white transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      <BasisNotice basis={data.basis} money={money} showDiscounts={false} />

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-4 justify-items-center">
        <KpiCard
          title="Customer Sales"
          value={money(t.linked.sales)}
          subText={`${t.linked.share}% of all sales`}
          change={ch?.linkedSales}
          showChange={Boolean(ct)}
        />
        <KpiCard
          title="Customers"
          value={formatCount(t.customers)}
          subText={`${formatCount(t.newCustomers)} new · ${formatCount(t.returningCustomers)} returning`}
          change={ch?.customers}
          showChange={Boolean(ct)}
          color="bg-[#EE7D00]"
        />
        <KpiCard
          title="Spend per Customer"
          value={money(t.perCustomer)}
          subText={`${t.visitsPerCustomer} visits each`}
          change={ch?.perCustomer}
          showChange={Boolean(ct)}
          color="bg-brand-blue"
        />
        <KpiCard
          title="Came Back"
          value={formatCount(t.repeatCustomers)}
          subText={
            t.customers
              ? `${Math.round((t.repeatCustomers / t.customers) * 1000) / 10}% visited more than once`
              : 'no customers'
          }
        />
      </section>

      <section className="mx-3 sm:mx-5 grid grid-cols-1 lg:grid-cols-2 gap-3">
        <SplitBar
          title="Linked customers and walk-ins"
          money={money}
          parts={[
            {
              label: 'Linked customers',
              value: t.linked.sales,
              color: '#739400',
              note: `${formatCount(t.linked.transactions)} sales`,
            },
            {
              label: 'Walk-ins',
              value: t.walkIn.sales,
              color: '#9CA3AF',
              note: `${formatCount(t.walkIn.transactions)} sales`,
            },
          ]}
        />
        <SplitBar
          title="New and returning customers"
          money={money}
          parts={[
            {
              label: 'New',
              value: t.newSales,
              color: '#1FA2C4',
              note: `${formatCount(t.newCustomers)} customers`,
            },
            {
              label: 'Returning',
              value: t.returningSales,
              color: '#003399',
              note: `${formatCount(t.returningCustomers)} customers`,
            },
          ]}
        />
      </section>
      {ct && (
        <p className="mx-3 sm:mx-5 -mt-2 text-xs text-text-gray">
          {compareName}: {money(ct.linked.sales)} to {formatCount(ct.customers)}{' '}
          customers ({ct.linked.share}% of sales),{' '}
          {formatCount(ct.newCustomers)} new.
        </p>
      )}

      {/* do customers who use rewards spend more? */}
      {t.customers > 0 && (
        <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
          <h3 className="font-semibold">Reward users and other customers</h3>
          <div className="overflow-x-auto rounded-lg border border-gray-border">
            <table className="w-full text-sm">
              <thead className="bg-gray-shadow10">
                <tr>
                  <th className={`${th} text-left`} />
                  <th className={`${th} text-right`}>Customers</th>
                  <th className={`${th} text-right`}>Spend</th>
                  <th className={`${th} text-right`}>Per customer</th>
                  <th className={`${th} text-right`}>Per sale</th>
                  <th className={`${th} text-right`}>Visits each</th>
                  <th className={`${th} text-right`}>Came back</th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    key: 'redeemers',
                    label: 'Used a reward',
                    g: t.redeemers,
                    then: ct?.redeemers,
                  },
                  {
                    key: 'others',
                    label: 'Did not',
                    g: t.nonRedeemers,
                    then: ct?.nonRedeemers,
                  },
                ].map(({ key, label, g, then }) => (
                  <tr key={key} className="border-t border-gray-border">
                    <td className={`${td} font-medium`}>{label}</td>
                    <td className={`${td} text-right`}>
                      {formatCount(g.customers)}
                    </td>
                    <td className={`${td} text-right`}>{money(g.sales)}</td>
                    <td className={`${td} text-right font-medium`}>
                      {g.customers ? money(g.perCustomer) : '-'}
                      {then && then.customers > 0 && g.customers > 0 && (
                        <span className="block text-xs font-normal">
                          <Change
                            value={pctChange(g.perCustomer, then.perCustomer)}
                          />
                        </span>
                      )}
                    </td>
                    <td className={`${td} text-right`}>
                      {g.transactions ? money(g.perSale) : '-'}
                    </td>
                    <td className={`${td} text-right`}>
                      {g.customers ? g.visitsPerCustomer : '-'}
                    </td>
                    <td className={`${td} text-right`}>
                      {g.customers ? `${g.repeatShare}%` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {t.redeemers.customers > 0 && t.nonRedeemers.customers > 0 && (
            <p className="text-sm">
              Customers who used a reward spent{' '}
              <span className="font-semibold">
                {money(t.redeemers.perCustomer)}
              </span>{' '}
              each, against{' '}
              <span className="font-semibold">
                {money(t.nonRedeemers.perCustomer)}
              </span>{' '}
              for the others (
              {formatChange(
                pctChange(t.redeemers.perCustomer, t.nonRedeemers.perCustomer)
              )}
              ).
            </p>
          )}
          <p className="text-xs text-text-gray">
            Linked customers only. &quot;Used a reward&quot;: a cash discount or
            free product on at least one sale in this period. Their spend
            includes those sales (on the figures chosen above). Customers who
            already buy often earn rewards more easily, so a gap shows who uses
            rewards, not proof that rewards caused it. What rewards cost is in
            My Customers, Rewards given out.
          </p>
        </section>
      )}

      <section className="mx-3 sm:mx-5 mb-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">
            Top customers by spend
            {data.customerCount > data.customers.length &&
              ` (top ${data.customers.length} of ${formatCount(data.customerCount)})`}
          </h3>
          <div className="flex items-center gap-2 h-10 rounded-lg border border-gray-border px-3 focus-within:border-brand-blue w-full sm:max-w-xs">
            <FaSearch className="text-text-gray shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or customer number"
              className="w-full bg-transparent outline-none text-sm"
            />
          </div>
        </div>
        {rows.length ? (
          <div className="max-h-[65vh] overflow-auto rounded-lg border border-gray-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-shadow10 z-10">
                <tr>
                  <th className={`${th} text-center w-14`}>Rank</th>
                  <th className={`${th} text-left`}>Customer</th>
                  <th className={`${th} text-right`}>Spend</th>
                  <th className={`${th} text-right`}>Sales</th>
                  <th className={`${th} text-right`}>Visits</th>
                  <th className={`${th} text-right`}>Share</th>
                  <th className={`${th} text-right`}>Last visit</th>
                  {ct && (
                    <th className={`${th} text-right`}>
                      Spend vs{' '}
                      <span className="normal-case">{compareName}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c._id} className="border-t border-gray-border">
                    <td className={`${td} text-center`}>
                      <RankBadge rank={c.rank} />
                    </td>
                    <td className={td}>
                      <span className="font-medium">{c.name}</span>
                      {c.isNew && (
                        <span className="ml-1.5 rounded bg-blue-100 px-1 text-[10px] text-brand-blue">
                          new
                        </span>
                      )}
                      {c.customerNumber && (
                        <span className="block text-xs text-text-gray">
                          {c.customerNumber}
                        </span>
                      )}
                    </td>
                    <td className={`${td} text-right font-medium`}>
                      {money(c.sales)}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(c.transactions)}
                    </td>
                    <td className={`${td} text-right`}>{c.visits}</td>
                    <td className={`${td} text-right`}>{c.share}%</td>
                    <td className={`${td} text-right text-text-gray`}>
                      {c.lastVisit
                        ? new Date(c.lastVisit).toLocaleDateString()
                        : '-'}
                    </td>
                    {ct && (
                      <td className={`${td} text-right`}>
                        <Change
                          value={pctChange(c.sales, c.compare?.sales || 0)}
                          isNew
                        />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-text-gray py-8 text-center">
            {search
              ? 'No customer matches your search.'
              : 'No sales to linked customers in this period.'}
          </p>
        )}
        <p className="text-xs text-text-gray">
          A walk-in is a sale with no customer linked at the till. A customer is
          new when their first sale ever at these branches is in this period. A
          visit is a day with at least one sale. See a customer&apos;s full
          history in My Customers.
        </p>
      </section>
    </div>
  );
};

export default CustomerSales;
