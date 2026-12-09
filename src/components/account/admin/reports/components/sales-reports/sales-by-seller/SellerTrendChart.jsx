import React from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { bucketLabel, formatChange } from '../../../reportFormat';
import { COMPARE_COLOR, PERIOD_COLOR } from '../daily-sales/DailySalesChart';

/*
  A seller's sales over the period, a point per month or day; comparing, a dashed line for the
  comparison period matched by position (month 1 with month 1). rows: [{ date, value, compareDate,
  compareValue }]. format(value, { compact }) -> text.
*/
const SellerTrendChart = ({
  rows,
  format,
  metricLabel,
  periodName,
  compareName,
}) => {
  const comparing = Boolean(compareName);
  const many = rows.length > 45;
  return (
    <div className="h-72 sm:h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={rows}
          margin={{ top: 12, right: 12, bottom: 4, left: 4 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#EAEFF7"
          />
          <XAxis
            dataKey="date"
            tickFormatter={bucketLabel}
            tick={{ fontSize: 11, fill: '#555' }}
            tickLine={false}
            axisLine={{ stroke: '#D9D9D9' }}
            minTickGap={16}
          />
          <YAxis
            tickFormatter={(v) => format(v, { compact: true })}
            tick={{ fontSize: 10, fill: '#757575' }}
            tickLine={false}
            axisLine={false}
            width={56}
          />
          <Tooltip
            content={
              <TrendTooltip
                format={format}
                metricLabel={metricLabel}
                comparing={comparing}
              />
            }
          />
          {comparing && (
            <Legend
              verticalAlign="bottom"
              height={28}
              iconType="plainline"
              formatter={(value) => (
                <span className="text-xs text-text-black">{value}</span>
              )}
            />
          )}
          <Line
            type="monotone"
            dataKey="value"
            name={periodName}
            stroke={PERIOD_COLOR}
            strokeWidth={2.5}
            dot={many ? false : { r: 3, fill: PERIOD_COLOR }}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
          {comparing && (
            <Line
              type="monotone"
              dataKey="compareValue"
              name={compareName}
              stroke={COMPARE_COLOR}
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={many ? false : { r: 2.5, fill: COMPARE_COLOR }}
              activeDot={{ r: 4 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

const TrendTooltip = ({ active, payload, format, metricLabel, comparing }) => {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const change =
    comparing && row.compareValue
      ? ((row.value - row.compareValue) / Math.abs(row.compareValue)) * 100
      : null;
  return (
    <div className="rounded-lg border border-gray-border bg-white px-3 py-2 shadow-md text-xs">
      <p className="text-text-gray mb-1">{metricLabel}</p>
      <p className="flex items-center gap-2">
        <span
          className="h-2 w-2 rounded-full"
          style={{ background: PERIOD_COLOR }}
        />
        {bucketLabel(row.date)}:{' '}
        <span className="font-semibold">{format(row.value)}</span>
      </p>
      {comparing && row.compareDate && (
        <p className="flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: COMPARE_COLOR }}
          />
          {bucketLabel(row.compareDate)}:{' '}
          <span className="font-semibold">{format(row.compareValue)}</span>
          {change !== null && (
            <span className={change >= 0 ? 'text-green-700' : 'text-error'}>
              ({formatChange(Math.round(change * 10) / 10)})
            </span>
          )}
        </p>
      )}
    </div>
  );
};

export default SellerTrendChart;
