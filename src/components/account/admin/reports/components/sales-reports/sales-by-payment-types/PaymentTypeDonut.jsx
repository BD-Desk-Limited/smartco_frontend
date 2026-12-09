import React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { amountOf, formatShare, shareOf } from './paymentTypeFormat';

const RADIAN = Math.PI / 180;

// the % on each slice big enough to hold it, in the slice's text colour (dark on yellow)
const sliceLabel = ({
  cx,
  cy,
  midAngle,
  innerRadius,
  outerRadius,
  percent,
  payload,
}) => {
  if (percent < 0.04) return null;
  const r = innerRadius + (outerRadius - innerRadius) / 2;
  return (
    <text
      x={cx + r * Math.cos(-midAngle * RADIAN)}
      y={cy + r * Math.sin(-midAngle * RADIAN)}
      fill={payload?.text || '#FFFFFF'}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={11}
      fontWeight={600}
    >
      {`${Math.round(percent * 100)}%`}
    </text>
  );
};

// One period's sales as a doughnut of its payment methods, the number of methods used in the middle.
const Donut = ({ title, totals, methods, money }) => {
  const slices = methods
    .map((m) => ({ ...m, value: amountOf(totals, m.key) }))
    .filter((s) => s.value > 0);
  const paidBy = slices.filter((s) => s.key !== 'unpaid').length;

  return (
    <div className="flex flex-col items-center w-full max-w-[320px]">
      {title && <h4 className="font-semibold text-center">{title}</h4>}
      {slices.length ? (
        <div className="relative w-full h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="label"
                innerRadius="58%"
                outerRadius="92%"
                paddingAngle={1}
                labelLine={false}
                label={sliceLabel}
                isAnimationActive={false}
              >
                {slices.map((s) => (
                  <Cell key={s.key} fill={s.color} stroke="#FFFFFF" />
                ))}
              </Pie>
              <Tooltip
                formatter={(value, name) => [
                  `${money(value)} (${formatShare(shareOf(value, totals.sales))})`,
                  name,
                ]}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-bold leading-none">{paidBy}</span>
            <span className="text-xs text-text-gray">
              payment type{paidBy === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      ) : (
        <p className="text-sm text-text-gray py-16">No sales in this period.</p>
      )}
    </div>
  );
};

/*
  The doughnut of the period; comparing, one for each period side by side. One legend for both.
*/
const PaymentTypeDonut = ({
  data,
  methods,
  money,
  periodName,
  compareName,
}) => {
  const ct = compareName ? data.compareTotals : null;
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-6">
        <Donut
          title={ct ? periodName : null}
          totals={data.totals}
          methods={methods}
          money={money}
        />
        {ct && (
          <Donut
            title={compareName}
            totals={ct}
            methods={methods}
            money={money}
          />
        )}
      </div>
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
        {methods.map((m) => (
          <li key={m.key} className="flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-sm"
              style={{ backgroundColor: m.color }}
            />
            {m.label}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default PaymentTypeDonut;
