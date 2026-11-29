import React from 'react';
import { FaArrowDown, FaArrowUp, FaMedal } from 'react-icons/fa';
import { formatChange, formatCount } from '../../../reportFormat';
import { UNPAID, amountOf, formatShare, shareOf } from './paymentTypeFormat';

const MEDAL = '#E5A800';
const row = 'flex gap-3 overflow-x-auto pb-2 snap-x';
const card =
  'snap-start shrink-0 w-[150px] sm:w-[170px] min-h-[120px] rounded-xl p-3 flex flex-col items-center justify-between text-center shadow-md';

// the method that took the most in these totals (none when nothing was paid)
const topMethod = (totals, methods) => {
  const paid = methods.filter((m) => m.key !== UNPAID);
  const best = paid.reduce(
    (b, m) => (amountOf(totals, m.key) > amountOf(totals, b?.key) ? m : b),
    null
  );
  return best && amountOf(totals, best.key) > 0 ? best.key : null;
};

const Change = ({ value }) => {
  const text = formatChange(value);
  if (!text) return null;
  const Icon = value >= 0 ? FaArrowUp : FaArrowDown;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold ${value >= 0 ? 'text-green-700' : 'text-error'}`}
      title="Change from the compared period"
    >
      {text} <Icon className="text-[10px]" />
    </span>
  );
};

/*
  Without compare: a dark "Total sales" card, then one card in each method's colour (amount, share of
  sales, number of sales it paid towards). Scrolls sideways when there are more than fit.
  Comparing: one row per period of white cards, the medal on each period's top method, and the
  change on the first period's cards.
*/
const PaymentTypeCards = ({
  data,
  methods,
  money,
  periodName,
  compareName,
}) => {
  const t = data.totals;
  const ct = compareName ? data.compareTotals : null;

  if (!ct) {
    const top = topMethod(t, methods);
    return (
      <div className={row}>
        <div className={`${card} bg-[#0E1013] text-white`}>
          <p className="text-sm leading-tight">Total sales</p>
          <p className="text-xl font-bold break-all">{money(t.sales)}</p>
          <p className="text-xs opacity-80">
            {formatCount(t.transactions)} sale{t.transactions === 1 ? '' : 's'}
          </p>
        </div>
        {methods.map((m) => (
          <div
            key={m.key}
            className={`${card} relative`}
            style={{ backgroundColor: m.color, color: m.text }}
          >
            {top === m.key && (
              <FaMedal
                className="absolute top-2 right-2 text-lg"
                style={{ color: m.key === 'bank_transfer' ? '#0E1013' : MEDAL }}
                title="Most paid by"
              />
            )}
            <p className="text-sm leading-tight">{m.label}</p>
            <p className="text-xl font-bold break-all">
              {money(amountOf(t, m.key))}
            </p>
            <p className="text-xs opacity-90">
              {formatShare(shareOf(amountOf(t, m.key), t.sales))} of sales
              {m.key !== UNPAID &&
                ` · ${formatCount(t.methods[m.key]?.sales || 0)} sale${t.methods[m.key]?.sales === 1 ? '' : 's'}`}
            </p>
          </div>
        ))}
      </div>
    );
  }

  const periods = [
    { key: 'period', name: periodName, totals: t, change: data.change },
    { key: 'compare', name: compareName, totals: ct, change: null },
  ];
  return (
    <div className="flex flex-col gap-3">
      {periods.map((p) => {
        const top = topMethod(p.totals, methods);
        return (
          <div
            key={p.key}
            className="flex flex-col sm:flex-row sm:items-center gap-2"
          >
            <div className="sm:w-36 shrink-0">
              <p className="text-sm font-semibold leading-tight">{p.name}</p>
              <p className="text-xs text-text-gray">
                {money(p.totals.sales)} · {formatCount(p.totals.transactions)}{' '}
                sales
              </p>
              {p.change && <Change value={p.change.sales} />}
            </div>
            <div className={`${row} flex-1`}>
              {methods.map((m) => (
                <div
                  key={m.key}
                  className={`${card} relative bg-white border border-gray-border`}
                  style={{ borderTop: `4px solid ${m.color}` }}
                >
                  {top === m.key && (
                    <FaMedal
                      className="absolute top-2 right-2 text-lg"
                      style={{ color: MEDAL }}
                      title={`Most paid by in ${p.name}`}
                    />
                  )}
                  <p className="text-sm leading-tight">{m.label}</p>
                  <p className="text-lg font-bold break-all">
                    {money(amountOf(p.totals, m.key))}
                  </p>
                  <p className="text-xs text-text-gray">
                    {formatShare(
                      shareOf(amountOf(p.totals, m.key), p.totals.sales)
                    )}{' '}
                    of sales
                  </p>
                  {p.change && <Change value={p.change[m.key]} />}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default PaymentTypeCards;
