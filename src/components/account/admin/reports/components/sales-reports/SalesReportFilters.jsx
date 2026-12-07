import React, { useState } from 'react';
import {
  FaDownload,
  FaExchangeAlt,
  FaFilter,
  FaLock,
  FaTimes,
} from 'react-icons/fa';
import { usePlan } from '@/utilities/planFeatures';
import { rangeLabel } from '../../reportFormat';
import DateRangeButton, { pillClass } from '../commons/DateRangeButton';
import BranchMultiSelect from '../commons/BranchMultiSelect';
import CompareModal from '../commons/CompareModal';
import BasisToggles from '../commons/BasisToggles';
import ReportFilterPanel, {
  activeFilterCount,
} from '../commons/ReportFilterPanel';
import ShiftFilter, { withShifts } from '../commons/ShiftFilter';

// Period, branches, compare and export controls above every sales report tab.
const SalesReportFilters = ({
  filters,
  setFilters,
  branches = [],
  onExport,
  canExport,
  filterPanel = null, // the panel sections the active tab uses (null: no Filters button)
  toggles = [], // the Gross/Net and discount switches the active tab uses ('tax', 'discounts')
}) => {
  const [comparing, setComparing] = useState(false);
  // comparing periods is a plan feature (report_compare); while the plan loads it is offered
  const plan = usePlan();
  const canCompare = !plan.name || plan.has('report_compare');
  const [filtering, setFiltering] = useState(false);
  const filterCount = filterPanel ? activeFilterCount(filters, filterPanel) : 0;
  const period = { from: filters.from, to: filters.to };
  // the Shift filter (Pro: shifts), on the tabs with the Filters panel. Shifts belong to a period
  // and branches: changing either starts again from all shifts.
  const canFilterShifts = Boolean(filterPanel) && plan.has('shifts');
  const dropShifts = (prev) =>
    prev.exclude?.shifts ? withShifts(prev.exclude, null) : prev.exclude;

  return (
    <div className="flex flex-row flex-wrap bg-background-1 p-2 w-full items-center justify-end gap-2">
      <BasisToggles
        toggles={toggles}
        filters={filters}
        setFilters={setFilters}
      />

      <DateRangeButton
        value={period}
        onChange={(range) =>
          setFilters((prev) => ({
            ...prev,
            ...range,
            exclude: dropShifts(prev),
          }))
        }
      />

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

      {filters.compare ? (
        // comparison on: shows what it is compared with; click to change, x to stop
        <div
          className={`${pillClass} bg-green-shadow9 border-brand-green pr-1`}
        >
          <button
            type="button"
            onClick={() => setComparing(true)}
            className="flex items-center gap-2"
            title="Change the comparison"
          >
            <FaExchangeAlt />
            vs {rangeLabel(filters.compare.from, filters.compare.to)}
          </button>
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, compare: null }))}
            aria-label="Stop comparing"
            className="p-1.5 rounded hover:bg-white"
          >
            <FaTimes className="text-xs" />
          </button>
        </div>
      ) : canCompare ? (
        <button
          type="button"
          onClick={() => setComparing(true)}
          className={pillClass}
        >
          <FaExchangeAlt />
          Compare
        </button>
      ) : (
        <span
          className={`${pillClass} opacity-60 cursor-not-allowed`}
          title={`Comparing periods comes with the ${plan.needs('report_compare') || 'Pro'} plan and above`}
        >
          <FaLock className="text-[10px]" />
          Compare
        </span>
      )}

      {filterPanel && (
        <button
          type="button"
          onClick={() => setFiltering(true)}
          className={`${pillClass} ${filterCount ? 'bg-green-shadow9 border-brand-green' : ''}`}
        >
          <FaFilter />
          Filters
          {filterCount > 0 && (
            <span className="rounded-full bg-brand-green text-white text-xs px-1.5 leading-5">
              {filterCount}
            </span>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={onExport}
        disabled={!canExport}
        className={`${pillClass} text-text-black disabled:opacity-50`}
      >
        <FaDownload />
        Export
      </button>

      {filtering && (
        <ReportFilterPanel
          filters={filters}
          sections={filterPanel}
          onClose={() => setFiltering(false)}
          onApply={(next) => {
            setFilters((prev) => ({ ...prev, ...next }));
            setFiltering(false);
          }}
        />
      )}

      {comparing && (
        <CompareModal
          period={period}
          compare={filters.compare}
          onClose={() => setComparing(false)}
          onRemove={() => {
            setFilters((prev) => ({ ...prev, compare: null }));
            setComparing(false);
          }}
          onApply={({ period: next, compare }) => {
            setFilters((prev) => ({ ...prev, ...next, compare }));
            setComparing(false);
          }}
        />
      )}
    </div>
  );
};

export default SalesReportFilters;
