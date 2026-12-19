'use client';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { FaDownload, FaExclamationTriangle, FaTimes } from 'react-icons/fa';
import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '@/components/account/admin/shell/SubHeader';
import SideBar from '@/components/account/admin/shell/SideBar';
import PageDescription from '@/components/account/common/PageDescription';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import DateRangeButton from '@/components/account/admin/reports/components/commons/DateRangeButton';
import {
  bucketLabel,
  formatMoney,
  rangeLabel,
  ymd,
} from '@/components/account/admin/reports/reportFormat';
import {
  downloadVatLinesService,
  fetchVatLinesService,
  fetchVatReportService,
} from '@/services/taxBandServices';
import { TAX_MANAGEMENT_SUB_MENUS } from '../TaxManagementSideBarItems';

/*
  Tax Management > VAT report: how the VAT on sales was arrived at, from the totals down to each
  product line of each sale (when, which order, which branch, who sold it), for a tax audit.
  Server: controllers/taxReportController.js (the same rules as the till).
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const num = 'text-right tabular-nums';
const DOWN = '#DC2626';
const TABS = [
  { key: 'period', label: 'By date' },
  { key: 'branch', label: 'By branch' },
  { key: 'product', label: 'By product' },
];
const rateText = (r) =>
  r === null || r === undefined
    ? 'No tax band'
    : `${Number(r).toLocaleString('en', { maximumFractionDigits: 2 })}%`;
const time = (at) =>
  new Date(at).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const thisMonth = () => {
  const t = new Date();
  return { from: ymd(new Date(t.getFullYear(), t.getMonth(), 1)), to: ymd(t) };
};

const Kpi = ({ label, value, note }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 bg-white">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">{value}</span>
    <span className="text-xs text-text-gray">{note}</span>
  </div>
);

const save = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};

const VatReport = ({ pageDescription }) => {
  const [openSidebar, setOpenSidebar] = useState(false);
  const [period, setPeriod] = useState(thisMonth);
  const [branch, setBranch] = useState('');
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState('period');
  const [lineFilter, setLineFilter] = useState(null); // { label, ...filters }
  const [lines, setLines] = useState(null);
  const [linesError, setLinesError] = useState(null);
  const [page, setPage] = useState(1);
  const [downloading, setDownloading] = useState(false);
  const linesRef = useRef(null);

  const scope = useMemo(
    () => ({ ...period, branchIds: branch ? [branch] : [] }),
    [period, branch]
  );
  const requestKey = `${JSON.stringify(scope)}${attempt}`;
  const loading = result.key !== requestKey;

  useEffect(() => {
    let current = true;
    fetchVatReportService(scope).then((response) => {
      if (!current) return;
      if (response.data) setData(response.data);
      setResult({ key: requestKey, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [scope, requestKey]);

  // the lines shown: every line, or those of what was clicked
  const linesKey = JSON.stringify({ scope, lineFilter, page });
  useEffect(() => {
    let current = true;
    const { label, ...filters } = lineFilter || {};
    fetchVatLinesService({ ...scope, ...filters, page, pageSize: 50 }).then(
      (response) => {
        if (!current) return;
        setLinesError(response.error || null);
        if (response.data) setLines({ key: linesKey, ...response.data });
      }
    );
    return () => {
      current = false;
    };
  }, [scope, lineFilter, page, linesKey]);

  const money = useCallback(
    (v) => formatMoney(v, data?.currency),
    [data?.currency]
  );
  const show = (filter) => {
    setLineFilter(filter);
    setPage(1);
    linesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const download = async () => {
    setDownloading(true);
    const { label, ...filters } = lineFilter || {};
    const response = await downloadVatLinesService({ ...scope, ...filters });
    setDownloading(false);
    if (response.error) return setLinesError(response.error);
    save(response.data, `vat-lines_${period.from}_${period.to}.csv`);
  };

  const t = data?.totals;
  const periodName = rangeLabel(period.from, period.to);

  return (
    <div className="h-full w-full">
      <div className="w-full sticky top-0 z-50">
        <Header />
      </div>
      <SubHeader title="VAT report" />
      <div className="flex flex-col md:flex-row gap-0 w-full h-full relative">
        <div className="min-w-fit">
          <SideBar
            selectedSubMenu="vat-report"
            sideBarSubmenus={TAX_MANAGEMENT_SUB_MENUS}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>
        <div className="flex flex-col w-full min-w-0 p-2 md:p-5 gap-4 text-text-black">
          {/* period and branch */}
          <div className="flex flex-wrap items-center gap-2">
            <DateRangeButton
              value={period}
              onChange={(range) => {
                setPeriod(range);
                setLineFilter(null);
                setPage(1);
              }}
              align="left"
            />
            <select
              value={branch}
              onChange={(e) => {
                setBranch(e.target.value);
                setLineFilter(null);
                setPage(1);
              }}
              aria-label="Branch"
              className="h-9 rounded-md border border-gray-border px-2 text-sm bg-white"
            >
              <option value="">All branches</option>
              {(data?.filters.branches || []).map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
            {loading && (
              <span className="text-xs text-text-gray">Loading…</span>
            )}
          </div>

          {result.error && !loading && (
            <div className="flex flex-col items-start gap-2">
              <ErrorInterface error={result.error} />
              <button
                type="button"
                onClick={() => setAttempt((n) => n + 1)}
                className="text-brand-blue text-sm hover:underline"
              >
                Try again
              </button>
            </div>
          )}
          {!data ? (
            !result.error && <Spinner />
          ) : (
            <div
              className={`flex flex-col gap-4 transition-opacity ${loading ? 'opacity-60' : ''}`}
            >
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Kpi
                  label="Gross sales"
                  value={money(t.gross)}
                  note={`What customers paid · ${t.sales.toLocaleString('en')} sales`}
                />
                <Kpi
                  label="VAT"
                  value={money(t.vat)}
                  note={`On ${money(t.base)} of taxable sales`}
                />
                <Kpi
                  label="Other taxes"
                  value={money(t.productTax + t.otherTax)}
                  note="Products' own tax and any other tax"
                />
                <Kpi
                  label="Sales before tax"
                  value={money(t.netSales)}
                  note={`After ${money(t.discount)} of discounts`}
                />
              </section>

              {/* the working */}
              <section className="rounded-xl border border-gray-border bg-white overflow-x-auto">
                <h3 className="px-3 pt-3 text-sm font-semibold">
                  How the VAT was worked out · {periodName}
                </h3>
                <table className="w-full text-sm mt-2">
                  <tbody>
                    {[
                      [
                        '',
                        'Items sold, before tax',
                        t.value,
                        'Quantity × price, with the options chosen',
                      ],
                      [
                        '−',
                        'Discounts',
                        t.discount,
                        'Cash rewards, before tax. Taken off the taxable items.',
                      ],
                      ['=', 'Sales before tax', t.netSales, '', true],
                      [
                        '−',
                        'Exempt sales',
                        t.exempt,
                        'Products marked tax-free in the branch’s tax band',
                      ],
                      ['=', 'VAT base', t.base, 'What VAT is charged on', true],
                      [
                        '×',
                        'VAT rate',
                        null,
                        'The branch’s tax band rate on the day of each sale (see “By rate”)',
                      ],
                      ['=', 'VAT', t.vat, 'As recorded on each sale', true],
                      ['', '', null, ''],
                      ['', 'Sales before tax (from above)', t.netSales, ''],
                      ['+', 'VAT', t.vat, ''],
                      ['+', 'Products’ own tax', t.productTax, ''],
                      ['+', 'Other taxes', t.otherTax, ''],
                      [
                        '=',
                        'Gross sales',
                        t.gross,
                        'What customers paid',
                        true,
                      ],
                    ].map(([sign, label, value, note, total]) => (
                      <tr
                        key={`${sign}${label}`}
                        className={`border-t border-gray-border ${total ? 'font-semibold bg-gray-shadow10' : ''}`}
                      >
                        <td className={`${td} w-6 text-text-gray`}>{sign}</td>
                        <td className={`${td} whitespace-normal`}>
                          {label}
                          {note && (
                            <span className="block text-xs font-normal text-text-gray">
                              {note}
                            </span>
                          )}
                        </td>
                        <td className={`${td} ${num}`}>
                          {value === null ? '' : money(value)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {data.pricesIncludeTax && (
                  <p className="px-3 py-2 text-xs text-text-gray border-t border-gray-border">
                    Your shelf prices include tax. The till took the tax out of
                    each price, so the figures here are before tax and the tax
                    is shown on its own.
                  </p>
                )}
              </section>

              {/* by rate */}
              <section className="rounded-xl border border-gray-border bg-white overflow-x-auto">
                <h3 className="px-3 pt-3 text-sm font-semibold">By VAT rate</h3>
                <table className="w-full text-sm mt-2">
                  <thead className="bg-gray-shadow10 text-left">
                    <tr>
                      <th className={th}>Rate</th>
                      <th className={`${th} text-right`}>Sales</th>
                      <th className={`${th} text-right`}>VAT base</th>
                      <th className={`${th} text-right`}>Base × rate</th>
                      <th className={`${th} text-right`}>VAT recorded</th>
                      <th className={`${th} text-right`}>Difference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byRate.map((r) => {
                      const diff = r.rate === null ? 0 : r.vat - r.expected;
                      return (
                        <tr
                          key={String(r.rate)}
                          onClick={() =>
                            show({
                              label: `VAT rate ${rateText(r.rate)}`,
                              rate: r.rate === null ? 'none' : r.rate,
                            })
                          }
                          className="border-t border-gray-border cursor-pointer hover:bg-blue-50"
                        >
                          <td className={td}>{rateText(r.rate)}</td>
                          <td className={`${td} ${num}`}>{r.sales}</td>
                          <td className={`${td} ${num}`}>{money(r.base)}</td>
                          <td className={`${td} ${num}`}>
                            {r.rate === null ? '-' : money(r.expected)}
                          </td>
                          <td className={`${td} ${num}`}>{money(r.vat)}</td>
                          <td
                            className={`${td} ${num}`}
                            style={{
                              color: Math.abs(diff) >= 0.05 ? DOWN : undefined,
                            }}
                          >
                            {r.rate === null ? '-' : money(diff)}
                          </td>
                        </tr>
                      );
                    })}
                    {t.exempt > 0 && (
                      <tr
                        onClick={() =>
                          show({ label: 'Exempt items', rate: 'exempt' })
                        }
                        className="border-t border-gray-border cursor-pointer hover:bg-blue-50"
                      >
                        <td className={td}>Exempt</td>
                        <td className={`${td} ${num}`}>-</td>
                        <td className={`${td} ${num} text-text-gray`}>
                          {money(t.exempt)} (not taxed)
                        </td>
                        <td className={`${td} ${num}`}>-</td>
                        <td className={`${td} ${num}`}>{money(0)}</td>
                        <td className={`${td} ${num}`}>-</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </section>

              {/* to check */}
              {data.checks.count > 0 && (
                <section className="rounded-xl border border-amber-300 bg-amber-50 overflow-x-auto">
                  <div className="px-3 pt-3 flex flex-wrap items-center gap-2 text-sm">
                    <FaExclamationTriangle
                      className="text-amber-600"
                      aria-hidden
                    />
                    <span className="font-semibold">
                      {data.checks.count} sale
                      {data.checks.count === 1 ? '' : 's'} to check
                    </span>
                    <span className="text-text-gray">
                      The VAT recorded is not the rate × the VAT base. Check
                      these before you file.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        show({ label: 'Sales to check', checksOnly: true })
                      }
                      className="text-brand-blue hover:underline"
                    >
                      See their lines
                    </button>
                  </div>
                  <table className="w-full text-sm mt-2 bg-amber-50">
                    <thead className="text-left">
                      <tr>
                        <th className={th}>Order</th>
                        <th className={th}>When</th>
                        <th className={th}>Branch</th>
                        <th className={`${th} text-right`}>VAT base</th>
                        <th className={`${th} text-right`}>Rate</th>
                        <th className={`${th} text-right`}>Expected</th>
                        <th className={`${th} text-right`}>Recorded</th>
                        <th className={`${th} text-right`}>Difference</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.checks.sales.map((s) => (
                        <tr
                          key={s._id}
                          onClick={() =>
                            show({
                              label: `Order ${s.orderId}`,
                              orderId: s.orderId,
                            })
                          }
                          className="border-t border-amber-200 cursor-pointer hover:bg-amber-100"
                        >
                          <td className={td}>{s.orderId}</td>
                          <td className={td}>{time(s.at)}</td>
                          <td className={td}>{s.branch}</td>
                          <td className={`${td} ${num}`}>{money(s.base)}</td>
                          <td className={`${td} ${num}`}>{rateText(s.rate)}</td>
                          <td className={`${td} ${num}`}>
                            {s.expected === null ? '-' : money(s.expected)}
                          </td>
                          <td className={`${td} ${num}`}>{money(s.vat)}</td>
                          <td
                            className={`${td} ${num}`}
                            style={{ color: DOWN }}
                          >
                            {s.difference === null
                              ? s.reason
                              : money(s.difference)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}

              {/* breakdowns */}
              <section className="rounded-xl border border-gray-border bg-white overflow-x-auto">
                <div className="flex flex-wrap gap-1 p-2">
                  {TABS.map((x) => (
                    <button
                      key={x.key}
                      type="button"
                      onClick={() => setTab(x.key)}
                      aria-pressed={tab === x.key}
                      className={`px-3 py-1.5 rounded-md text-sm ${tab === x.key ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
                    >
                      {x.label}
                    </button>
                  ))}
                  <span className="ml-auto self-center text-xs text-text-gray px-2">
                    Click a row to see its lines
                  </span>
                </div>
                <table className="w-full text-sm">
                  <thead className="bg-gray-shadow10 text-left">
                    <tr>
                      <th className={th}>
                        {tab === 'period'
                          ? data.byPeriod.unit === 'day'
                            ? 'Day'
                            : 'Month'
                          : tab === 'branch'
                            ? 'Branch'
                            : 'Product'}
                      </th>
                      {tab === 'product' && (
                        <th className={`${th} text-right`}>Quantity</th>
                      )}
                      <th className={`${th} text-right`}>Sales before tax</th>
                      <th className={`${th} text-right`}>Exempt</th>
                      <th className={`${th} text-right`}>VAT base</th>
                      <th className={`${th} text-right`}>VAT</th>
                      <th className={`${th} text-right`}>Product tax</th>
                      <th className={`${th} text-right`}>Gross</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(tab === 'period'
                      ? data.byPeriod.rows.map((r) => ({
                          ...r,
                          id: r.key,
                          title:
                            data.byPeriod.unit === 'day'
                              ? time(`${r.key}T12:00:00`).split(',')[0]
                              : bucketLabel(r.key),
                          filter: { label: r.key, day: r.key },
                        }))
                      : tab === 'branch'
                        ? data.byBranch.map((r) => ({
                            ...r,
                            id: r._id,
                            title: (
                              <>
                                {r.name}
                                <span className="block text-xs text-text-gray">
                                  {r.taxBand
                                    ? `${r.taxBand}: ${r.rates.map(rateText).join(', ')}`
                                    : 'No tax band'}
                                </span>
                              </>
                            ),
                            filter: { label: r.name, branch: r._id },
                          }))
                        : data.byProduct.map((r) => ({
                            ...r,
                            id: r.product,
                            title: r.name,
                            filter: { label: r.name, product: r.product },
                          }))
                    ).map((r) => (
                      <tr
                        key={r.id}
                        onClick={() => show(r.filter)}
                        className="border-t border-gray-border cursor-pointer hover:bg-blue-50"
                      >
                        <td className={`${td} whitespace-normal`}>{r.title}</td>
                        {tab === 'product' && (
                          <td className={`${td} ${num}`}>
                            {r.quantity.toLocaleString('en')}
                          </td>
                        )}
                        <td className={`${td} ${num}`}>{money(r.netSales)}</td>
                        <td className={`${td} ${num}`}>{money(r.exempt)}</td>
                        <td className={`${td} ${num}`}>{money(r.base)}</td>
                        <td className={`${td} ${num} font-semibold`}>
                          {money(r.vat)}
                        </td>
                        <td className={`${td} ${num}`}>
                          {money(r.productTax)}
                        </td>
                        <td className={`${td} ${num}`}>{money(r.gross)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              {/* every line */}
              <section
                ref={linesRef}
                className="rounded-xl border border-gray-border bg-white overflow-x-auto scroll-mt-20"
              >
                <div className="flex flex-wrap items-center gap-2 p-3">
                  <h3 className="text-sm font-semibold">Every item sold</h3>
                  {lineFilter && (
                    <span className="flex items-center gap-1 rounded-full bg-blue-50 border border-brand-blue px-2 py-0.5 text-xs">
                      {lineFilter.label}
                      <button
                        type="button"
                        aria-label="Show every line"
                        onClick={() => show(null)}
                        className="p-0.5"
                      >
                        <FaTimes />
                      </button>
                    </span>
                  )}
                  {lines && (
                    <span className="text-xs text-text-gray">
                      {lines.total.toLocaleString('en')} lines · VAT{' '}
                      {money(lines.sums.vat)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={download}
                    disabled={downloading || !lines?.total}
                    className="ml-auto h-9 px-3 rounded-md border border-brand-blue text-brand-blue text-sm flex items-center gap-2 disabled:opacity-50"
                  >
                    <FaDownload className="text-xs" />
                    {downloading ? 'Preparing…' : 'Download (CSV)'}
                  </button>
                </div>
                {linesError && (
                  <p className="px-3 pb-2 text-sm text-red-600">{linesError}</p>
                )}
                {!lines ? (
                  <Spinner />
                ) : lines.total === 0 ? (
                  <p className="px-3 py-6 text-sm text-text-gray text-center">
                    No items sold.
                  </p>
                ) : (
                  <div
                    className={`transition-opacity ${lines.key !== linesKey ? 'opacity-60' : ''}`}
                  >
                    <table className="w-full text-sm">
                      <thead className="bg-gray-shadow10 text-left">
                        <tr>
                          <th className={th}>When</th>
                          <th className={th}>Order</th>
                          <th className={th}>Branch · seller</th>
                          <th className={th}>Product</th>
                          <th className={`${th} text-right`}>Qty</th>
                          <th className={`${th} text-right`}>Unit price</th>
                          <th className={`${th} text-right`}>Value</th>
                          <th className={`${th} text-right`}>Discount</th>
                          <th className={`${th} text-right`}>VAT base</th>
                          <th className={`${th} text-right`}>Rate</th>
                          <th className={`${th} text-right`}>VAT</th>
                          <th className={`${th} text-right`}>Product tax</th>
                          <th className={`${th} text-right`}>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lines.items.map((l, i) => (
                          <tr
                            key={`${l.sale}-${i}`}
                            className="border-t border-gray-border"
                          >
                            <td className={td}>{time(l.at)}</td>
                            <td className={td}>
                              <button
                                type="button"
                                onClick={() =>
                                  show({
                                    label: `Order ${l.orderId}`,
                                    orderId: l.orderId,
                                  })
                                }
                                className="text-brand-blue hover:underline"
                              >
                                {l.orderId}
                              </button>
                            </td>
                            <td className={td}>
                              {l.branchName}
                              {l.sellerName && (
                                <span className="block text-xs text-text-gray">
                                  {l.sellerName}
                                </span>
                              )}
                            </td>
                            <td className={`${td} whitespace-normal`}>
                              {l.name}
                            </td>
                            <td className={`${td} ${num}`}>
                              {l.quantity.toLocaleString('en')}
                            </td>
                            <td className={`${td} ${num}`}>
                              {money(l.unitPrice)}
                            </td>
                            <td className={`${td} ${num}`}>{money(l.value)}</td>
                            <td className={`${td} ${num}`}>
                              {l.discount ? `−${money(l.discount)}` : '-'}
                            </td>
                            <td className={`${td} ${num}`}>
                              {l.isExempt ? 'Exempt' : money(l.base)}
                            </td>
                            <td className={`${td} ${num}`}>
                              {l.isExempt ? '-' : rateText(l.rate)}
                            </td>
                            <td className={`${td} ${num} font-semibold`}>
                              {money(l.vat)}
                            </td>
                            <td className={`${td} ${num}`}>
                              {money(l.productTax)}
                            </td>
                            <td className={`${td} ${num}`}>{money(l.gross)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {lines.pages > 1 && (
                      <div className="flex items-center justify-center gap-3 p-3 text-sm">
                        <button
                          type="button"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => p - 1)}
                          className="px-3 h-8 rounded-md border border-gray-border disabled:opacity-40"
                        >
                          Previous
                        </button>
                        <span>
                          Page {lines.page} of {lines.pages}
                        </span>
                        <button
                          type="button"
                          disabled={page >= lines.pages}
                          onClick={() => setPage((p) => p + 1)}
                          className="px-3 h-8 rounded-md border border-gray-border disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          )}
          <PageDescription pageDescription={pageDescription} />
        </div>
      </div>
    </div>
  );
};

export default VatReport;
