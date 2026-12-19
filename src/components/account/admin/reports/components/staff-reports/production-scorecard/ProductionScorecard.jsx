'use client';
import React, { useEffect, useState } from 'react';
import {
  FaArrowLeft,
  FaExclamationTriangle,
  FaFlag,
  FaSlidersH,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import {
  fetchProductionDetailService,
  fetchProductionScorecardService,
} from '@/services/reportServices';
import {
  bucketLabel,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';
import {
  Kpi,
  NumberSetting,
  Score,
  Weights,
} from '../cashier-scorecard/CashierScorecard';
import ScoreRadar, {
  BALANCE_TEXT,
  RadarKey,
  SHORT_LABELS,
} from '../cashier-scorecard/ScoreRadar';

/*
  Staff Reports > "Production scorecard" (Pro: 'staff_reports'): everyone who recorded production at
  each branch, against the branch median (a branch with too few is compared with every branch in
  view; when nobody comparable is in view at all, each person with their own period before). Same
  scoring as the cashier scorecard; its own settings (weights, minimum batches, expired value flag).
  The plan's completion is the branch's, shown as a team line. A row opens the person in full.
  (controllers/productionScorecardController.js, utilities/productionScore.js)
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
const production = (payload) => ({ production: payload });

const COLUMNS = [
  'outputPerHour',
  'offRecipe',
  'wasteShare',
  'onTime',
  'rejectedShare',
  'expiredShare',
  'countsCorrected',
];
const SHORT = {
  outputPerHour: 'Output / hour',
  offRecipe: 'Off recipe',
  wasteShare: 'Waste',
  onTime: 'On time',
  rejectedShare: 'Rejected',
  expiredShare: 'Expired',
  countsCorrected: 'Counts corrected',
};
const STATUS = {
  approved: 'Approved',
  pending: 'Waiting',
  rejected: 'Rejected',
};
const WASTE_REASONS = {
  expired: 'Expired',
  spoiled: 'Spoiled',
  damaged: 'Damaged',
  theft: 'Stolen or missing',
  other: 'Other',
};

const showOf = (key, value, currency) => {
  if (value === null || value === undefined) return '-';
  if (key === 'outputPerHour') return formatMoney(value, currency);
  return pct(value);
};

const compareText = (c, previous) => {
  if (c?.scope === 'branch') return `the branch median (${c.cashiers} people)`;
  if (c?.scope === 'all')
    return `the median of all branches in view (${c.cashiers} people): too few at the branch`;
  if (c?.scope === 'previous')
    return `their own figures from ${previous ? rangeLabel(previous.from, previous.to) : 'the period before'}: nobody comparable in view`;
  return 'nobody: no one comparable in view, and too few batches in the period before';
};
const ringOf = (c) => (c?.scope === 'previous' ? 'Before (50)' : 'Median (50)');

const balanceNote = (b) =>
  b
    ? `${BALANCE_TEXT[b.label]}: strongest ${SHORT_LABELS[b.strongest]}, weakest ${SHORT_LABELS[b.weakest]}`
    : '';

const ScoreSettings = ({ data, onSaved }) => (
  <section className="mx-3 sm:mx-5 rounded-xl border border-brand-green/40 bg-green-shadow7/30 p-3 flex flex-col gap-3 text-sm">
    <div>
      <h3 className="font-semibold">Scorecard settings</h3>
      <p className="text-xs text-text-gray">
        {data.canEditSettings
          ? 'For your whole organisation: every branch, and the dashboard card, use them. The cashier scorecard has its own.'
          : 'Set by an admin for the whole organisation.'}
      </p>
    </div>
    <div className="grid md:grid-cols-2 gap-3">
      <NumberSetting
        data={data}
        label="Batches before a person is scored"
        help={`Fewer batches than this in the period: figures shown, no score or flags (default ${data.defaultMinBatches}).`}
        shown={`${data.minBatches} batches`}
        field="minBatches"
        min={1}
        max={data.maxMinBatches}
        whole
        wrap={production}
        onSaved={onSaved}
      />
      <NumberSetting
        data={data}
        label="Expired value flag"
        help={`A person is flagged when what they made and was left to expire is worth more than this in the period (default ${formatMoney(data.defaultExpiredFlag, data.currency)}).`}
        shown={formatMoney(data.expiredFlag, data.currency)}
        field="expiredFlag"
        min={0.01}
        wrap={production}
        onSaved={onSaved}
      />
    </div>
    <Weights data={data} onSaved={onSaved} wrap={production} />
  </section>
);

const HowItWorks = ({ data }) => (
  <details className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 text-sm">
    <summary className="cursor-pointer font-semibold">
      How the score works
    </summary>
    <div className="mt-2 flex flex-col gap-2 text-text-gray">
      <p>
        Everyone who recorded production is compared with the others at the same
        branch: the <strong>branch median</strong> of each figure, over the
        people with {data.minBatches} or more batches. A branch with fewer than{' '}
        {data.minPeers} such people is compared with all the branches in view.
        When fewer than {data.minPeers} are comparable anywhere in view, each
        person is compared with <strong>their own period before</strong> (the
        same number of days): 50 means &quot;as before&quot;.
      </p>
      <p>
        Each figure scores 0 to 100, <strong>50 being the comparison</strong>;
        twice it scores 100 (or 0 where less is better). The overall score is
        the weighted average of the figures the person has, with your
        organisation&apos;s weights (Scorecard settings).
      </p>
      <p>
        Values are at recipe cost (each ingredient at its latest cost at the
        branch), so things made by the kilo and by the litre can be compared.
        Output per hour: what they made / hours on shift (never fewer than the
        hours they recorded production in). Off the recipe: ingredients that
        went into the product above or below the recipe, waste aside, as % of
        the recipe&apos;s cost. Waste: wasted while making, % of what went in.
        Ready on time: of the planned batches they finished (published plans),
        the share recorded by the plan&apos;s &quot;ready by&quot; hour.
        Rejected: of the batches a manager signed off or rejected. Made then
        expired: what they made that expired unused, % of what they made.
        Station counts corrected: their work-station counts (stock takes and
        shift closing counts, not bulk) changed after they handed them in.
      </p>
      <p>
        Not scored: waste entries they recorded (reporting spoiled stock should
        never cost anyone a score), and how much of the plan the branch made
        (that is the team&apos;s, shown above the people).
      </p>
    </div>
  </details>
);

// the branch's plan: how much was made, on time, missed
const TeamLine = ({ team, currency }) => {
  if (!team.length) return null;
  return (
    <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
      <div className="px-3 sm:px-4 pt-3">
        <h3 className="font-semibold">The plan, by branch (team)</h3>
        <p className="text-xs text-text-gray">
          Days with a published production plan. Shared by the whole branch, so
          not in anyone&apos;s score.
        </p>
      </div>
      <table className="w-full text-sm mt-2">
        <thead className="bg-gray-shadow10">
          <tr>
            <th className={`${th} text-left`}>Branch</th>
            <th className={`${th} text-right`}>Plan days</th>
            <th className={`${th} text-right`}>Plan made</th>
            <th className={`${th} text-right`}>Batches</th>
            <th className={`${th} text-right`}>On time</th>
            <th className={`${th} text-right`}>Never made</th>
            <th className={`${th} text-right`}>Made over the plan</th>
          </tr>
        </thead>
        <tbody>
          {team.map((t) => (
            <tr key={t.branch} className="border-t border-gray-border">
              <td className="px-3 py-2">{t.name}</td>
              <td className={td}>{formatCount(t.days)}</td>
              <td className={`${td} font-medium`}>{pct(t.completion)}</td>
              <td className={td}>{formatCount(t.batches)}</td>
              <td className={td}>
                {formatCount(t.onTime)} of {formatCount(t.finished)}
              </td>
              <td className={td} style={{ color: t.missed ? BAD : undefined }}>
                {formatCount(t.missed)}
              </td>
              <td className={td}>{formatMoney(t.overValue, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};

const Table = ({ title, note, head, children }) => (
  <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
    <h3 className="font-semibold px-3 sm:px-4 pt-3">{title}</h3>
    {note && <p className="text-xs text-text-gray px-3 sm:px-4">{note}</p>}
    <table className="w-full text-sm mt-2">
      <thead className="bg-gray-shadow10">
        <tr>
          {head.map(([label, right]) => (
            <th
              key={label}
              className={`${th} ${right ? 'text-right' : 'text-left'}`}
            >
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </section>
);

// ---- one person in full ----
const ProductionDetail = ({ maker, filters, onBack }) => {
  const { from, to, branchIds } = filters;
  const requestKey = JSON.stringify({ maker, from, to, branchIds });
  const [result, setResult] = useState({ key: null, data: null, error: null });
  useEffect(() => {
    let current = true;
    fetchProductionDetailService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      setResult({
        key: requestKey,
        data: response.data || null,
        error: response.error || null,
      });
    });
    return () => {
      current = false;
    };
  }, [requestKey]);

  const back = (
    <button
      type="button"
      onClick={onBack}
      className="inline-flex items-center gap-2 text-sm text-brand-blue hover:underline px-3 sm:px-5"
    >
      <FaArrowLeft aria-hidden /> Everyone
    </button>
  );
  if (result.key !== requestKey) return <Spinner />;
  if (result.error || !result.data) {
    return (
      <div className="flex flex-col gap-4 bg-white py-5">
        {back}
        <ErrorInterface error={result.error || 'Nothing to show'} />
      </div>
    );
  }
  const d = result.data;
  const currency = d.currency;

  return (
    <div className="flex flex-col gap-4 bg-white pb-5">
      {back}
      <div className="px-3 sm:px-5">
        <h2 className="text-lg font-semibold">{d.maker.name}</h2>
      </div>

      {d.rows.map((r) => {
        const previous = r.compareWith?.scope === 'previous';
        return (
          <section
            key={r.branch}
            className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto"
          >
            <div className="px-3 sm:px-4 pt-3 flex flex-wrap items-center gap-3">
              <Score value={r.score} large />
              <div>
                <h3 className="font-semibold">{r.branchName}</h3>
                <p className="text-xs text-text-gray">
                  {formatCount(r.batches)} batches over {one(r.hours)}{' '}
                  {r.hoursFrom === 'shift'
                    ? 'hours on shift'
                    : 'hours of production'}
                  . Compared with {compareText(r.compareWith, d.previous)}.
                  {!r.enough &&
                    ` Fewer than ${d.minBatches} batches: no score or flags yet.`}
                </p>
                {r.balance && (
                  <p className="text-xs mt-1">
                    <strong>{balanceNote(r.balance)}</strong>
                  </p>
                )}
              </div>
            </div>
            <div className="px-3 sm:px-4 pt-2 max-w-xl">
              <ScoreRadar
                metrics={d.metrics}
                scores={r.scores}
                valueOf={(k) => showOf(k, r.figures[k], currency)}
                size={300}
              />
              <RadarKey who="Their" ring={ringOf(r.compareWith)} />
            </div>
            <table className="w-full text-sm mt-2">
              <thead className="bg-gray-shadow10">
                <tr>
                  <th className={`${th} text-left`}>Figure</th>
                  <th className={`${th} text-right`}>Theirs</th>
                  <th className={`${th} text-right`}>
                    {previous ? 'Before' : 'Median'}
                  </th>
                  <th className={`${th} text-right`}>Score</th>
                  <th className={`${th} text-right`}>Weight</th>
                </tr>
              </thead>
              <tbody>
                {d.metrics.map((m) => {
                  const flag = r.flags.find((f) => f.key === m.key);
                  return (
                    <tr key={m.key} className="border-t border-gray-border">
                      <td className="px-3 py-2">
                        {m.label}
                        {m.better === 'lower' && (
                          <span className="text-xs text-text-gray">
                            {' '}
                            (less is better)
                          </span>
                        )}
                        {flag && (
                          <span className="ml-2 text-xs" style={{ color: BAD }}>
                            <FaFlag className="inline" aria-hidden /> {flag.why}
                          </span>
                        )}
                      </td>
                      <td
                        className={`${td} font-medium`}
                        style={{ color: flag ? BAD : undefined }}
                      >
                        {showOf(m.key, r.figures[m.key], currency)}
                      </td>
                      <td className={`${td} text-text-gray`}>
                        {showOf(m.key, r.medians?.[m.key], currency)}
                      </td>
                      <td className={td}>
                        <Score value={r.scores[m.key]} />
                      </td>
                      <td className={`${td} text-text-gray`}>{m.share}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="px-3 py-2 text-xs text-text-gray">
              Made {formatMoney(r.madeValue, currency)} at recipe cost; off the
              recipe {formatMoney(r.over, currency)} over and{' '}
              {formatMoney(r.under, currency)} under; wasted{' '}
              {formatMoney(r.wastedValue, currency)}; {r.rejected} rejected of{' '}
              {r.signedOff} signed off
              {r.pending ? `, ${r.pending} waiting` : ''}; ready on time{' '}
              {r.onTimeBatches} of {r.planned} planned batch(es); expired{' '}
              {formatMoney(r.expiredValue, currency)}; {r.corrected} of{' '}
              {r.countLines} station count line(s) corrected. Waste entries
              recorded (not scored): {r.wasteEntries}, worth{' '}
              {formatMoney(r.wasteEntryValue, currency)}.
            </p>
          </section>
        );
      })}

      {d.weeks.length > 0 && (
        <Table
          title="Week by week"
          head={[
            ['Week of'],
            ['Batches', true],
            ['Made', true],
            ['Off recipe', true],
            ['Waste', true],
          ]}
        >
          {d.weeks.map((w) => (
            <tr key={w.week} className="border-t border-gray-border">
              <td className="px-3 py-2">{bucketLabel(w.week)}</td>
              <td className={td}>{formatCount(w.batches)}</td>
              <td className={td}>{formatMoney(w.value, currency)}</td>
              <td className={td}>{pct(w.offRecipe)}</td>
              <td className={td}>{pct(w.wasteShare)}</td>
            </tr>
          ))}
        </Table>
      )}

      {d.batches.length > 0 && (
        <Table
          title="Latest batches"
          note="Off recipe: + used more than the recipe, - less (waste aside)."
          head={[
            ['When'],
            ['Made'],
            ['Status'],
            ['Value', true],
            ['Off recipe', true],
            ['Wasted', true],
            ['On time'],
          ]}
        >
          {d.batches.map((b) => (
            <tr key={b._id} className="border-t border-gray-border">
              <td className="px-3 py-2 whitespace-nowrap">
                {new Date(b.at).toLocaleString()}
              </td>
              <td className="px-3 py-2">
                {one(b.quantity)} {b.unit} {b.material}
                {d.rows.length > 1 && (
                  <span className="block text-xs text-text-gray">
                    {b.branchName}
                  </span>
                )}
              </td>
              <td className="px-3 py-2">
                <span
                  style={{ color: b.status === 'rejected' ? BAD : undefined }}
                >
                  {STATUS[b.status] || b.status}
                </span>
                {b.reviewNote && (
                  <span className="block text-xs text-text-gray">
                    {b.reviewNote}
                  </span>
                )}
              </td>
              <td className={td}>{formatMoney(b.value, currency)}</td>
              <td className={td}>
                {b.offRecipe === null
                  ? '-'
                  : `${b.offRecipe > 0 ? '+' : ''}${one(b.offRecipe)}%`}
              </td>
              <td className={td}>
                {b.wasted ? formatMoney(b.wasted, currency) : '-'}
              </td>
              <td className="px-3 py-2">
                {b.onTime === null ? (
                  <span className="text-text-gray">-</span>
                ) : b.onTime ? (
                  'Yes'
                ) : (
                  <span style={{ color: BAD }}>Late</span>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}

      {d.expired.length > 0 && (
        <Table
          title="Made, then expired"
          head={[
            ['Batch'],
            ['Made'],
            ['Expired'],
            ['Written off', true],
            ['Still on the shelf', true],
            ['Value', true],
          ]}
        >
          {d.expired.map((x) => (
            <tr key={x.batch} className="border-t border-gray-border">
              <td className="px-3 py-2">
                {x.material}
                <span className="block text-xs text-text-gray">{x.batch}</span>
              </td>
              <td className="px-3 py-2 whitespace-nowrap">
                {new Date(x.madeAt).toLocaleString()}
              </td>
              <td className="px-3 py-2 whitespace-nowrap">
                {new Date(x.expiryDate).toLocaleString()}
              </td>
              <td className={td}>{formatMoney(x.writtenOff, currency)}</td>
              <td className={td}>{formatMoney(x.onShelf, currency)}</td>
              <td className={`${td} font-medium`}>
                {formatMoney(x.value, currency)}
              </td>
            </tr>
          ))}
        </Table>
      )}

      {d.corrections.length > 0 && (
        <Table
          title="Station counts corrected"
          note="Their figure as handed in, and the one that stood."
          head={[
            ['Handed in'],
            ['Count'],
            ['Material'],
            ['Theirs', true],
            ['Final', true],
            ['Changed by'],
          ]}
        >
          {d.corrections.map((c, i) => (
            <tr key={i} className="border-t border-gray-border">
              <td className="px-3 py-2 whitespace-nowrap">
                {new Date(c.at).toLocaleString()}
              </td>
              <td className="px-3 py-2">
                {c.where}
                {c.area && (
                  <span className="block text-xs text-text-gray">{c.area}</span>
                )}
              </td>
              <td className="px-3 py-2">{c.material}</td>
              <td className={td}>{one(c.theirs)}</td>
              <td className={`${td} font-medium`}>{one(c.final)}</td>
              <td className="px-3 py-2">
                {c.by === 'manager'
                  ? "A manager's own count"
                  : 'Recounted after it was sent back'}
              </td>
            </tr>
          ))}
        </Table>
      )}

      {d.waste.length > 0 && (
        <Table
          title="Waste they recorded"
          note="Not scored: reporting waste is part of the job."
          head={[
            ['When'],
            ['Material'],
            ['Reason'],
            ['Status'],
            ['Value', true],
          ]}
        >
          {d.waste.map((w, i) => (
            <tr key={i} className="border-t border-gray-border">
              <td className="px-3 py-2 whitespace-nowrap">
                {new Date(w.at).toLocaleString()}
              </td>
              <td className="px-3 py-2">
                {one(w.quantity)} {w.unit} {w.material}
              </td>
              <td className="px-3 py-2">
                {WASTE_REASONS[w.reason] || w.reason}
              </td>
              <td className="px-3 py-2">{STATUS[w.status] || w.status}</td>
              <td className={td}>{formatMoney(w.value, currency)}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
};

// ---- everyone ----
const ProductionScorecard = ({ filters, onLoaded }) => {
  const { from, to, branchIds } = filters;
  const requestKey = JSON.stringify({ from, to, branchIds });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;
  const [open, setOpen] = useState(null); // a person's id
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchProductionScorecardService(JSON.parse(requestKey)).then((response) => {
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
    const flagged = data.rows.filter((r) => r.flags.length);
    let insight = s.people
      ? `${periodName}: ${s.people} people recorded ${formatCount(s.batches)} batches worth ${formatMoney(s.madeValue, data.currency)} at recipe cost; ${s.judged} scored.`
      : `${periodName}: no production recorded.`;
    if (s.plannedBatches)
      insight += ` Planned batches ready on time: ${pct(s.onTime)}.`;
    if (flagged.length) {
      const f = flagged[0];
      insight += ` To talk about: ${f.name} (${f.flags.map((x) => x.label.toLowerCase()).join(', ')})${flagged.length > 1 ? ` and ${flagged.length - 1} more` : ''}.`;
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Production scorecard',
        fileName: `production-scorecard_${from}_${to}`,
        metadata: {
          Report: 'Production scorecard',
          Period: periodName,
          Score: '0-100, 50 = what they are compared with',
          'Expired value flag': formatMoney(data.expiredFlag, data.currency),
          Generated: new Date().toLocaleString(),
        },
        data: data.rows.map((r) => ({
          Person: r.name,
          Branch: r.branchName,
          'Compared with': r.compareWith?.scope || '',
          Score: r.score ?? '',
          Flags: r.flags.map((f) => f.label).join('; '),
          Batches: r.batches,
          Hours: r.hours,
          'Value made': r.madeValue,
          'Expired value': r.expiredValue,
          'Waste entries recorded': r.wasteEntries,
          ...Object.fromEntries(
            data.metrics.map((m) => [m.label, r.figures[m.key] ?? ''])
          ),
        })),
      },
    });
  }, [data, periodName, from, to, onLoaded]);

  if (open) {
    return (
      <ProductionDetail
        maker={open}
        filters={filters}
        onBack={() => setOpen(null)}
      />
    );
  }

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
  const groups = data.medians
    .map((b) => ({
      ...b,
      rows: data.rows.filter((r) => r.branch === b.branch),
    }))
    .filter((g) => g.rows.length);

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      <div className="px-3 sm:px-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-text-gray max-w-xl">
          Everyone who recorded production, against the branch median. Score 50
          = the median; flags: clearly worse than it. Click a person for the
          breakdown.
        </p>
        <button
          type="button"
          aria-expanded={showSettings}
          onClick={() => setShowSettings((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-border px-3 py-1.5 text-sm hover:bg-gray-shadow10"
        >
          <FaSlidersH aria-hidden /> Scorecard settings
        </button>
      </div>
      {showSettings && (
        <ScoreSettings data={data} onSaved={() => setAttempt((n) => n + 1)} />
      )}

      {s.people === 0 ? (
        <p className="text-sm text-text-gray py-10 text-center">
          No production recorded in this period.
        </p>
      ) : (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
            <Kpi
              label="People"
              value={formatCount(s.people)}
              note={`${s.judged} with ${data.minBatches}+ batches (scored)`}
            />
            <Kpi
              label="Made"
              value={formatMoney(s.madeValue, currency)}
              note={`${formatCount(s.batches)} batches, at recipe cost`}
            />
            <Kpi
              label="Wasted making it"
              value={formatMoney(s.wastedValue, currency)}
              note={`expired after: ${formatMoney(s.expiredValue, currency)}`}
            />
            <Kpi
              label="Flagged"
              value={
                <span style={{ color: s.flagged ? BAD : undefined }}>
                  {formatCount(s.flagged)}
                </span>
              }
              note="people with something to talk about"
            />
          </section>

          <HowItWorks data={data} />
          <TeamLine team={data.team} currency={currency} />

          {groups.map((g) => {
            const scope = g.rows[0].compareWith?.scope;
            const previous = scope === 'previous' || scope === 'none';
            return (
              <section
                key={g.branch}
                className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto"
              >
                <div className="px-3 sm:px-4 pt-3">
                  <h3 className="font-semibold">{g.name}</h3>
                  <p className="text-xs text-text-gray">
                    Compared with{' '}
                    {previous
                      ? `each person's own figures from ${data.previous ? rangeLabel(data.previous.from, data.previous.to) : 'the period before'} (nobody comparable in view)`
                      : compareText(g.rows[0].compareWith)}
                    .
                  </p>
                </div>
                <table className="w-full text-sm mt-2">
                  <thead className="bg-gray-shadow10">
                    <tr>
                      <th className={`${th} text-left`}>Person</th>
                      <th className={`${th} text-right`}>Score</th>
                      <th className={`${th} text-left`}>Balance</th>
                      <th className={`${th} text-left`}>Flags</th>
                      <th className={`${th} text-right`}>Batches</th>
                      <th className={`${th} text-right`}>Hours</th>
                      {COLUMNS.map((k) => (
                        <th key={k} className={`${th} text-right`}>
                          {SHORT[k]}
                        </th>
                      ))}
                      <th className={`${th} text-right`}>Waste recorded</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!previous && (
                      <tr className="bg-gray-shadow10/50 text-text-gray">
                        <td className="px-3 py-2 font-medium">Median</td>
                        <td className={td}>50</td>
                        <td className="px-3 py-2 text-xs" />
                        <td className="px-3 py-2 text-xs">
                          what is compared with
                        </td>
                        <td className={td} />
                        <td className={td} />
                        {COLUMNS.map((k) => (
                          <td key={k} className={td}>
                            {showOf(k, g.medians[k], currency)}
                          </td>
                        ))}
                        <td className={td} />
                      </tr>
                    )}
                    {g.rows.map((r) => (
                      <tr
                        key={r.key}
                        onClick={() => setOpen(r.maker)}
                        className={`border-t border-gray-border cursor-pointer hover:bg-gray-shadow10 ${r.judged ? '' : 'text-text-gray'}`}
                      >
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span className="font-medium">{r.name}</span>
                          {r.removed && (
                            <span className="ml-1 text-xs">(past user)</span>
                          )}
                          {r.position !== 'production' && r.role && (
                            <span className="ml-1 text-xs text-text-gray">
                              ({r.role === 'seller' ? 'cashier' : r.role})
                            </span>
                          )}
                          {!r.enough ? (
                            <span className="block text-xs">
                              under {data.minBatches} batches
                            </span>
                          ) : (
                            !r.judged && (
                              <span className="block text-xs">
                                nothing to compare with yet
                              </span>
                            )
                          )}
                        </td>
                        <td className={td}>
                          <Score value={r.score} />
                        </td>
                        <td className="px-3 py-2 text-xs whitespace-nowrap">
                          {r.balance ? (
                            <span title={balanceNote(r.balance)}>
                              <span className="font-medium text-text-black">
                                {BALANCE_TEXT[r.balance.label]}
                              </span>
                              <span className="block text-text-gray">
                                best: {SHORT_LABELS[r.balance.strongest]}
                              </span>
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap gap-1 max-w-56">
                            {r.flags.map((f) => (
                              <span
                                key={f.key}
                                title={`${f.label}: ${f.why}`}
                                className="inline-flex items-center gap-1 rounded-full bg-red-50 text-red-700 px-2 py-0.5 text-xs whitespace-nowrap"
                              >
                                <FaExclamationTriangle aria-hidden />
                                {SHORT[f.key]}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className={td}>{formatCount(r.batches)}</td>
                        <td className={td}>
                          {one(r.hours)}
                          <span className="block text-xs text-text-gray">
                            {r.hoursFrom === 'shift' ? 'on shift' : 'producing'}
                          </span>
                        </td>
                        {COLUMNS.map((k) => {
                          const flagged = r.flags.some((f) => f.key === k);
                          return (
                            <td
                              key={k}
                              className={`${td} ${flagged ? 'font-semibold' : ''}`}
                              style={{ color: flagged ? BAD : undefined }}
                            >
                              {showOf(k, r.figures[k], currency)}
                              {previous && r.medians?.[k] !== null && (
                                <span className="block text-xs text-text-gray font-normal">
                                  before {showOf(k, r.medians?.[k], currency)}
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td className={td}>
                          {formatCount(r.wasteEntries)}
                          {r.wasteEntries > 0 && (
                            <span className="block text-xs text-text-gray">
                              {formatMoney(r.wasteEntryValue, currency)}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {g.rows.some((r) => r.judged) && (
                  <div className="border-t border-gray-border px-3 sm:px-4 py-3 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-semibold text-sm">
                        Where each person is strong
                      </h4>
                      <RadarKey
                        who="Their"
                        ring={ringOf(g.rows[0].compareWith)}
                      />
                    </div>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                      {g.rows
                        .filter((r) => r.judged)
                        .map((r) => (
                          <li key={r.key}>
                            <button
                              type="button"
                              onClick={() => setOpen(r.maker)}
                              className="w-full rounded-lg border border-gray-border p-2 text-left hover:border-brand-green"
                            >
                              <span className="flex items-center justify-between gap-2">
                                <span className="font-medium text-sm truncate">
                                  {r.name}
                                </span>
                                <Score value={r.score} />
                              </span>
                              <span className="block text-xs text-text-gray">
                                {balanceNote(r.balance)}
                              </span>
                              <ScoreRadar
                                metrics={data.metrics}
                                scores={r.scores}
                                valueOf={(k) =>
                                  showOf(k, r.figures[k], currency)
                                }
                                size={220}
                                compact
                              />
                            </button>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </section>
            );
          })}
        </>
      )}
    </div>
  );
};

export default ProductionScorecard;
