import React from 'react';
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

export const PERIOD_COLOR = '#739400';
export const COMPARE_COLOR = '#B5D334';

const shortName = (name, max = 18) =>
  name.length > max ? `${name.slice(0, max - 1)}…` : name;

/*
  The top products as sideways bars (names on the left stay readable however many there are),
  for revenue or quantity; comparing, a second paler bar per product for the other period.
  rows: [{ name, value, compareValue }]. format(value, { compact }) -> text.
*/
const ProductSalesChart = ({
  rows,
  format,
  metricLabel,
  periodName,
  compareName,
}) => {
  const comparing = Boolean(compareName);
  const height = Math.max(160, rows.length * (comparing ? 46 : 34) + 40);

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 4, right: 16, bottom: 4, left: 4 }}
          barCategoryGap={comparing ? '18%' : '24%'}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
            stroke="#EAEFF7"
          />
          <XAxis
            type="number"
            tickFormatter={(v) => format(v, { compact: true })}
            tick={{ fontSize: 10, fill: '#757575' }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={128}
            tickFormatter={(n) => shortName(n)}
            tick={{ fontSize: 11, fill: '#0E1013' }}
            tickLine={false}
            axisLine={{ stroke: '#D9D9D9' }}
            interval={0}
          />
          <Tooltip
            cursor={{ fill: '#F8F9FA' }}
            formatter={(value, name) => [format(value), name]}
            labelFormatter={(name) => `${name} · ${metricLabel}`}
          />
          {comparing && (
            <Legend
              verticalAlign="top"
              height={24}
              formatter={(value) => (
                <span className="text-xs text-text-black">{value}</span>
              )}
            />
          )}
          <Bar
            dataKey="value"
            name={periodName}
            fill={PERIOD_COLOR}
            radius={[0, 999, 999, 0]}
            maxBarSize={22}
            isAnimationActive={false}
          />
          {comparing && (
            <Bar
              dataKey="compareValue"
              name={compareName}
              fill={COMPARE_COLOR}
              radius={[0, 999, 999, 0]}
              maxBarSize={22}
              isAnimationActive={false}
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default ProductSalesChart;
