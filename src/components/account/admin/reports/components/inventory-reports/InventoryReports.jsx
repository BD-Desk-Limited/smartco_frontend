'use client';
import React, { useCallback, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { FaBoxes, FaDownload, FaTools } from 'react-icons/fa';
import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '../../../shell/SubHeader';
import SideBar from '../../../shell/SideBar';
import ExportContent from '@/components/account/common/ExportContent';
import PageDescription from '@/components/account/common/PageDescription';
import { reportsSubmenus } from '../commons/REPORTS_SUBMENUS';
import DateRangeButton, {
  pillClass,
  presetRange,
} from '../commons/DateRangeButton';
import BranchMultiSelect from '../commons/BranchMultiSelect';
import { INVENTORY_REPORT_NAVS_MAP } from './INVENTORY_REPORT_NAVS';

/*
  Reports > Inventory Reports: one report per tab, sharing the period and branches.
  The period is what usage figures are worked out over (stock itself is always as it is now), so it
  starts on the last 30 days. ?branch=<id> (from a low-stock notification) starts on that branch;
  ?tab=<name> on that tab.
*/
const isId = (v) => /^[0-9a-fA-F]{24}$/.test(String(v || ''));

// side: 'admin' (admin pages, with the admin header) | 'manager' (inside the manager's frame,
// which has its own header; every report covers only the manager's branches, on the server)
const InventoryReports = ({ pageDescription, side = 'admin' }) => {
  const searchParams = useSearchParams();
  const [openSidebar, setOpenSidebar] = useState(false);
  const [selectedNav, setSelectedNav] = useState(() => {
    if (isId(searchParams.get('conversion'))) return 'material-conversions';
    if (isId(searchParams.get('waste'))) return 'waste-and-losses';
    const tab = searchParams.get('tab');
    return INVENTORY_REPORT_NAVS_MAP.some((n) => n.name === tab)
      ? tab
      : INVENTORY_REPORT_NAVS_MAP[0].name;
  });
  const [filters, setFilters] = useState(() => {
    const branch = searchParams.get('branch');
    return {
      ...presetRange('last-30'),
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

  const activeNav =
    INVENTORY_REPORT_NAVS_MAP.find((n) => n.name === selectedNav) ||
    INVENTORY_REPORT_NAVS_MAP[0];
  const ActiveReport = activeNav.component;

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
        FirstComponents={<FaBoxes className="mx-1 text-text-gray" />}
        title={`Reports · ${activeNav.label}`}
      />
      <div className="flex flex-col md:flex-row gap-0 w-full h-full relative">
        <div className="min-w-fit md:absolute md:left-0 md:top-0 md:z-50">
          <SideBar
            selectedSubMenu="inventory-reports"
            sideBarSubmenus={reportsSubmenus(side)}
            isOpen={openSidebar}
            setIsOpen={setOpenSidebar}
          />
        </div>
        <div className="flex flex-col relative h-full w-full min-w-0">
          <div className="bg-text-white shadow-md min-w-0 md:sticky md:top-14 z-[40]">
            <div className="flex flex-row flex-wrap bg-background-1 p-2 w-full items-center justify-end gap-2">
              <DateRangeButton
                value={{ from: filters.from, to: filters.to }}
                onChange={(range) =>
                  setFilters((prev) => ({ ...prev, ...range }))
                }
              />
              <BranchMultiSelect
                branches={branches}
                value={filters.branchIds}
                onChange={(branchIds) =>
                  setFilters((prev) => ({ ...prev, branchIds }))
                }
              />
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
              aria-label="Inventory reports"
              className="bg-white rounded-xl px-2 md:px-4 py-2 md:py-3 flex flex-row flex-nowrap md:flex-wrap justify-start md:justify-center gap-x-2 gap-y-1 overflow-x-auto no-scrollbar"
            >
              {INVENTORY_REPORT_NAVS_MAP.map((nav) => (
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
                  {nav.label}
                </button>
              ))}
            </nav>
          </div>

          {ActiveReport ? (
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

export default InventoryReports;
