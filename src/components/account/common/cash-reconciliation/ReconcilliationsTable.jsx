import React from 'react';
import { showTime, StatusChip, showDay } from './cashRecHelpers';

const ReconcilliationsTable = ({
  loading,
  data,
  rows,
  openRow,
  opening,
  money,
  side,
}) => {
  return (
    <table className="min-w-full text-sm">
      <thead className="sticky top-0 z-10 bg-gray-50 text-xs text-gray-600 shadow-sm">
        <tr>
          <th className="text-left p-2">Day</th>
          <th className="text-left p-2">Branch</th>
          <th className="text-left p-2">Status</th>
          <th className="text-right p-2">Expected</th>
          <th className="text-right p-2">Deductions</th>
          <th className="text-right p-2">To bank</th>
          <th className="text-right p-2">Banked</th>
          <th className="text-right p-2">Variance</th>
          <th className="text-center p-2">Proof</th>
          <th className="text-left p-2">Waiting on</th>
          <th className="text-left p-2">Last message</th>
        </tr>
      </thead>
      <tbody>
        {loading && !data && (
          <tr>
            <td colSpan={11} className="p-6 text-center text-gray-500">
              Loading…
            </td>
          </tr>
        )}
        {!loading && rows?.length === 0 && (
          <tr>
            <td colSpan={11} className="p-6 text-center text-gray-500">
              Nothing for these dates.
            </td>
          </tr>
        )}
        {rows?.map((r) => {
          const key = `${r.branch._id}|${r.businessDay}`;
          return (
            <tr
              key={key}
              onClick={() => openRow(r)}
              title={
                r.declarationId
                  ? 'Open'
                  : side === 'manager'
                    ? 'Start this day'
                    : 'See the till figures and ask the branch to declare it'
              }
              className="border-t cursor-pointer hover:bg-green-50"
            >
              <td className="p-2 whitespace-nowrap">
                {showDay(r.businessDay)}
              </td>
              <td className="p-2">{r.branch.name}</td>
              <td className="p-2">
                {opening === key ? (
                  'Opening…'
                ) : (
                  <StatusChip status={r.status} />
                )}
              </td>
              <td className="p-2 text-right">{money(r.expected)}</td>
              <td className="p-2 text-right">
                {r.deductions ? `- ${money(r.deductions)}` : '-'}
              </td>
              <td className="p-2 text-right font-semibold">
                {money(r.toBank)}
              </td>
              <td className="p-2 text-right">
                {r.banked === null ? '-' : money(r.banked)}
              </td>
              <td
                className={`p-2 text-right whitespace-nowrap ${r.variance && Math.abs(r.variance) >= 0.01 ? 'text-red-600 font-semibold' : ''}`}
              >
                {r.variance === null ? '-' : money(r.variance)}
              </td>
              <td className="p-2 text-center">{r.proofs || '-'}</td>
              <td className="p-2 whitespace-nowrap">
                {r.waitingOn === 'manager'
                  ? 'Manager'
                  : r.waitingOn === 'finance'
                    ? 'Finance'
                    : '-'}
              </td>
              <td className="p-2 whitespace-nowrap text-xs text-gray-600">
                {r.lastActivity
                  ? `${r.lastActivity.side === 'finance' ? 'Finance' : 'Manager'} · ${showTime(r.lastActivity.at)}`
                  : '-'}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

export default ReconcilliationsTable;
