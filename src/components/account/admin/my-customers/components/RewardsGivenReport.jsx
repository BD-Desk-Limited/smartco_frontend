import React, { useEffect, useMemo, useState } from 'react';
import { FaArrowDown, FaArrowUp } from 'react-icons/fa';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  fetchPromoOptionsService,
  fetchRewardsGivenReportService,
} from '@/services/customerServices';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import ExportContent from '@/components/account/common/ExportContent';
import SalesReportFilters from '@/components/account/admin/reports/components/sales-reports/SalesReportFilters';
import { presetRange } from '@/components/account/admin/reports/components/commons/DateRangeButton';
import KpiCard from '@/components/account/admin/reports/components/commons/KpiCard';
import {
  formatChange,
  rangeLabel,
} from '@/components/account/admin/reports/reportFormat';

// currency: the symbol the promo options give ('₦'), or nothing
const formatAmount = (n, currency = '') =>
  `${currency}${Number(n || 0).toLocaleString('en', {
    minimumFractionDigits: Number.isInteger(Number(n || 0)) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

const pctChange = (a, b) =>
  b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : null;

const Change = ({ value }) => {
  const text = formatChange(value);
  if (!text) return <span className="text-text-gray">-</span>;
  const Icon = value >= 0 ? FaArrowUp : FaArrowDown;
  // more given out is a cost: up is shown in amber, not green
  return (
    <span
      className={`inline-flex items-center gap-1 ${value >= 0 ? 'text-amber-700' : 'text-green-700'}`}
    >
      {text} <Icon className="text-[10px]" />
    </span>
  );
};

const Table = ({ title, head, rows }) => (
  <div className="border rounded-lg p-3 flex flex-col gap-2">
    <h3 className="font-semibold text-sm">{title}</h3>
    {rows.length === 0 ? (
      <p className="text-sm text-text-gray">Nothing in this period.</p>
    ) : (
      <ResponsiveTable
        layout="table"
        dense
        align="left"
        maxHeightClass=""
        rows={rows}
        getRowKey={(r) => r.key}
        columns={head.map((h, i) => ({
          key: h,
          header: h,
          align: i > 0 ? 'right' : 'left',
          cell: (r) => r.cells[i],
        }))}
      />
    )}
  </div>
);

const promoKey = (r) => `${r.promoId ?? 'deleted'}-${r.type ?? 'other'}`;

/*
  Rewards given out in a period: cash taken off sales (split into the % part and the fixed part of
  each offer) and free products handed over, by day, promo, product and branch. Uses the sales
  reports' controls: period, several branches, Compare and Export. Managers only see their
  branches (the server checks). Whether rewards bring sales is in Reports, Customer Sales.
*/
const RewardsGivenReport = () => {
  const [filters, setFilters] = useState(() => ({
    ...presetRange('this-month'),
    branchIds: [],
    compare: null,
  }));
  const [branches, setBranches] = useState([]);
  const [currency, setCurrency] = useState('');
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: '' });
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchPromoOptionsService()
      .then((res) => {
        const o = res?.data || res;
        setBranches(o?.branches || []);
        setCurrency(o?.currency || '');
      })
      .catch(() => {});
  }, []);

  const requestKey = JSON.stringify({
    from: filters.from,
    to: filters.to,
    branchIds: filters.branchIds,
    compare: filters.compare
      ? { from: filters.compare.from, to: filters.compare.to }
      : null,
  });
  const loading = result.key !== requestKey;
  const error = loading ? '' : result.error;
  useEffect(() => {
    let current = true;
    const body = JSON.parse(requestKey);
    fetchRewardsGivenReportService({
      from: body.from,
      to: body.to,
      ...(body.branchIds.length ? { branchIds: body.branchIds } : {}),
      ...(body.compare ? { compare: body.compare } : {}),
    })
      .then((res) => {
        if (!current) return;
        if (res?.data) setData(res.data);
        setResult({ key: requestKey, error: res?.error || '' });
      })
      .catch((e) => {
        if (current) {
          setResult({
            key: requestKey,
            error: e?.message || 'Could not load the report.',
          });
        }
      });
    return () => {
      current = false;
    };
  }, [requestKey]);

  const money = (n) => formatAmount(n, currency);
  const periodName = rangeLabel(filters.from, filters.to);
  const then = data?.compare || null;
  const compareName = then
    ? rangeLabel(filters.compare.from, filters.compare.to)
    : null;
  const t = data?.totals;

  const thenPromo = useMemo(
    () => new Map((then?.byPromo || []).map((r) => [promoKey(r), r])),
    [then]
  );
  // promos of either period, this period's first
  const promoList = useMemo(() => {
    if (!data) return [];
    const seen = new Set(data.byPromo.map(promoKey));
    return [
      ...data.byPromo,
      ...(then?.byPromo || [])
        .filter((r) => !seen.has(promoKey(r)))
        .map((r) => ({
          ...r,
          count: 0,
          cash: 0,
          cashPercent: 0,
          cashFixed: 0,
          productValue: 0,
        })),
    ];
  }, [data, then]);

  const branchNames = filters.branchIds.length
    ? branches
        .filter((b) => filters.branchIds.includes(b._id))
        .map((b) => b.name)
    : ['All branches'];

  const exportData = t
    ? {
        metadata: {
          Report: 'Rewards given out',
          Period: periodName,
          ...(compareName ? { 'Compared with': compareName } : {}),
          Branches: branchNames,
          'Cash given': money(t.cash),
          '% offers': money(t.cashPercent),
          'Fixed-amount offers': money(t.cashFixed),
          ...(t.cashOther > 0
            ? { 'Cash not split (older sales)': money(t.cashOther) }
            : {}),
          'Free products (retail value)': money(t.productValue),
          'Total given out': money(t.totalValue),
          'Rewards used': `${t.count}${t.flagged ? ` (${t.flagged} flagged)` : ''}`,
          Generated: new Date().toLocaleString(),
        },
        data: promoList.map((r) => ({
          Promo: r.name,
          Type: r.type === 'product' ? 'free product' : r.type || '',
          Used: r.count,
          Cash: r.cash,
          '% part': r.cashPercent,
          'Fixed part': r.cashFixed,
          'Free products': r.productValue,
          ...(then
            ? {
                [`Used ${compareName}`]: thenPromo.get(promoKey(r))?.count ?? 0,
                [`Given ${compareName}`]:
                  (thenPromo.get(promoKey(r))?.cash ?? 0) +
                  (thenPromo.get(promoKey(r))?.productValue ?? 0),
              }
            : {}),
        })),
        totals: {
          Promo: 'Total',
          Type: '',
          Used: t.count,
          Cash: t.cash,
          '% part': t.cashPercent,
          'Fixed part': t.cashFixed,
          'Free products': t.productValue,
          ...(then
            ? {
                [`Used ${compareName}`]: then.totals.count,
                [`Given ${compareName}`]: then.totals.totalValue,
              }
            : {}),
        },
        sections: [
          {
            title: 'By branch',
            data: data.byBranch.map((r) => ({
              Branch: r.name,
              Used: r.count,
              Cash: r.cash,
              'Free products': r.productValue,
            })),
          },
          {
            title: 'Free products handed over',
            data: data.byProduct.map((r) => ({
              Product: r.name,
              Quantity: r.quantity,
              Value: r.value,
            })),
          },
          {
            title: 'By day',
            data: data.byDay.map((r) => ({
              Day: r.day,
              Used: r.count,
              Cash: r.cash,
              'Free products': r.productValue,
            })),
          },
        ],
      }
    : null;

  return (
    <div className="p-4 flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Rewards given out</h2>
        <SalesReportFilters
          filters={filters}
          setFilters={setFilters}
          branches={branches}
          canExport={Boolean(exportData)}
          onExport={() => setExporting(true)}
        />
      </div>

      {error && <p className="text-error text-sm">{error}</p>}
      {loading && !data && <p className="text-sm">Loading...</p>}

      {t && (
        <div
          className={`flex flex-col gap-4 transition-opacity ${loading ? 'opacity-60' : ''}`}
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 justify-items-center">
            <KpiCard
              title="Cash given"
              value={money(t.cash)}
              subText={`% offers ${money(t.cashPercent)} · fixed ${money(t.cashFixed)}`}
              change={data.change?.cash}
              showChange={Boolean(then)}
              color="bg-[#EE7D00]"
            />
            <KpiCard
              title="Free products"
              value={money(t.productValue)}
              subText="at retail value"
              change={data.change?.productValue}
              showChange={Boolean(then)}
              color="bg-[#EE7D00]"
            />
            <KpiCard
              title="Total given out"
              value={money(t.totalValue)}
              change={data.change?.totalValue}
              showChange={Boolean(then)}
              color="bg-[#EE7D00]"
            />
            <KpiCard
              title="Rewards used"
              value={String(t.count)}
              subText={t.flagged ? `${t.flagged} flagged` : 'none flagged'}
              change={data.change?.count}
              showChange={Boolean(then)}
              color="bg-brand-blue"
            />
          </div>
          {t.cashOther > 0 && (
            <p className="text-xs text-text-gray">
              {money(t.cashOther)} of cash rewards are from sales recorded
              before the % / fixed split, so they are in neither part. Running
              the rebuild script (scripts/rebuildSaleItemTaxes.js) splits them.
            </p>
          )}
          {then && (
            <p className="text-xs text-text-gray">
              {compareName}: {money(then.totals.totalValue)} given out (cash{' '}
              {money(then.totals.cash)}, free products{' '}
              {money(then.totals.productValue)}) in {then.totals.count} rewards.
              A rise is shown in amber: more given out is a cost.
            </p>
          )}

          {data.byDay.length > 0 && (
            <div className="border rounded-lg p-3 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.byDay}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v, name) => [money(v), name]} />
                  <Legend />
                  <Bar
                    dataKey="cashPercent"
                    name="% offers"
                    stackId="a"
                    fill="#16a34a"
                  />
                  <Bar
                    dataKey="cashFixed"
                    name="Fixed-amount offers"
                    stackId="a"
                    fill="#0d9488"
                  />
                  {t.cashOther > 0 && (
                    <Bar
                      dataKey="cashOther"
                      name="Cash (not split)"
                      stackId="a"
                      fill="#9CA3AF"
                    />
                  )}
                  <Bar
                    dataKey="productValue"
                    name="Free products"
                    stackId="a"
                    fill="#f59e0b"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <Table
              title="By promo"
              head={[
                'Promo',
                'Used',
                'Cash (% / fixed)',
                'Products',
                ...(then ? [`Given vs ${compareName}`] : []),
              ]}
              // the server groups by promo AND reward type, so a promo with both a cash and a
              // product reward comes back as two rows: key and label them by type
              rows={promoList.map((r) => {
                const before = thenPromo.get(promoKey(r));
                return {
                  key: promoKey(r),
                  cells: [
                    <span key="name">
                      {r.name}
                      {r.type && (
                        <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-gray-100 text-text-gray">
                          {r.type === 'product' ? 'free product' : r.type}
                        </span>
                      )}
                    </span>,
                    r.count,
                    <span key="cash">
                      {money(r.cash)}
                      {r.cash > 0 && (
                        <span className="block text-xs text-text-gray">
                          {money(r.cashPercent)} / {money(r.cashFixed)}
                        </span>
                      )}
                    </span>,
                    money(r.productValue),
                    ...(then
                      ? [
                          <Change
                            key="chg"
                            value={pctChange(
                              r.cash + r.productValue,
                              (before?.cash || 0) + (before?.productValue || 0)
                            )}
                          />,
                        ]
                      : []),
                  ],
                };
              })}
            />
            <Table
              title="Free products handed over"
              head={['Product', 'Qty', 'Value']}
              rows={data.byProduct.map((r) => ({
                key: r.productId,
                cells: [r.name, r.quantity, money(r.value)],
              }))}
            />
            {data.byBranch.length > 1 && (
              <Table
                title="By branch"
                head={['Branch', 'Used', 'Cash', 'Products']}
                rows={data.byBranch.map((r) => ({
                  key: r.branchId,
                  cells: [
                    r.name,
                    r.count,
                    money(r.cash),
                    money(r.productValue),
                  ],
                }))}
              />
            )}
          </div>
          <p className="text-xs text-text-gray">
            Whether customers who use rewards spend more is in Reports, Sales
            Performance, Customer Sales.
          </p>
        </div>
      )}

      {exporting && exportData && (
        <div className="inset-0 fixed bg-black bg-opacity-60 z-[80] flex justify-center items-center">
          <ExportContent
            title="Export Rewards given out"
            fileName={`rewards-given_${filters.from}_${filters.to}`}
            metadata={exportData.metadata}
            data={exportData.data}
            totals={exportData.totals}
            sections={exportData.sections}
            onClose={() => setExporting(false)}
          />
        </div>
      )}
    </div>
  );
};

export default RewardsGivenReport;
