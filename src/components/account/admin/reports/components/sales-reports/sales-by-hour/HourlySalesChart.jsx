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
import { formatChange } from '../../../reportFormat';
import { COMPARE_COLOR, PERIOD_COLOR } from '../daily-sales/DailySalesChart';
import { hourName, hourTick } from './hourFormat';

/*
  A point per hour of the day for the period and, comparing, a dashed line for the comparison period
  (the same hour in both). rows: [{ hour, value, compareValue }]. format(value, { compact }) -> text.
*/
const HourlySalesChart = ({
  rows,
  format,
  metricLabel,
  periodName,
  compareName,
}) => {
  const comparing = Boolean(compareName);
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
            dataKey="hour"
            tickFormatter={hourTick}
            tick={{ fontSize: 11, fill: '#555' }}
            tickLine={false}
            axisLine={{ stroke: '#D9D9D9' }}
            minTickGap={8}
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
              <HourTooltip
                format={format}
                metricLabel={metricLabel}
                periodName={periodName}
                compareName={compareName}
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
            dot={{ r: 3, fill: PERIOD_COLOR }}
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
              dot={{ r: 2.5, fill: COMPARE_COLOR }}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

// "12pm - 1pm · Revenue", then each period's figure and the change
const HourTooltip = ({
  active,
  payload,
  format,
  metricLabel,
  periodName,
  compareName,
}) => {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const change =
    compareName && row.compareValue
      ? ((row.value - row.compareValue) / Math.abs(row.compareValue)) * 100
      : null;
  return (
    <div className="rounded-lg border border-gray-border bg-white px-3 py-2 shadow-md text-xs">
      <p className="text-text-gray mb-1">
        {hourName(row.hour)} · {metricLabel}
      </p>
      <p className="flex items-center gap-2">
        <span
          className="h-2 w-2 rounded-full"
          style={{ background: PERIOD_COLOR }}
        />
        {compareName ? `${periodName}: ` : ''}
        <span className="font-semibold">{format(row.value)}</span>
      </p>
      {compareName && (
        <p className="flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: COMPARE_COLOR }}
          />
          {compareName}:{' '}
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

export default HourlySalesChart;
