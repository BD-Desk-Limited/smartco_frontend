import React from 'react';
import { FaMedal } from 'react-icons/fa';
import { hourName, ordinal, shareOf } from './hourFormat';

/*
  The peak hours of one period as a row of cards: rank (a medal on the first), the hour, its share of
  the period's figure and the figure itself. Scrolls sideways on small screens.
  peaks: from peakHours(). total: the period's figure for the metric.
*/
const PeakHours = ({ title, peaks, total, metric, format, accent }) => (
  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
    {title && (
      <p
        className="sm:w-32 shrink-0 text-sm font-semibold"
        style={accent ? { color: accent } : undefined}
      >
        {title}
      </p>
    )}
    {peaks.length ? (
      <div className="flex gap-3 overflow-x-auto pb-2 snap-x flex-1">
        {peaks.map((p) => (
          <div
            key={p.hour}
            className="snap-start shrink-0 w-[140px] rounded-xl border border-gray-border bg-white p-3 flex flex-col items-center text-center gap-0.5 shadow-sm"
          >
            {p.rank === 1 ? (
              <FaMedal
                className="text-lg"
                style={{ color: '#E5A800' }}
                title="Peak hour"
              />
            ) : (
              <span className="text-xs font-semibold text-text-gray">
                {ordinal(p.rank)}
              </span>
            )}
            <p className="font-semibold text-sm">{hourName(p.hour)}</p>
            <p className="text-[11px] leading-4 text-text-gray">
              % of {metric.label.toLowerCase()}
            </p>
            <p className="text-sm font-semibold">
              {shareOf(p[metric.key], total) ?? 0}%
            </p>
            <p className="text-[11px] leading-4 text-text-gray">
              {metric.label}
            </p>
            <p className="text-sm font-semibold">{format(p[metric.key])}</p>
          </div>
        ))}
      </div>
    ) : (
      <p className="text-sm text-text-gray py-4">No sales in this period.</p>
    )}
  </div>
);

export default PeakHours;
