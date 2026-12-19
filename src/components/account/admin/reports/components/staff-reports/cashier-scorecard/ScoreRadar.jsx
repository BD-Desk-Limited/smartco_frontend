'use client';
import React from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

/*
  A cashier's star chart: each figure's score (0-100) on its own spoke, against the median ring at
  50. A round shape is a balanced cashier, a spiky one is strong in some figures and weak in
  others. Figures with no score (e.g. no cash-ups) sit at the centre and say so in the tooltip.
*/
const SERIES = '#739400'; // the brand green: the one series
const MEDIAN = '#8A94A6'; // neutral grey: the reference ring
const TEXT = '#4B5563';

export const SHORT_LABELS = {
  salesPerHour: 'Sales/hr',
  averageBasket: 'Basket',
  addOnRate: 'Add-ons',
  margin: 'Margin',
  withinTarget: 'Service',
  voidsPer100: 'Voids',
  lostParksPer100: 'Lost parks',
  discountShare: 'Discounts',
  registeredPer100: 'Customers',
  cash: 'Cash',
  // production scorecard
  outputPerHour: 'Output/hr',
  offRecipe: 'Recipe',
  wasteShare: 'Waste',
  onTime: 'On time',
  rejectedShare: 'Rejected',
  expiredShare: 'Expired',
  countsCorrected: 'Counts',
};

export const BALANCE_TEXT = {
  balanced: 'Balanced',
  mixed: 'Mixed',
  skewed: 'Skewed',
};

const Tip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-gray-border bg-white px-3 py-2 text-xs shadow-md text-text-black">
      <p className="font-semibold">{p.label}</p>
      <p>
        Score: <strong>{p.has ? p.score : 'none'}</strong>
        {p.has ? ' (50 = what they are compared with)' : ''}
      </p>
      {p.value && <p className="text-text-gray">{p.value}</p>}
    </div>
  );
};

// metrics: [{ key, label }]; scores: { key: 0-100 | null }; valueOf(key): the figure as text
const ScoreRadar = ({
  metrics,
  scores,
  valueOf,
  size = 260,
  compact = false,
}) => {
  const data = metrics.map((m) => ({
    key: m.key,
    label: m.label,
    short: SHORT_LABELS[m.key] || m.label,
    score: scores[m.key] ?? 0,
    has: scores[m.key] !== null && scores[m.key] !== undefined,
    median: 50,
    value: valueOf ? valueOf(m.key) : null,
  }));
  return (
    <div style={{ width: '100%', height: size }}>
      <ResponsiveContainer>
        <RadarChart
          data={data}
          outerRadius={compact ? '62%' : '70%'}
          margin={{ top: 8, right: 24, bottom: 8, left: 24 }}
        >
          <PolarGrid stroke="#E5E7EB" />
          <PolarAngleAxis
            dataKey="short"
            tick={{ fill: TEXT, fontSize: compact ? 9 : 11 }}
          />
          <PolarRadiusAxis
            domain={[0, 100]}
            tickCount={5}
            tick={false}
            axisLine={false}
          />
          <Radar
            name="Median"
            dataKey="median"
            stroke={MEDIAN}
            strokeDasharray="4 3"
            strokeWidth={1.5}
            fill="none"
            isAnimationActive={false}
          />
          <Radar
            name="Score"
            dataKey="score"
            stroke={SERIES}
            strokeWidth={2}
            fill={SERIES}
            fillOpacity={0.18}
            dot={{
              r: compact ? 2 : 3,
              fill: SERIES,
              stroke: '#fff',
              strokeWidth: 1,
            }}
            isAnimationActive={false}
          />
          <Tooltip content={<Tip />} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};

// the key under the charts: the person's shape and the ring they are compared with
export const RadarKey = ({ who = 'Cashier', ring = 'Median (50)' }) => (
  <div className="flex flex-wrap items-center gap-4 text-xs text-text-gray">
    <span className="inline-flex items-center gap-1.5">
      <span
        className="inline-block w-4 h-0.5"
        style={{ background: SERIES }}
        aria-hidden
      />
      {who}&apos;s scores
    </span>
    <span className="inline-flex items-center gap-1.5">
      <span
        className="inline-block w-4 border-t-2 border-dashed"
        style={{ borderColor: MEDIAN }}
        aria-hidden
      />
      {ring}
    </span>
    <span>Further out is better on every spoke.</span>
  </div>
);

export default ScoreRadar;
