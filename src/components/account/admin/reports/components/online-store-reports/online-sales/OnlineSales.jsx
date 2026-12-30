'use client';
import React, { useEffect, useState } from 'react';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchOnlineSalesService } from '@/services/reportServices';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';
import { Kpi } from '../../staff-reports/cashier-scorecard/CashierScorecard';

/*
  Online Store Reports > "Online sales" (Pro: 'online_store'): orders customers paid for in the
  SmartCo customer app, counted by the day they paid. Money as it was settled (what customers
  paid, the service fee they paid, the service charge the store bears, what reaches the bank), what
  happened to them since (waiting to be collected, collected, refunded and why), by branch, day,
  product and pick-up hour, and how many problems customers reported (the list is on the Customer
  problems tab).
  (controllers/onlineStoreReportController.js)
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap text-right';
const STATUS = {
  paid: 'Waiting to be collected',
  ready: 'Ready to collect',
  collected: 'Collected',
  cancelled: 'Cancelled by the customer',
  refunded: 'Refunded',
  no_show: 'Not collected (no-show)',
};
const REFUND = {
  store_closed: 'store stopped taking orders',
  time_full: 'pick-up time filled up',
  time_passed: 'pick-up time passed',
  amount: 'amount did not match',
  other: 'could not be booked',
};
const when = (d) =>
  d
    ? new Date(d).toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '-';

const Section = ({ title, note, children }) => (
  <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
    <div className="px-3 sm:px-4 pt-3">
      <h3 className="font-semibold">{title}</h3>
      {note && <p className="text-xs text-text-gray">{note}</p>}
    </div>
    {children}
  </section>
);

// a single-series bar inside a table row (one colour; the number beside it says the value)
const Bar = ({ value, max, label }) => (
  <div className="flex items-center gap-2 min-w-[160px]" title={label}>
    <div className="h-2.5 flex-1 rounded-full bg-gray-shadow10 overflow-hidden">
      <div
        className="h-full rounded-full bg-brand-green"
        style={{ width: `${max > 0 ? Math.max(2, (value / max) * 100) : 0}%` }}
      />
    </div>
  </div>
);

const HowItWorks = () => (
  <details className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 text-sm">
    <summary className="cursor-pointer font-semibold">
      How the figures work
    </summary>
    <div className="mt-2 flex flex-col gap-2 text-text-gray">
      <p>
        An order counts on the day the customer paid for it in the SmartCo app.{' '}
        <strong>Paid</strong> is what customers paid: the items at your shelf
        prices, plus the <strong>service fee</strong> when the branch passes the
        service charge on to customers. The <strong>service charge</strong>{' '}
        (Paystack&apos;s) comes out of your share, and so does{' '}
        <strong>SmartCo&apos;s fee</strong> when SmartCo charges one (it is
        shown only then, and given back on anything refunded: SmartCo earns only
        on orders that go through). <strong>To your bank</strong> is what is
        sent to the branch&apos;s (or the business&apos;s) bank account.
      </p>
      <p>
        Refunded orders were paid but could not be booked (for example the
        pick-up time filled up while the customer was paying). They are refunded
        in full and left out of the money above.{' '}
        <strong>Checkouts not paid</strong>: orders started but never paid for.
      </p>
      <p>
        <strong>Not collected</strong> (no-shows): paid orders nobody collected
        within the branch&apos;s grace time after pick-up, or marked by a
        manager at the till. The customer is refunded less the service charge,
        which they bear, so your business neither gains nor loses; they are left
        out of the money above. The till&apos;s Online tab lists them under
        No-shows. <strong>Cancelled after paying</strong>: the customer
        cancelled before preparation would start and was refunded the same way
        (less the service charge); also left out of the money.
      </p>
      <p>
        <strong>Taken back for refunds</strong>: Paystack takes every refund on
        an online order from SmartCo&apos;s account, not yours, so SmartCo takes
        it back out of your next online payments. It is shown under To your
        bank, which is already less it. Paystack keeps its charge on a refunded
        payment; who pays it depends on why the order was refunded (see the
        terms). The Online store page (Payouts tab) lists what was refunded and
        taken back.
      </p>
      <p>
        An order becomes a sale (payment type &quot;Online&quot;) when it is
        collected and tilled at the branch with the customer&apos;s collection
        code, so collected orders also show in the sales reports. Online money
        is never in the cash drawer or the bank declarations.
      </p>
      <p>
        <strong>Rewards used online</strong>: a customer can use one of their
        rewards on an online order (when the reward is set up for online use).
        Money off comes off the items before the service fee, so{' '}
        <strong>paid</strong> is already less the discount. Free items are
        handed over with the order and valued at your menu price. A reward is
        used when the order is collected; until then it is held for the order,
        and it is free again if the order isn&apos;t collected.
      </p>
    </div>
  </details>
);

const OnlineSales = ({ filters, onLoaded }) => {
  const { from, to, branchIds } = filters;
  const requestKey = JSON.stringify({ from, to, branchIds });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchOnlineSalesService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      setData(response.data || null);
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const periodName = rangeLabel(from, to);

  useEffect(() => {
    if (!data) return;
    const s = data.summary;
    const c = data.currency;
    const fees =
      s.platformFee > 0
        ? "the service charge and SmartCo's fee"
        : 'the service charge';
    let insight = s.orders
      ? `${periodName}: ${formatCount(s.orders)} online orders paid, ${formatMoney(s.paid, c)} in all (${formatMoney(s.storeGets - (s.recovery?.taken || 0), c)} to your bank after ${fees}${s.recovery?.taken ? ' and refunds taken back' : ''}).`
      : `${periodName}: no online orders paid.`;
    if (s.waiting) insight += ` ${s.waiting} still to be collected.`;
    if (s.refunded)
      insight += ` ${s.refunded} refunded because they could not be booked.`;
    if (s.noShows)
      insight += ` ${s.noShows} not collected (refunded less the service charge).`;
    if (data.rewards?.orders)
      insight += ` ${data.rewards.orders} used a reward.`;
    if (s.recovery?.taken)
      insight += ` ${formatMoney(s.recovery.taken, c)} was taken back for refunds SmartCo paid for you.`;
    if (s.recovery?.due > 0)
      insight += ` ${formatMoney(s.recovery.due, c)} is still to be taken back.`;
    if (s.disputesOpen)
      insight += ` ${s.disputesOpen} problem(s) reported by customers are with SmartCo care.`;
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Online sales',
        fileName: `online-sales_${from}_${to}`,
        metadata: {
          Report: 'Online sales (orders paid in the SmartCo app)',
          Period: periodName,
          Generated: new Date().toLocaleString(),
        },
        data: data.orders.map((o) => ({
          Order: o.orderNumber,
          Branch: o.branchName,
          Customer: o.customer,
          Paid: new Date(o.paidAt).toLocaleString(),
          'Pick-up': o.pickupAt ? new Date(o.pickupAt).toLocaleString() : '',
          Status: STATUS[o.status] || o.status,
          'Refund reason': o.refundReason ? REFUND[o.refundReason] : '',
          Items: o.items,
          Reward: o.reward || '',
          Amount: o.paid,
          Refunded: o.refundAmount ?? '',
          ...(s.platformFee > 0 ? { 'SmartCo fee': o.platformFee || 0 } : {}),
          'Taken back for refunds': o.recovery || 0,
          'To your bank': ['refunded', 'no_show'].includes(o.status)
            ? 0
            : Math.max(0, o.storeGets - (o.recovery || 0)),
        })),
      },
    });
  }, [data, periodName, from, to, onLoaded]);

  if (error && !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 bg-white">
        <ErrorInterface error={error} />
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="text-brand-blue text-sm hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <Spinner />;

  const s = data.summary;
  const c = data.currency;
  const money = (v) => formatMoney(v, c);
  const maxDay = Math.max(0, ...data.byDay.map((d) => d.paid));
  const maxHour = Math.max(0, ...data.pickupHours.map((h) => h.orders));
  const maxProduct = Math.max(0, ...data.products.map((p) => p.value));
  const refundWhy = Object.entries(s.refundReasons || {})
    .map(([k, n]) => `${n} ${REFUND[k] || k}`)
    .join(', ');

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      <p className="px-3 sm:px-5 text-xs text-text-gray max-w-xl">
        Orders customers paid for in the SmartCo app, by the day they paid.
      </p>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
        <Kpi
          label="Online orders"
          value={formatCount(s.orders)}
          note={
            s.average === null ? 'none paid' : `average ${money(s.average)}`
          }
        />
        <Kpi
          label="Paid"
          value={money(s.paid)}
          note={[
            s.serviceFee
              ? `incl. ${money(s.serviceFee)} service fees`
              : 'items at your prices',
            s.discount ? `after ${money(s.discount)} reward discounts` : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        />
        <Kpi
          label="To your bank"
          value={money(s.storeGets - (s.recovery?.taken || 0))}
          note={[
            `after ${money(s.paystackFee)} service charges`,
            s.platformFee > 0 ? `${money(s.platformFee)} SmartCo fee` : '',
            s.recovery?.taken
              ? `${money(s.recovery.taken)} taken back for refunds`
              : '',
            s.recovery?.due > 0 ? `${money(s.recovery.due)} still due` : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        />
        <Kpi
          label="Collected"
          value={formatCount(s.collected)}
          note={`${formatCount(s.waiting)} still to collect`}
        />
        <Kpi
          label="Refunded"
          value={formatCount(s.refunded)}
          note={
            s.refunded ? `${money(s.refundedValue)} · ${refundWhy}` : 'none'
          }
        />
        <Kpi
          label="Not collected"
          value={formatCount(s.noShows || 0)}
          note={
            s.noShows
              ? `${money(s.noShowRefunded)} refunded · ${money(s.noShowFees)} service charges borne by customers`
              : 'no no-shows'
          }
        />
        <Kpi
          label="Cancelled after paying"
          value={formatCount(s.cancelledAfterPaying)}
          note={
            s.cancelledAfterPaying
              ? `by customers · ${money(s.cancelledRefunded)} refunded, ${money(s.cancelledFees)} service charges borne by them`
              : 'by customers'
          }
        />
        <Kpi
          label="Checkouts not paid"
          value={formatCount(s.notPaid)}
          note="started, never paid"
        />
        <Kpi
          label="Problems reported"
          value={formatCount(s.disputes)}
          note={
            s.disputesOpen
              ? `${s.disputesOpen} with SmartCo care · see Customer Problems`
              : 'none open'
          }
        />
      </section>

      <HowItWorks />

      {data.byBranch.length > 1 && (
        <Section title="By branch">
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Branch</th>
                <th className={`${th} text-right`}>Orders</th>
                <th className={`${th} text-right`}>Paid</th>
                <th className={`${th} text-right`}>Average</th>
                <th className={`${th} text-right`}>Service charge</th>
                {s.platformFee > 0 && (
                  <th className={`${th} text-right`}>SmartCo fee</th>
                )}
                <th className={`${th} text-right`}>To your bank</th>
                <th className={`${th} text-right`}>Collected</th>
                <th className={`${th} text-right`}>To collect</th>
              </tr>
            </thead>
            <tbody>
              {data.byBranch.map((b) => (
                <tr key={b.branch} className="border-t border-gray-border">
                  <td className="px-3 py-2 font-medium">{b.branchName}</td>
                  <td className={td}>{formatCount(b.orders)}</td>
                  <td className={td}>{money(b.paid)}</td>
                  <td className={td}>
                    {b.average === null ? '-' : money(b.average)}
                  </td>
                  <td className={td}>{money(b.paystackFee)}</td>
                  {s.platformFee > 0 && (
                    <td className={td}>{money(b.platformFee)}</td>
                  )}
                  <td className={td}>
                    {money(b.storeGets - (b.recovery || 0))}
                  </td>
                  <td className={td}>{formatCount(b.collected)}</td>
                  <td className={td}>{formatCount(b.waiting)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <Section title="By day paid">
          {data.byDay.length ? (
            <table className="w-full text-sm mt-2">
              <thead className="bg-gray-shadow10">
                <tr>
                  <th className={`${th} text-left`}>Day</th>
                  <th className={`${th} text-left`}>Paid</th>
                  <th className={`${th} text-right`}>Orders</th>
                  <th className={`${th} text-right`}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.byDay.map((d) => (
                  <tr key={d.date} className="border-t border-gray-border">
                    <td className="px-3 py-2 whitespace-nowrap">
                      {new Date(`${d.date}T12:00:00`).toLocaleDateString(
                        undefined,
                        { weekday: 'short', day: 'numeric', month: 'short' }
                      )}
                    </td>
                    <td className="px-3 py-2 w-full">
                      <Bar
                        value={d.paid}
                        max={maxDay}
                        label={`${d.date}: ${money(d.paid)}`}
                      />
                    </td>
                    <td className={td}>{formatCount(d.orders)}</td>
                    <td className={td}>{money(d.paid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="px-4 py-3 text-sm text-text-gray">None.</p>
          )}
        </Section>

        <Section
          title="Pick-up times chosen"
          note="When customers come for their orders: plan staff and prep around it."
        >
          {data.pickupHours.length ? (
            <table className="w-full text-sm mt-2">
              <thead className="bg-gray-shadow10">
                <tr>
                  <th className={`${th} text-left`}>Hour</th>
                  <th className={`${th} text-left`}>Orders</th>
                  <th className={`${th} text-right`}>Count</th>
                </tr>
              </thead>
              <tbody>
                {data.pickupHours.map((h) => (
                  <tr key={h.hour} className="border-t border-gray-border">
                    <td className="px-3 py-2 whitespace-nowrap">{h.hour}:00</td>
                    <td className="px-3 py-2 w-full">
                      <Bar
                        value={h.orders}
                        max={maxHour}
                        label={`${h.hour}:00: ${h.orders} orders`}
                      />
                    </td>
                    <td className={td}>{formatCount(h.orders)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="px-4 py-3 text-sm text-text-gray">None.</p>
          )}
        </Section>
      </div>

      {data.rewards?.rows?.length > 0 && (
        <Section
          title="Rewards used online"
          note={`${formatCount(data.rewards.used)} used on collected orders${data.rewards.held ? `, ${formatCount(data.rewards.held)} held for orders still to collect` : ''}. ${money(data.rewards.discount)} off, ${formatCount(data.rewards.freeItems)} free item(s) worth ${money(data.rewards.freeValue)}.`}
        >
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Reward</th>
                <th className={`${th} text-left`}>Promo</th>
                <th className={`${th} text-right`}>Used</th>
                <th className={`${th} text-right`}>Held</th>
                <th className={`${th} text-right`}>Money off</th>
                <th className={`${th} text-right`}>Free items</th>
                <th className={`${th} text-right`}>Free items&apos; value</th>
              </tr>
            </thead>
            <tbody>
              {data.rewards.rows.map((r) => (
                <tr
                  key={`${r.promo}|${r.description}`}
                  className="border-t border-gray-border"
                >
                  <td className="px-3 py-2">{r.description || '-'}</td>
                  <td className="px-3 py-2">{r.promo || '-'}</td>
                  <td className={td}>{formatCount(r.used)}</td>
                  <td className={td}>{formatCount(r.held)}</td>
                  <td className={td}>{money(r.discount)}</td>
                  <td className={td}>{formatCount(r.freeItems)}</td>
                  <td className={td}>{money(r.freeValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      <Section
        title="Products ordered online"
        note={
          data.productsTotal > data.products.length
            ? `The top ${data.products.length} of ${data.productsTotal}, by value.`
            : 'By value (shelf prices with the options chosen).'
        }
      >
        {data.products.length ? (
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Product</th>
                <th className={`${th} text-left`}>Share</th>
                <th className={`${th} text-right`}>Quantity</th>
                <th className={`${th} text-right`}>Orders</th>
                <th className={`${th} text-right`}>Value</th>
              </tr>
            </thead>
            <tbody>
              {data.products.map((p) => (
                <tr key={p.product} className="border-t border-gray-border">
                  <td className="px-3 py-2">{p.name}</td>
                  <td className="px-3 py-2 w-1/3">
                    <Bar
                      value={p.value}
                      max={maxProduct}
                      label={`${p.name}: ${money(p.value)}`}
                    />
                  </td>
                  <td className={td}>{formatCount(p.quantity)}</td>
                  <td className={td}>{formatCount(p.orders)}</td>
                  <td className={td}>{money(p.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="px-4 py-3 text-sm text-text-gray">None.</p>
        )}
      </Section>

      <Section
        title="Orders"
        note={
          data.ordersTotal > data.orders.length
            ? `The latest ${data.orders.length} of ${data.ordersTotal} (export for all shown here).`
            : 'Newest first.'
        }
      >
        {data.orders.length ? (
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Order</th>
                <th className={`${th} text-left`}>Customer</th>
                <th className={`${th} text-left`}>Branch</th>
                <th className={`${th} text-left`}>Paid</th>
                <th className={`${th} text-left`}>Pick-up</th>
                <th className={`${th} text-left`}>Status</th>
                <th className={`${th} text-right`}>Items</th>
                <th className={`${th} text-right`}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.orders.map((o) => (
                <tr key={o._id} className="border-t border-gray-border">
                  <td className="px-3 py-2 font-medium whitespace-nowrap">
                    {o.orderNumber}
                  </td>
                  <td className="px-3 py-2">{o.customer || '-'}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {o.branchName}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {when(o.paidAt)}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {when(o.pickupAt)}
                  </td>
                  <td className="px-3 py-2">
                    {STATUS[o.status] || o.status}
                    {o.refundReason && (
                      <span className="block text-xs text-text-gray">
                        {REFUND[o.refundReason]}
                      </span>
                    )}
                    {o.reward && (
                      <span className="block text-xs text-text-gray">
                        Reward: {o.reward}
                      </span>
                    )}
                    {o.status === 'no_show' && o.refundAmount !== null && (
                      <span className="block text-xs text-text-gray">
                        {money(o.refundAmount)} refunded
                      </span>
                    )}
                  </td>
                  <td className={td}>{formatCount(o.items)}</td>
                  <td className={td}>{money(o.paid)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="px-4 py-3 text-sm text-text-gray">
            No online orders paid in this period.
          </p>
        )}
      </Section>
    </div>
  );
};

export default OnlineSales;
