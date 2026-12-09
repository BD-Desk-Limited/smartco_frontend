import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FaChevronDown,
  FaChevronRight,
  FaMedal,
  FaSearch,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchSalesByShiftReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BasisNotice from '../../commons/BasisNotice';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';

const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';

const when = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
const clock = (value) =>
  new Date(value).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
const sameDay = (a, b) =>
  new Date(a).toDateString() === new Date(b).toDateString();
const timeSpan = (s) =>
  s.closedAt
    ? `${when(s.openedAt)} – ${sameDay(s.openedAt, s.closedAt) ? clock(s.closedAt) : when(s.closedAt)}`
    : `${when(s.openedAt)} – still open`;
const hoursText = (h) =>
  h === null || h === undefined ? '' : `${Math.round(h * 10) / 10} h`;

/*
  "Sales by Shift" tab (Pro: shifts): each shift opened in the period, with every sale made on it
  (one that runs past midnight keeps its late sales), on the Gross/Net and discount switches. The
  payment methods are what customers paid. Click a shift for its sellers and staff. No compare.
  Gives the page its branch list, insight and export through onLoaded.
*/
const SalesByShift = ({ filters, onLoaded }) => {
  const { from, to, branchIds, compare, taxBasis, discounts } = filters;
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
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(() => new Set());
  const toggle = (id) =>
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
    fetchSalesByShiftReportService(JSON.parse(requestKey)).then((response) => {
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
  const periodName = rangeLabel(from, to);
  const branchNames = useMemo(
    () =>
      branchIds.length
        ? (data?.filters.branches || [])
            .filter((b) => branchIds.includes(b._id))
            .map((b) => b.name)
        : ['All branches'],
    [branchIds, data]
  );
  // payment methods some shift took money with (the rest would be empty columns)
  const methods = useMemo(
    () =>
      (data?.methods || []).filter(
        (m) => (data.totals.methods[m.value] || 0) > 0
      ),
    [data]
  );
  const best = useMemo(
    () =>
      [...(data?.shifts || [])]
        .filter((s) => s.transactions > 0)
        .sort((a, b) => b.sales - a.sales)[0] || null,
    [data]
  );
  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = data?.shifts || [];
    return term
      ? list.filter((s) =>
          [s.name, s.number, s.branch.name, ...s.staff.map((p) => p.name)]
            .join(' ')
            .toLowerCase()
            .includes(term)
        )
      : list;
  }, [data, search]);

  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    let insight = `${periodName}: ${formatCount(t.shifts)} shift(s) made ${formatCount(t.transactions)} sale(s) for ${money(t.sales)}, ${money(t.perShift)} per shift on average.`;
    if (best) {
      insight += ` Best: ${best.name} ${best.number} (${money(best.sales)}, ${best.share}% of shift sales).`;
    }
    const quiet = data.shifts.filter(
      (s) => s.status === 'closed' && !s.transactions
    ).length;
    if (quiet) insight += ` ${quiet} closed shift(s) had no sales.`;
    if (t.unpaid > 0) insight += ` ${money(t.unpaid)} is still unpaid.`;
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Sales by Shift',
        fileName: `sales-by-shift_${from}_${to}`,
        metadata: {
          Report: 'Sales by Shift',
          Period: `${periodName} (shifts opened in it, with all their sales)`,
          Branches: branchNames,
          Figures: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts`,
          Generated: new Date().toLocaleString(),
        },
        data: data.shifts.map((s) => ({
          Shift: `${s.name} ${s.number}`,
          Branch: s.branch.name,
          Opened: when(s.openedAt),
          Closed: s.closedAt ? when(s.closedAt) : 'still open',
          Hours: s.hours ?? '',
          Staff: s.staff.map((p) => p.name).join(', '),
          Sales: s.sales,
          Transactions: s.transactions,
          'Avg spent': s.average,
          'Share (%)': s.share,
          ...Object.fromEntries(
            data.methods.map((m) => [m.label, s.methods[m.value] || 0])
          ),
          Unpaid: s.unpaid,
          Sellers: s.sellers
            .map((x) => `${x.name}: ${x.sales} (${x.transactions})`)
            .join('; '),
        })),
        totals: {
          Shift: `Total (${t.shifts} shifts)`,
          Branch: '',
          Opened: '',
          Closed: '',
          Hours: '',
          Staff: '',
          Sales: t.sales,
          Transactions: t.transactions,
          'Avg spent': t.average,
          'Share (%)': t.sales > 0 ? 100 : 0,
          ...Object.fromEntries(
            data.methods.map((m) => [m.label, t.methods[m.value] || 0])
          ),
          Unpaid: t.unpaid,
          Sellers: '',
        },
      },
    });
  }, [data, best, money, periodName, branchNames, from, to, onLoaded]);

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
  const open = data.shifts.filter((s) => s.status === 'open').length;
  const cols = 8 + methods.length + (t.unpaid > 0 ? 1 : 0);

  return (
    <div
      className={`flex flex-col gap-4 bg-white transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      <BasisNotice basis={data.basis} money={money} showDiscounts={false} />
      {(compare || data.truncated) && (
        <div className="mx-3 sm:mx-5 rounded-lg bg-yellow-50 border border-yellow-200 px-3 py-2 text-xs text-yellow-900 flex flex-col gap-1">
          {compare && <span>Compare is not used on this tab.</span>}
          {data.truncated && (
            <span>
              Only the latest {formatCount(data.shifts.length)} shifts are
              shown. Choose a shorter period to see them all.
            </span>
          )}
        </div>
      )}

      <section className="flex flex-wrap justify-center gap-3 px-3 sm:px-4">
        <KpiCard
          title="Shifts"
          value={formatCount(t.shifts)}
          subText={open ? `${open} still open` : 'opened in the period'}
        />
        <KpiCard
          title="Sales on Shifts"
          value={money(t.sales)}
          subText={`${formatCount(t.transactions)} sale(s), avg ${money(t.average)}`}
          color="bg-brand-blue"
        />
        <KpiCard
          title="Avg. Sales per Shift"
          value={money(t.perShift)}
          color="bg-[#EE7D00]"
        />
        <KpiCard
          title="Best Shift"
          value={best ? `${best.name} ${best.number}` : '-'}
          subText={best ? money(best.sales) : 'no sales'}
          RightBatch={{
            show: Boolean(best),
            batch: () => (
              <FaMedal className="text-2xl m-2" style={{ color: '#E5A800' }} />
            ),
          }}
        />
      </section>

      <section className="mx-3 sm:mx-5 mb-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2 h-10 rounded-lg border border-gray-border px-3 focus-within:border-brand-blue w-full sm:max-w-xs">
          <FaSearch className="text-text-gray shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shifts, branches or staff"
            className="w-full bg-transparent outline-none text-sm"
          />
        </div>

        {rows.length ? (
          <div className="max-h-[65vh] overflow-auto rounded-lg border border-gray-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-shadow10 z-10">
                <tr>
                  <th className="w-8" />
                  <th className={`${th} text-left`}>Shift</th>
                  <th className={`${th} text-left`}>Time</th>
                  <th className={`${th} text-right`}>Staff</th>
                  <th className={`${th} text-right`}>Sales</th>
                  <th className={`${th} text-right`}>Transactions</th>
                  <th className={`${th} text-right`}>Avg spent</th>
                  <th className={`${th} text-right`}>Share</th>
                  {methods.map((m) => (
                    <th key={m.value} className={`${th} text-right`}>
                      {m.label}
                    </th>
                  ))}
                  {t.unpaid > 0 && (
                    <th className={`${th} text-right`}>Unpaid</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const isOpen = expanded.has(s._id);
                  return (
                    <React.Fragment key={s._id}>
                      <tr
                        onClick={() => toggle(s._id)}
                        onKeyDown={(e) => e.key === 'Enter' && toggle(s._id)}
                        tabIndex={0}
                        aria-expanded={isOpen}
                        className={`border-t border-gray-border cursor-pointer hover:bg-gray-shadow10 focus:bg-gray-shadow10 outline-none ${s.transactions ? '' : 'text-text-gray'}`}
                      >
                        <td className={`${td} text-text-gray`}>
                          {isOpen ? <FaChevronDown /> : <FaChevronRight />}
                        </td>
                        <td className={td}>
                          <span className="block font-medium text-brand-green">
                            {s.name} {s.number}
                            {s.status === 'open' && (
                              <span className="ml-2 rounded-full bg-green-shadow7 text-brand-green text-[10px] px-2 py-0.5 align-middle">
                                open
                              </span>
                            )}
                          </span>
                          <span className="block text-xs text-text-gray">
                            {s.branch.name}
                          </span>
                        </td>
                        <td className={td}>
                          <span className="block">{timeSpan(s)}</span>
                          <span className="block text-xs text-text-gray">
                            {hoursText(s.hours)}
                          </span>
                        </td>
                        <td className={`${td} text-right`}>
                          {formatCount(s.staff.length)}
                        </td>
                        <td className={`${td} text-right font-semibold`}>
                          {money(s.sales)}
                        </td>
                        <td className={`${td} text-right`}>
                          {formatCount(s.transactions)}
                        </td>
                        <td className={`${td} text-right`}>
                          {money(s.average)}
                        </td>
                        <td className={`${td} text-right`}>{s.share}%</td>
                        {methods.map((m) => (
                          <td key={m.value} className={`${td} text-right`}>
                            {money(s.methods[m.value] || 0)}
                          </td>
                        ))}
                        {t.unpaid > 0 && (
                          <td
                            className={`${td} text-right ${s.unpaid > 0 ? 'text-error' : ''}`}
                          >
                            {money(s.unpaid)}
                          </td>
                        )}
                      </tr>
                      {isOpen && (
                        <tr className="bg-background-1">
                          <td />
                          <td colSpan={cols - 1} className="px-3 py-3">
                            <ShiftDetail shift={s} money={money} />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot className="sticky bottom-0 bg-gray-shadow10 font-semibold">
                <tr className="border-t border-gray-border">
                  <td />
                  <td className={td} colSpan={3}>
                    Total ({formatCount(t.shifts)} shifts)
                  </td>
                  <td className={`${td} text-right`}>{money(t.sales)}</td>
                  <td className={`${td} text-right`}>
                    {formatCount(t.transactions)}
                  </td>
                  <td className={`${td} text-right`}>{money(t.average)}</td>
                  <td className={`${td} text-right`}>
                    {t.sales > 0 ? '100%' : '0%'}
                  </td>
                  {methods.map((m) => (
                    <td key={m.value} className={`${td} text-right`}>
                      {money(t.methods[m.value] || 0)}
                    </td>
                  ))}
                  {t.unpaid > 0 && (
                    <td className={`${td} text-right text-error`}>
                      {money(t.unpaid)}
                    </td>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <p className="text-sm text-text-gray text-center py-10">
            {data.shifts.length
              ? 'No shift matches your search.'
              : 'No shift was opened in this period at these branches.'}
          </p>
        )}
      </section>
    </div>
  );
};

// one shift opened up: who sold what, and who was on it
const ShiftDetail = ({ shift, money }) => (
  <div className="flex flex-col lg:flex-row gap-4 text-sm">
    <div className="flex-1 min-w-0">
      <h4 className="font-semibold mb-1">By seller</h4>
      {shift.sellers.length ? (
        <table className="w-full text-sm">
          <tbody>
            {shift.sellers.map((x) => (
              <tr key={x._id || x.name} className="border-t border-gray-border">
                <td className="py-1.5 pr-3">{x.name}</td>
                <td className="py-1.5 pr-3 text-right">{money(x.sales)}</td>
                <td className="py-1.5 pr-3 text-right text-text-gray">
                  {formatCount(x.transactions)} sale(s)
                </td>
                <td className="py-1.5 text-right text-text-gray">{x.share}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-text-gray">No sales on this shift.</p>
      )}
    </div>
    <div className="lg:w-72 flex flex-col gap-1">
      <h4 className="font-semibold">On the shift</h4>
      <p className="text-text-gray">
        {shift.staff.length
          ? shift.staff
              .map(
                (p) =>
                  `${p.name}${p.position === 'production' ? ' (production)' : ''}`
              )
              .join(', ')
          : 'Nobody was invited.'}
      </p>
      <p className="text-xs text-text-gray">
        Opened by {shift.openedBy || 'someone'} on {when(shift.openedAt)}
        {shift.closedAt
          ? `; closed by ${shift.closedBy || 'someone'} on ${when(shift.closedAt)}`
          : '; still open'}
        .
      </p>
    </div>
  </div>
);

export default SalesByShift;
