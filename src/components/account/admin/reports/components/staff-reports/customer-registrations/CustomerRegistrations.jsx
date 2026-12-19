'use client';
import React, { Fragment, useEffect, useState } from 'react';
import {
  FaChevronDown,
  FaChevronRight,
  FaEye,
  FaSlidersH,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchCustomerRegistrationsService } from '@/services/reportServices';
import {
  bucketLabel,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';
import { Kpi, NumberSetting } from '../cashier-scorecard/CashierScorecard';

/*
  Staff Reports > "Customer registrations" (Pro: 'staff_reports'): who brings in customers who come
  back, ranked (no score), with the branch's new customers per week by where they came from, and a
  watch list of patterns to check (a customer on many orders in a day, a customer served almost only
  by the cashier who registered them and using rewards, sign-ups that never came back, a customer
  with a staff member's contact details). The return window is the company's (admins set it).
  (controllers/customerStaffReportController.js)
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap text-right';
const BAD = '#DC2626';
const one = (v) =>
  v === null || v === undefined
    ? '-'
    : Number(v).toLocaleString('en', { maximumFractionDigits: 1 });
const pct = (v) => (v === null || v === undefined ? '-' : `${one(v)}%`);
const customers = (payload) => ({ customers: payload });
const SOURCES = { till: 'Till', receipt: 'Receipt QR', office: 'Back office' };
const WATCH = {
  staffContact: 'Staff contact details on a customer',
  sameDay: 'One customer on many orders in a day',
  oneCashier: 'Served almost only by who registered them, using rewards',
  neverBack: 'Sign-ups that never came back, no email',
};

const Settings = ({ data, onSaved }) => (
  <section className="mx-3 sm:mx-5 rounded-xl border border-brand-green/40 bg-green-shadow7/30 p-3 flex flex-col gap-3 text-sm">
    <div>
      <h3 className="font-semibold">Report settings</h3>
      <p className="text-xs text-text-gray">
        {data.canEditSettings
          ? 'For your whole organisation.'
          : 'Set by an admin for the whole organisation.'}
      </p>
    </div>
    <div className="grid md:grid-cols-2 gap-3">
      {SETTINGS.map((s) => {
        const now = data.settings[s.field];
        return (
          <NumberSetting
            key={s.field}
            data={data}
            label={s.label}
            help={`${s.help} (default ${s.unit(now.def)}; ${now.min} to ${now.max}).`}
            shown={s.unit(now.value)}
            field={s.field}
            min={now.min}
            max={now.max}
            whole
            wrap={customers}
            onSaved={onSaved}
          />
        );
      })}
    </div>
  </section>
);

// what admins can change (the server sends each one's value, default and range in data.settings)
const days = (n) => `${n} days`;
const SETTINGS = [
  {
    field: 'returnDays',
    label: 'Days a new customer has to come back',
    help: 'A customer counts as "came back" when they buy again within this many days of registering.',
    unit: days,
  },
  {
    field: 'sameDay',
    label: 'Watch: orders in one day for one customer',
    help: 'One customer on this many orders or more in a day, mostly attached by one cashier.',
    unit: (n) => `${n} orders`,
  },
  {
    field: 'oneCashierMin',
    label: 'Watch: purchases before checking who served them',
    help: 'A customer with this many purchases or more in the period, mostly served by the cashier who registered them, who used rewards.',
    unit: (n) => `${n} purchases`,
  },
  {
    field: 'oneCashierShare',
    label: 'Watch: share served by the cashier who registered them',
    help: 'How much of those purchases one cashier must have served.',
    unit: (n) => `${n}%`,
  },
  {
    field: 'neverMin',
    label: 'Watch: sign-ups that never came back',
    help: 'A staff member with this many customers who never came back and have no email, at least half of those old enough to tell.',
    unit: (n) => `${n} sign-ups`,
  },
];

const HowItWorks = ({ data }) => (
  <details className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 text-sm">
    <summary className="cursor-pointer font-semibold">
      How the figures work
    </summary>
    <div className="mt-2 flex flex-col gap-2 text-text-gray">
      <p>Ranked by customers registered, then by how many came back.</p>
      <p>
        <strong>Registered</strong>: at the till, from the QR code on their
        receipt (credited to the cashier who served the order), or in the back
        office. <strong>Came back</strong>: bought again after the day they
        registered, within {data.returnDays} days. Customers registered less
        than {data.returnDays} days ago are &quot;too new to tell&quot; and not
        counted yet. <strong>Value brought</strong>: what their customers have
        spent from the day they registered until now, at any branch.{' '}
        <strong>Served again by them</strong>: of their customers&apos; later
        purchases, the share they served themselves. Very high can mean a loyal
        following, or that the customer is really theirs.
      </p>
      <p>
        <strong>Watch list</strong>: things to check, not proof. A customer on{' '}
        {data.settings.sameDay.value}+ orders in one day, mostly attached by one
        cashier; a customer with {data.settings.oneCashierMin.value}+ purchases,{' '}
        {data.settings.oneCashierShare.value}% or more served by the cashier who
        registered them, who used rewards; {data.settings.neverMin.value}+
        sign-ups that never came back and have no email; a customer with a staff
        member&apos;s phone or email. Phone numbers and emails are compared on
        the server and never shown.
      </p>
    </div>
  </details>
);

const WatchList = ({ watch, currency }) => {
  const [open, setOpen] = useState(null);
  if (!watch.length) return null;
  return (
    <section className="mx-3 sm:mx-5 rounded-xl border border-amber-300 bg-amber-50/40 overflow-x-auto">
      <div className="px-3 sm:px-4 pt-3">
        <h3 className="font-semibold flex items-center gap-2">
          <FaEye aria-hidden /> Watch list
        </h3>
        <p className="text-xs text-text-gray">
          Patterns worth a look. There may be a good reason for each.
        </p>
      </div>
      <ul className="divide-y divide-gray-border mt-2">
        {watch.map((w, i) => (
          <li key={i} className="px-3 sm:px-4 py-2 text-sm">
            <button
              type="button"
              disabled={!w.orders.length}
              onClick={() => setOpen(open === i ? null : i)}
              className="w-full text-left flex items-start gap-2 disabled:cursor-default"
            >
              {w.orders.length > 0 &&
                (open === i ? (
                  <FaChevronDown className="mt-1 shrink-0" aria-hidden />
                ) : (
                  <FaChevronRight className="mt-1 shrink-0" aria-hidden />
                ))}
              <span>
                <span className="font-medium">{WATCH[w.kind]}</span>
                <span className="text-text-gray">
                  {' '}
                  · {w.name}
                  {w.branchName ? ` (${w.branchName})` : ''}
                  {w.customer
                    ? ` · ${w.customer.name}${w.customer.number ? ` ${w.customer.number}` : ''}`
                    : ''}
                </span>
                <span className="block text-xs text-text-gray">{w.detail}</span>
              </span>
            </button>
            {open === i && (
              <table className="w-full text-xs mt-2 bg-white rounded-lg">
                <thead className="text-text-gray">
                  <tr>
                    <th className="text-left px-2 py-1 font-medium">Order</th>
                    <th className="text-left px-2 py-1 font-medium">When</th>
                    <th className="text-left px-2 py-1 font-medium">
                      Served by
                    </th>
                    <th className="text-right px-2 py-1 font-medium">Value</th>
                    <th className="text-left px-2 py-1 font-medium">Rewards</th>
                  </tr>
                </thead>
                <tbody>
                  {w.orders.map((o) => (
                    <tr key={o.orderId} className="border-t border-gray-border">
                      <td className="px-2 py-1">{o.orderId}</td>
                      <td className="px-2 py-1 whitespace-nowrap">
                        {new Date(o.at).toLocaleString()}
                      </td>
                      <td className="px-2 py-1">{o.seller}</td>
                      <td className="px-2 py-1 text-right">
                        {formatMoney(o.value, currency)}
                      </td>
                      <td className="px-2 py-1">{o.rewards ? 'Used' : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

const Weeks = ({ weeks }) => {
  if (!weeks.length) return null;
  const branches = [...new Set(weeks.map((w) => w.branchName))];
  return (
    <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
      <div className="px-3 sm:px-4 pt-3">
        <h3 className="font-semibold">New customers per week</h3>
        <p className="text-xs text-text-gray">
          Every customer registered at the branch, by where they came from.
        </p>
      </div>
      <table className="w-full text-sm mt-2">
        <thead className="bg-gray-shadow10">
          <tr>
            <th className={`${th} text-left`}>Week of</th>
            {branches.length > 1 && (
              <th className={`${th} text-left`}>Branch</th>
            )}
            {Object.values(SOURCES).map((l) => (
              <th key={l} className={`${th} text-right`}>
                {l}
              </th>
            ))}
            <th className={`${th} text-right`}>All</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((w) => (
            <tr
              key={`${w.branch}-${w.week}`}
              className="border-t border-gray-border"
            >
              <td className="px-3 py-2">{bucketLabel(w.week)}</td>
              {branches.length > 1 && (
                <td className="px-3 py-2">{w.branchName}</td>
              )}
              {Object.keys(SOURCES).map((k) => (
                <td key={k} className={td}>
                  {formatCount(w[k])}
                </td>
              ))}
              <td className={`${td} font-medium`}>
                {formatCount(w.till + w.receipt + w.office)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};

const CameBack = ({ value }) =>
  value === null ? (
    <span className="text-text-gray">too new</span>
  ) : value ? (
    'Yes'
  ) : (
    <span style={{ color: BAD }}>No</span>
  );

const CustomerRegistrations = ({ filters, onLoaded }) => {
  const { from, to, branchIds } = filters;
  const requestKey = JSON.stringify({ from, to, branchIds });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;
  const [open, setOpen] = useState(null); // a row's key
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchCustomerRegistrationsService(JSON.parse(requestKey)).then(
      (response) => {
        if (!current) return;
        setData(response.data || null);
        setResult({ key, error: response.error || null });
      }
    );
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const periodName = rangeLabel(from, to);

  useEffect(() => {
    if (!data) return;
    const s = data.summary;
    const top = data.rows.find((r) => r.registered);
    let insight = s.registered
      ? `${periodName}: ${formatCount(s.registered)} customers registered by ${s.people} staff; ${pct(s.cameBack)} of those old enough to tell came back within ${data.returnDays} days.`
      : `${periodName}: no customers registered by staff.`;
    if (top)
      insight += ` Most registered: ${top.name} (${top.registered}, ${pct(top.cameBack)} came back).`;
    if (s.watch) insight += ` ${s.watch} item(s) on the watch list.`;
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Customer registrations',
        fileName: `customer-registrations_${from}_${to}`,
        metadata: {
          Report: 'Customer registrations by staff',
          Period: periodName,
          'Return window': `${data.returnDays} days`,
          Generated: new Date().toLocaleString(),
        },
        data: data.rows.map((r) => ({
          Staff: r.name,
          Branch: r.branchName,
          Registered: r.registered,
          Till: r.sources.till,
          'Receipt QR': r.sources.receipt,
          'Back office': r.sources.office,
          Orders: r.orders,
          'Per 100 orders': r.perHundred ?? '',
          'Came back %': r.cameBack ?? '',
          'Too new to tell': r.tooNew,
          'Value brought': r.valueBrought,
          'Phone and email %': r.bothContacts ?? '',
          'Opted out %': r.optedOut ?? '',
          'Orders with a customer %': r.onOrders ?? '',
          'Served again by them %': r.servedByThem ?? '',
          'Watch items': r.watch,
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
  const currency = data.currency;
  const branchNames = [...new Set(data.rows.map((r) => r.branchName))];
  const groups = branchNames.map((name) => ({
    name,
    rows: data.rows.filter((r) => r.branchName === name),
  }));

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      <div className="px-3 sm:px-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-text-gray max-w-xl">
          Who brings in customers who come back. Click a person to see their
          customers.
        </p>
        <button
          type="button"
          aria-expanded={showSettings}
          onClick={() => setShowSettings((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-border px-3 py-1.5 text-sm hover:bg-gray-shadow10"
        >
          <FaSlidersH aria-hidden /> Report settings
        </button>
      </div>
      {showSettings && (
        <Settings data={data} onSaved={() => setAttempt((n) => n + 1)} />
      )}

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
        <Kpi
          label="Registered"
          value={formatCount(s.registered)}
          note={`by ${s.people} staff`}
        />
        <Kpi
          label="Came back"
          value={pct(s.cameBack)}
          note={`within ${data.returnDays} days (${formatCount(s.mature)} old enough to tell)`}
        />
        <Kpi
          label="Value brought"
          value={formatMoney(s.valueBrought, currency)}
          note="what they have spent since"
        />
        <Kpi
          label="Watch list"
          value={
            <span style={{ color: s.watch ? BAD : undefined }}>
              {formatCount(s.watch)}
            </span>
          }
          note="things to check"
        />
      </section>

      <HowItWorks data={data} />
      <WatchList watch={data.watch} currency={currency} />

      {groups.map((g) => (
        <section
          key={g.name}
          className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto"
        >
          <h3 className="font-semibold px-3 sm:px-4 pt-3">{g.name}</h3>
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>#</th>
                <th className={`${th} text-left`}>Staff</th>
                <th className={`${th} text-right`}>Registered</th>
                <th className={`${th} text-right`}>Per 100 orders</th>
                <th className={`${th} text-right`}>Came back</th>
                <th className={`${th} text-right`}>Value brought</th>
                <th className={`${th} text-right`}>Phone + email</th>
                <th className={`${th} text-right`}>Opted out</th>
                <th className={`${th} text-right`}>Orders with a customer</th>
                <th className={`${th} text-right`}>Served again by them</th>
                <th className={`${th} text-right`}>Watch</th>
              </tr>
            </thead>
            <tbody>
              {g.rows.map((r, i) => (
                <Fragment key={r.key}>
                  <tr
                    onClick={() =>
                      r.customers.length &&
                      setOpen(open === r.key ? null : r.key)
                    }
                    className={`border-t border-gray-border ${r.customers.length ? 'cursor-pointer hover:bg-gray-shadow10' : 'text-text-gray'}`}
                  >
                    <td className="px-3 py-2 text-text-gray">{i + 1}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className="font-medium">{r.name}</span>
                      {r.removed && (
                        <span className="ml-1 text-xs">(past user)</span>
                      )}
                    </td>
                    <td className={td}>
                      <span className="font-medium">
                        {formatCount(r.registered)}
                      </span>
                      {r.registered > 0 && (
                        <span className="block text-xs text-text-gray">
                          {Object.entries(SOURCES)
                            .filter(([k]) => r.sources[k])
                            .map(([k, l]) => `${l} ${r.sources[k]}`)
                            .join(' · ')}
                        </span>
                      )}
                    </td>
                    <td className={td}>{one(r.perHundred)}</td>
                    <td className={td}>
                      {pct(r.cameBack)}
                      {r.registered > 0 && (
                        <span className="block text-xs text-text-gray">
                          {r.cameBackCount} of {r.mature}
                          {r.tooNew ? `, ${r.tooNew} too new` : ''}
                        </span>
                      )}
                    </td>
                    <td className={td}>
                      {formatMoney(r.valueBrought, currency)}
                    </td>
                    <td className={td}>{pct(r.bothContacts)}</td>
                    <td className={td}>{pct(r.optedOut)}</td>
                    <td className={td}>{pct(r.onOrders)}</td>
                    <td className={td}>{pct(r.servedByThem)}</td>
                    <td
                      className={`${td} font-medium`}
                      style={{ color: r.watch ? BAD : undefined }}
                    >
                      {r.watch || '-'}
                    </td>
                  </tr>
                  {open === r.key && (
                    <tr className="bg-gray-shadow10/40">
                      <td colSpan={11} className="px-3 py-2">
                        <table className="w-full text-xs bg-white rounded-lg">
                          <thead className="text-text-gray">
                            <tr>
                              <th className="text-left px-2 py-1 font-medium">
                                Customer
                              </th>
                              <th className="text-left px-2 py-1 font-medium">
                                Registered
                              </th>
                              <th className="text-left px-2 py-1 font-medium">
                                Where
                              </th>
                              <th className="text-left px-2 py-1 font-medium">
                                Came back
                              </th>
                              <th className="text-right px-2 py-1 font-medium">
                                Visits since
                              </th>
                              <th className="text-right px-2 py-1 font-medium">
                                Spent
                              </th>
                              <th className="text-left px-2 py-1 font-medium">
                                Contact
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {r.customers.map((c) => (
                              <tr
                                key={c._id}
                                className="border-t border-gray-border"
                              >
                                <td className="px-2 py-1">
                                  {c.name}
                                  {c.number && (
                                    <span className="text-text-gray">
                                      {' '}
                                      {c.number}
                                    </span>
                                  )}
                                </td>
                                <td className="px-2 py-1 whitespace-nowrap">
                                  {new Date(c.at).toLocaleDateString()}
                                </td>
                                <td className="px-2 py-1">
                                  {SOURCES[c.source]}
                                </td>
                                <td className="px-2 py-1">
                                  <CameBack value={c.cameBack} />
                                </td>
                                <td className="px-2 py-1 text-right">
                                  {formatCount(c.visitsAfter)}
                                </td>
                                <td className="px-2 py-1 text-right">
                                  {formatMoney(c.value, currency)}
                                </td>
                                <td className="px-2 py-1">
                                  {[c.phone && 'phone', c.email && 'email']
                                    .filter(Boolean)
                                    .join(' + ') || (
                                    <span style={{ color: BAD }}>none</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {r.registered > r.customers.length && (
                          <p className="text-xs text-text-gray mt-1">
                            The latest {r.customers.length} of {r.registered}.
                          </p>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </section>
      ))}

      <Weeks weeks={data.weeks} />
    </div>
  );
};

export default CustomerRegistrations;
