'use client';
import React, { useCallback, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { FaBoxes, FaDownload, FaLock, FaTools } from 'react-icons/fa';
import UpgradeHint from '@/components/account/common/UpgradeHint';
import { usePlan, visibleNavsByPlanType } from '@/utilities/planFeatures';
import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '../../../shell/SubHeader';
import SideBar from '../../../shell/SideBar';
import ExportContent from '@/components/account/common/ExportContent';
import PageDescription from '@/components/account/common/PageDescription';
import { reportsSubmenus } from './REPORTS_SUBMENUS';
import DateRangeButton, { pillClass, presetRange } from './DateRangeButton';
import BranchMultiSelect from './BranchMultiSelect';
import BasisToggles from './BasisToggles';
import ShiftFilter, { withShifts } from './ShiftFilter';
import { INVENTORY_REPORT_NAVS_MAP } from '../inventory-reports/INVENTORY_REPORT_NAVS';

/*
  Reports > Inventory Reports: one report per tab, sharing the period and branches.
  The period is what usage figures are worked out over (stock itself is always as it is now), so it
  starts on the last 30 days. ?branch=<id> (from a low-stock notification) starts on that branch;
  ?tab=<name> on that tab.
*/
const isId = (v) => /^[0-9a-fA-F]{24}$/.test(String(v || ''));

// side: 'admin' (admin pages, with the admin header) | 'manager' (inside the manager's frame,
// which has its own header; every report covers only the manager's branches, on the server)
// navs / submenu / Icon / groupLabel: another group of reports on the same screen (Profit Reports);
// a tab's `noPeriod`: it has no period of its own (Margin forecast: always next month).
// a tab's `toggles` (e.g. ['tax', 'discounts']) show the Gross/Net and discount switches, starting
// from initialFilters (e.g. { taxBasis: 'net' }); a tab's `shiftFilter: true` offers the Shift
// filter (Pro: shifts; kept in filters.exclude.shifts, as the sales reports)
const Reports = ({
  pageDescription,
  side = 'admin',
  navs: allNavs = INVENTORY_REPORT_NAVS_MAP,
  submenu = 'inventory-reports',
  Icon = FaBoxes,
  groupLabel = 'Inventory reports',
  initialFilters = null,
}) => {
  // tabs whose plan feature the company lacks show locked, with an upgrade hint
  const plan = usePlan();
  const navs = visibleNavsByPlanType(allNavs, plan.has);
  const searchParams = useSearchParams();
  const [openSidebar, setOpenSidebar] = useState(false);
  const [selectedNav, setSelectedNav] = useState(() => {
    if (isId(searchParams.get('conversion'))) return 'material-conversions';
    if (isId(searchParams.get('waste'))) return 'waste-and-losses';
    const tab = searchParams.get('tab');
    return navs.some((n) => n.name === tab) ? tab : navs[0].name;
  });
  const [filters, setFilters] = useState(() => {
    const branch = searchParams.get('branch');
    return {
      ...presetRange('last-30'),
      ...(initialFilters || {}),
      branchIds: isId(branch) ? [branch] : [],
    };
  });
  const [branches, setBranches] = useState([]);
  const [loaded, setLoaded] = useState(null); // { insight, export } from the active tab
  const [showExport, setShowExport] = useState(false);

  const handleLoaded = useCallback(({ branches: list, ...rest }) => {
    if (list) setBranches(list);
    setLoaded(rest);
  }, []);

  /*
    Drill-ins: a tab can open a detail (an item's stock, a conversion) and details can open each
    other, across tabs. trail keeps where each one was opened from, so Back goes back the same way.
      detail: { kind: 'stock', item: { _id, name }, itemKind: 'material' | 'product', branch }
            | { kind: 'conversion', id }
  */
  // ?conversion=<id> (e.g. "Review" on the Conversions page) opens that conversion
  const [detail, setDetail] = useState(() =>
    isId(searchParams.get('conversion'))
      ? { kind: 'conversion', id: searchParams.get('conversion') }
      : isId(searchParams.get('waste'))
        ? { kind: 'waste', id: searchParams.get('waste') }
        : null
  );
  const [trail, setTrail] = useState([]);
  const openDetail = useCallback(
    (nav, next) => {
      setTrail((t) => [...t, { nav: selectedNav, detail }]);
      setSelectedNav(nav);
      setDetail(next);
    },
    [selectedNav, detail]
  );
  const goBack = useCallback(() => {
    const last = trail[trail.length - 1];
    setTrail((t) => t.slice(0, -1));
    if (last) {
      setSelectedNav(last.nav);
      setDetail(last.detail);
    } else {
      setDetail(null);
    }
  }, [trail]);

  const activeNav = navs.find((n) => n.name === selectedNav) || navs[0];
  const ActiveReport = activeNav.component;
  // shifts belong to a period and branches: changing either starts again from all shifts
  const canFilterShifts = Boolean(activeNav.shiftFilter) && plan.has('shifts');
  const dropShifts = (prev) =>
    prev.exclude?.shifts ? withShifts(prev.exclude, null) : prev.exclude;

  return (
    <div
      className={
        side === 'manager' ? 'w-full' : 'h-full overflow-y-auto w-full'
      }
    >
      {side !== 'manager' && (
        <div className="w-full sticky top-0 z-[60]">
          <Header />
        </div>
      )}
      <SubHeader
        FirstComponents={<Icon className="mx-1 text-text-gray" />}
        title={`Reports · ${activeNav.label}`}
      />
      <div className="flex flex-col md:flex-row gap-0 w-full h-full relative">
        <div className="min-w-fit md:absolute md:left-0 md:top-0 md:z-50">
          <SideBar
            selectedSubMenu={submenu}
            sideBarSubmenus={reportsSubmenus(side)}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>
        <div className="flex flex-col relative h-full w-full min-w-0">
          <div className="bg-text-white shadow-md min-w-0 md:sticky md:top-14 z-[40]">
            <div className="flex flex-row flex-wrap bg-background-1 p-2 w-full items-center justify-end gap-2">
              <BasisToggles
                toggles={activeNav.toggles || []}
                filters={filters}
                setFilters={setFilters}
              />
              {!activeNav.noPeriod && (
                <DateRangeButton
                  value={{ from: filters.from, to: filters.to }}
                  onChange={(range) =>
                    setFilters((prev) => ({
                      ...prev,
                      ...range,
                      exclude: dropShifts(prev),
                    }))
                  }
                />
              )}
              <BranchMultiSelect
                branches={branches}
                value={filters.branchIds}
                onChange={(branchIds) =>
                  setFilters((prev) => ({
                    ...prev,
                    branchIds,
                    exclude: dropShifts(prev),
                  }))
                }
              />
              {canFilterShifts && (
                <ShiftFilter filters={filters} setFilters={setFilters} />
              )}
              <button
                type="button"
                onClick={() => setShowExport(true)}
                disabled={!loaded?.export}
                className={`${pillClass} text-text-black disabled:opacity-50`}
              >
                <FaDownload />
                Export
              </button>
            </div>

            <nav
              aria-label={groupLabel}
              className="bg-white rounded-xl px-2 md:px-4 py-2 md:py-3 flex flex-row flex-nowrap md:flex-wrap justify-start md:justify-center gap-x-2 gap-y-1 overflow-x-auto no-scrollbar"
            >
              {navs.map((nav) => (
                <button
                  key={nav.name}
                  type="button"
                  onClick={() => {
                    setSelectedNav(nav.name);
                    setLoaded(null);
                    setDetail(null);
                    setTrail([]);
                  }}
                  aria-current={nav.name === selectedNav ? 'page' : undefined}
                  className={`px-3 py-2 rounded-xl text-sm whitespace-nowrap shrink-0 transition-colors ${
                    nav.name === selectedNav
                      ? 'text-brand-green bg-green-shadow7 font-semibold'
                      : nav.ready
                        ? 'text-text-black hover:bg-gray-shadow10'
                        : 'text-text-gray hover:bg-gray-shadow10'
                  } hover:bg-green-shadow8`}
                >
                  {nav.locked && (
                    <FaLock
                      aria-label="Not on your plan"
                      className="inline mr-1 text-[10px] align-baseline"
                    />
                  )}
                  {nav.label}
                </button>
              ))}
            </nav>
          </div>

          {/* a locked tab: the upgrade hint (one waste entry, opened to approve it, still shows) */}
          {activeNav.locked && detail?.kind !== 'waste' ? (
            <div className="m-2 md:m-4">
              <UpgradeHint feature={activeNav.feature} />
            </div>
          ) : ActiveReport ? (
            <ActiveReport
              filters={filters}
              onLoaded={handleLoaded}
              detail={detail}
              openDetail={openDetail}
              goBack={goBack}
            />
          ) : (
            <div className="bg-white rounded-xl m-2 md:m-4 py-16 flex flex-col items-center gap-2 text-text-gray">
              <FaTools className="text-2xl" />
              <p className="text-sm">{activeNav.label} is coming soon.</p>
            </div>
          )}
          <PageDescription
            pageDescription={loaded?.insight || pageDescription}
          />
        </div>
      </div>

      {showExport && loaded?.export && (
        <div className="inset-0 fixed bg-black bg-opacity-60 z-[80] flex justify-center items-center">
          <ExportContent
            title={`Export ${loaded.export.title}`}
            fileName={loaded.export.fileName}
            metadata={loaded.export.metadata}
            data={loaded.export.data}
            totals={loaded.export.totals || null}
            onClose={() => setShowExport(false)}
          />
        </div>
      )}
    </div>
  );
};

export default Reports;
