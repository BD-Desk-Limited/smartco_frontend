'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { FaChevronLeft, FaClipboardCheck, FaTrashAlt } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import StockTakeCount from '@/components/account/common/stock-take/StockTakeCount';
import {
  StatusChip,
  UnreadBadge,
} from '@/components/account/common/stock-take/StaffSheets';
import {
  fetchOpenStockTakeService,
  removeSheetService,
  startSheetService,
} from '@/services/stockTakeServices';
import { useConfirm } from '@/components/account/common/ConfirmModal';

/*
  Sales point > Stock > Count stock: when a stock take is open at this branch, staff count what is
  in use at a work station (WIP), and the stores too if the stock take allows it. Each count goes
  to a branch manager, who approves it or sends it back with a note; their counts and any notes
  show here, with how many messages are unread. A count with nothing on it can be removed. The work
  station last counted on this device is offered first.
  It starts at the top of the content area (self-start), so its top is never pushed out of reach;
  the count screen's sticky scan bar sits below the sales point's search bar and menus (onBack).
*/
const LAST_AREA = 'smartco:salespoint:countArea';
const remembered = () => {
  try {
    return localStorage.getItem(LAST_AREA);
  } catch {
    return null;
  }
};

const SalesPointStockCount = ({
  workBranch,
  setActiveMenuItem,
  mode,
  lightThemeStyle,
  darkThemeStyle,
}) => {
  const [askConfirm, confirmModal] = useConfirm();
  const branch = workBranch?._id ? String(workBranch._id) : null;
  const [result, setResult] = useState({
    key: null,
    data: undefined,
    error: null,
  });
  const [version, setVersion] = useState(0);
  const [openSheet, setOpenSheet] = useState(null);
  const [busy, setBusy] = useState(null);
  const [problem, setProblem] = useState(null);
  const dark = mode !== 'light';
  const key = `${branch}:${version}`;

  useEffect(() => {
    if (!branch) return undefined;
    let live = true;
    fetchOpenStockTakeService(branch).then((r) => {
      if (live) {
        setResult({
          key: `${branch}:${version}`,
          data: r.data ?? null,
          error: r.error || null,
        });
      }
    });
    return () => {
      live = false;
    };
  }, [branch, version]);

  const start = useCallback(async (take, area) => {
    setBusy(area._id);
    setProblem(null);
    const r = await startSheetService(take._id, area._id);
    setBusy(null);
    if (r.error) {
      setProblem(r.error);
      return;
    }
    try {
      localStorage.setItem(LAST_AREA, area._id);
    } catch {
      // not kept: offered in the usual order next time
    }
    setOpenSheet({ take: take._id, sheet: r.data._id });
  }, []);

  const remove = async (take, sheet) => {
    if (
      !(await askConfirm(
        `Remove your count of ${sheet.area?.name || 'this area'}?`
      ))
    )
      return;
    setBusy(sheet._id);
    setProblem(null);
    const r = await removeSheetService(take._id, sheet._id);
    setBusy(null);
    if (r.error) setProblem(r.error);
    else setVersion((v) => v + 1);
  };

  if (openSheet) {
    return (
      <div className="w-full self-start bg-background-1 text-text-black rounded-md">
        <StockTakeCount
          id={openSheet.take}
          sheetId={openSheet.sheet}
          onBack={() => {
            setOpenSheet(null);
            setVersion((v) => v + 1);
          }}
        />
      </div>
    );
  }

  const data = result.data;
  const last = remembered();
  const areas = data
    ? [...data.areas].sort((a, b) => (b._id === last) - (a._id === last))
    : [];

  return (
    <div
      className={`w-full self-start max-w-3xl mx-auto p-4 flex flex-col gap-4 ${dark ? darkThemeStyle : lightThemeStyle}`}
    >
      {confirmModal}
      {/* at a production station there is no till to go back to (no setActiveMenuItem) */}
      {setActiveMenuItem && (
        <button
          type="button"
          onClick={() => setActiveMenuItem('sales-items')}
          className="self-start flex items-center gap-2 text-sm underline"
        >
          <FaChevronLeft /> Back to sales
        </button>
      )}
      <div>
        <h1 className="text-lg font-semibold flex items-center gap-2">
          <FaClipboardCheck /> Count stock
        </h1>
        <p className="text-sm opacity-70">
          Count what is at your work station when a stock take is on. A manager
          approves your count or sends it back with a note.
        </p>
      </div>

      {!branch ? (
        <p className="text-sm text-error">Choose your branch first.</p>
      ) : result.key !== key && data === undefined ? (
        <Spinner />
      ) : result.error ? (
        <p className="text-sm text-error">{result.error}</p>
      ) : !data ? (
        <p className="text-sm opacity-80">
          No stock take is on at {workBranch?.name || 'this branch'} right now.
        </p>
      ) : (
        <>
          <p className="text-sm">
            Stock take{' '}
            <span className="font-semibold">{data.stockTake.number}</span>
            {data.stockTake.status !== 'counting'
              ? ' has finished counting. You can still amend a count sent back to you.'
              : ' is on.'}
          </p>

          {data.stockTake.status === 'counting' && (
            <section className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold">What will you count?</h2>
              {areas.length === 0 ? (
                <p className="text-sm opacity-80">
                  There is nothing for you to count here. Ask a manager to set
                  up the work stations.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {areas.map((a) => (
                    <button
                      key={a._id}
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => start(data.stockTake, a)}
                      className="h-12 px-4 rounded-md bg-brand-green text-white text-sm disabled:opacity-50"
                    >
                      {busy === a._id ? 'Opening…' : `Count ${a.name}`}
                      <span className="block text-[11px] opacity-80">
                        {a.kind === 'station'
                          ? 'what is in use'
                          : 'the store (bulk)'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
          {problem && <p className="text-sm text-error">{problem}</p>}

          {data.sheets.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold">Your counts</h2>
              <ul
                className={`flex flex-col divide-y ${dark ? 'divide-gray-700' : 'divide-gray-border'}`}
              >
                {data.sheets.map((s) => {
                  const sentBack = [...s.trail]
                    .reverse()
                    .find((t) => t.action === 'sent back');
                  return (
                    <li key={s._id} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenSheet({
                            take: data.stockTake._id,
                            sheet: s._id,
                          })
                        }
                        className="flex-1 min-w-0 py-2 flex flex-col gap-1 text-left text-sm"
                      >
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium">
                            {s.area?.name} · {s.materials} material
                            {s.materials === 1 ? '' : 's'}
                          </span>
                          <span className="flex items-center gap-2">
                            <UnreadBadge count={s.unread} />
                            <StatusChip status={s.status} />
                          </span>
                        </span>
                        {s.status === 'sent_back' && sentBack?.note && (
                          <span className="text-xs text-red-500">
                            {sentBack.by?.name || 'A manager'}: {sentBack.note}
                          </span>
                        )}
                      </button>
                      {s.canEdit && s.figures === 0 && (
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => remove(data.stockTake, s)}
                          aria-label={`Remove your empty count of ${s.area?.name || 'this area'}`}
                          title="Remove this empty count"
                          className="h-9 w-9 shrink-0 rounded-md border border-red-300 text-red-500 flex items-center justify-center disabled:opacity-50"
                        >
                          <FaTrashAlt />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default SalesPointStockCount;
