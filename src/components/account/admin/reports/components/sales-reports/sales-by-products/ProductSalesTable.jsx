import React from 'react';
import { FaArrowDown, FaArrowRight, FaArrowUp } from 'react-icons/fa';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { formatChange } from '../../../reportFormat';
import { RankBadge } from './ProductRanking';

const pctChange = (a, b) =>
  b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : null;

const Change = ({ a, b }) => {
  if (!b && !a) return <span className="text-text-gray">-</span>;
  if (!b)
    return (
      <span className="text-xs rounded-full bg-green-100 text-green-800 px-2 py-0.5">
        new
      </span>
    );
  if (!a)
    return (
      <span className="text-xs rounded-full bg-gray-shadow10 text-text-gray px-2 py-0.5">
        not sold
      </span>
    );
  const v = pctChange(a, b);
  const Icon = v > 0 ? FaArrowUp : v < 0 ? FaArrowDown : FaArrowRight;
  const color =
    v > 0 ? 'text-green-700' : v < 0 ? 'text-error' : 'text-text-gray';
  return (
    <span className={`inline-flex items-center gap-1 ${color}`}>
      {formatChange(v)} <Icon className="text-[10px]" />
    </span>
  );
};

const ProductCell = ({ p }) => (
  <span className="flex flex-col">
    <span className="font-medium text-text-black">{p.name}</span>
    {p.category?.name && (
      <span className="text-xs text-text-gray">{p.category.name}</span>
    )}
  </span>
);

/*
  Without compare: rank, product, revenue, units, sales it was in, share of revenue.
  Comparing: for the chosen metric, each period, the difference and the change (new / not sold
  for a product sold in only one of them). rows are ranked by the chosen metric.
*/
const ProductSalesTable = ({
  rows,
  metric,
  money,
  comparing,
  periodName,
  compareName,
}) => {
  const fmt = (v) =>
    metric.key === 'quantity' ? Number(v || 0).toLocaleString('en') : money(v);

  const columns = comparing
    ? [
        {
          key: 'rank',
          header: '#',
          mobile: 'badge',
          cell: (p) => <RankBadge rank={p.rank} />,
        },
        {
          key: 'name',
          header: 'Product',
          mobile: 'title',
          cell: (p) => <ProductCell p={p} />,
        },
        {
          key: 'a',
          header: periodName,
          align: 'right',
          cell: (p) => fmt(p[metric.key]),
        },
        {
          key: 'b',
          header: compareName,
          align: 'right',
          cell: (p) => fmt(p.compare?.[metric.key]),
        },
        {
          key: 'diff',
          header: 'Difference',
          align: 'right',
          cell: (p) => {
            const d = (p[metric.key] || 0) - (p.compare?.[metric.key] || 0);
            return `${d >= 0 ? '+' : '-'}${fmt(Math.abs(d))}`;
          },
        },
        {
          key: 'change',
          header: 'Change',
          align: 'right',
          cell: (p) => <Change a={p[metric.key]} b={p.compare?.[metric.key]} />,
        },
      ]
    : [
        {
          key: 'rank',
          header: '#',
          mobile: 'badge',
          cell: (p) => <RankBadge rank={p.rank} />,
        },
        {
          key: 'name',
          header: 'Product',
          mobile: 'title',
          cell: (p) => <ProductCell p={p} />,
        },
        {
          key: 'revenue',
          header: 'Revenue',
          align: 'right',
          cell: (p) => money(p.revenue),
        },
        {
          key: 'quantity',
          header: 'Units sold',
          align: 'right',
          cell: (p) => Number(p.quantity).toLocaleString('en'),
        },
        {
          key: 'orders',
          header: 'In sales',
          align: 'right',
          cell: (p) => Number(p.orders).toLocaleString('en'),
        },
        {
          key: 'share',
          header: 'Share of revenue',
          align: 'right',
          cell: (p) => `${p.share}%`,
        },
      ];

  return (
    <ResponsiveTable
      align="left"
      dense
      maxHeightClass="md:max-h-[60vh]"
      rows={rows}
      getRowKey={(p) => p._id}
      emptyMessage="No products match."
      columns={columns}
    />
  );
};

export default ProductSalesTable;
