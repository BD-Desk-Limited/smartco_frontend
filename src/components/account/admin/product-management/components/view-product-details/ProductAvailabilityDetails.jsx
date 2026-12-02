import React from 'react';
import { FaEyeSlash, FaSearch } from 'react-icons/fa';

/*
  Where the product is sold. Branches can be searched and filtered; ticking some brings up a bar to
  make it available or not there, and "All branches" does the same everywhere. The actions open the
  page's confirmation (setProductAvailabilityAction + setOpenUpdateProductAvailabilityModal).
*/
const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'available', label: 'Sold here' },
  { key: 'unavailable', label: 'Not sold' },
];

const ProductAvailabilityDetails = ({
  branches,
  selectedBranches,
  setSelectedBranches,
  branchesAvailabilityStatus,
  branchesWithAvailability,
  setProductAvailabilityAction,
  setOpenUpdateProductAvailabilityModal,
  productIsDisabled,
  onActivate,
  allBranchesActions = true, // "All branches" (sell / stop everywhere): admins only
}) => {
  const [search, setSearch] = React.useState('');
  const [filter, setFilter] = React.useState('all');

  const available = React.useMemo(() => {
    const set = new Set();
    (branchesAvailabilityStatus || []).forEach((item) => {
      if (item?.madeAvailable) set.add(item.branch?._id);
    });
    return set;
  }, [branchesAvailabilityStatus]);

  const list = React.useMemo(() => {
    const term = search.trim().toLowerCase();
    return (branches || [])
      .filter((b) => (b?.name || '').toLowerCase().includes(term))
      .filter((b) =>
        filter === 'available'
          ? available.has(b._id)
          : filter === 'unavailable'
            ? !available.has(b._id)
            : true
      );
  }, [branches, search, filter, available]);

  const total = (branches || []).length;
  const soldIn = branchesWithAvailability?.length || 0;

  const toggle = (id) =>
    setSelectedBranches(
      selectedBranches.includes(id)
        ? selectedBranches.filter((x) => x !== id)
        : [...selectedBranches, id]
    );
  const allShownSelected =
    list.length > 0 && list.every((b) => selectedBranches.includes(b._id));
  const toggleShown = () =>
    setSelectedBranches(
      allShownSelected
        ? selectedBranches.filter((id) => !list.some((b) => b._id === id))
        : [...new Set([...selectedBranches, ...list.map((b) => b._id)])]
    );

  const ask = (count, type) => {
    setProductAvailabilityAction({
      type,
      text:
        type === 'makeAvailable'
          ? 'Make the product available'
          : 'Stop selling the product',
      count,
    });
    setOpenUpdateProductAvailabilityModal(true);
  };

  return (
    <section
      id="availability"
      className="scroll-mt-28 rounded-xl border border-gray-border bg-white p-4 flex flex-col gap-3 text-text-black"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">Branches</h2>
        <span className="text-sm text-text-gray">
          Sold in {soldIn} of {total}
        </span>
      </div>

      {productIsDisabled ? (
        <div className="rounded-lg bg-gray-shadow10 p-4 flex flex-col items-center text-center gap-2">
          <FaEyeSlash className="text-text-gray text-xl" />
          <p className="text-sm">
            This product is deactivated, so no branch can sell it. Activate it
            to choose where it is sold.
          </p>
          {onActivate && (
            <button
              type="button"
              onClick={onActivate}
              className="h-10 px-4 rounded-lg bg-brand-green text-white hover:opacity-90"
            >
              Activate
            </button>
          )}
        </div>
      ) : (
        <>
          {/* every branch at once */}
          {allBranchesActions && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-text-gray">All branches:</span>
              <button
                type="button"
                onClick={() => ask('all', 'makeAvailable')}
                className="h-9 px-3 rounded-md border border-brand-blue text-brand-blue hover:bg-brand-blue hover:text-white"
              >
                Sell everywhere
              </button>
              <button
                type="button"
                onClick={() => ask('all', 'makeUnavailable')}
                className="h-9 px-3 rounded-md border border-gray-border text-text-gray hover:bg-gray-shadow10"
              >
                Stop everywhere
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 h-10 rounded-lg border border-gray-border px-3 focus-within:border-brand-blue">
            <FaSearch className="text-text-gray shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search branches"
              className="w-full bg-transparent outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Show">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                aria-pressed={filter === f.key}
                className={`px-3 py-1.5 rounded-full text-sm border ${
                  filter === f.key
                    ? 'bg-brand-blue text-white border-brand-blue'
                    : 'border-gray-border text-text-gray hover:bg-gray-shadow10'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-gray-border">
            {list.length > 0 && (
              <label className="flex items-center gap-3 px-3 py-2 border-b border-gray-border text-xs text-text-gray cursor-pointer">
                <input
                  type="checkbox"
                  checked={allShownSelected}
                  onChange={toggleShown}
                  className="h-4 w-4 accent-brand-blue"
                />
                Select all shown
              </label>
            )}
            <ul className="max-h-[50vh] lg:max-h-[45vh] overflow-y-auto divide-y divide-gray-border">
              {list.map((b) => {
                const sold = available.has(b._id);
                return (
                  <li key={b._id}>
                    <label className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-gray-shadow10">
                      <input
                        type="checkbox"
                        checked={selectedBranches.includes(b._id)}
                        onChange={() => toggle(b._id)}
                        className="h-4 w-4 accent-brand-blue shrink-0"
                      />
                      <span className="flex-1 min-w-0 text-sm truncate">
                        {b.name}
                      </span>
                      <span
                        className={`text-xs rounded-full px-2 py-0.5 whitespace-nowrap ${
                          sold
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-shadow10 text-text-gray'
                        }`}
                      >
                        {sold ? 'Sold here' : 'Not sold here'}
                      </span>
                    </label>
                  </li>
                );
              })}
              {list.length === 0 && (
                <li className="px-3 py-8 text-center text-sm text-text-gray">
                  {filter === 'available'
                    ? 'It is not sold in any branch yet.'
                    : filter === 'unavailable'
                      ? 'It is sold in every branch.'
                      : 'No branch matches.'}
                </li>
              )}
            </ul>
          </div>

          {/* the selected branches */}
          {selectedBranches.length > 0 && (
            <div className="sticky bottom-0 rounded-lg bg-white border border-brand-blue shadow-md p-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm">
                {selectedBranches.length} selected
                <button
                  type="button"
                  onClick={() => setSelectedBranches([])}
                  className="ml-2 text-xs text-text-gray hover:underline"
                >
                  clear
                </button>
              </span>
              <span className="flex gap-2">
                <button
                  type="button"
                  onClick={() => ask(selectedBranches.length, 'makeAvailable')}
                  className="h-9 px-3 rounded-md bg-brand-blue text-white hover:bg-blue-shadow1 text-sm"
                >
                  Sell here
                </button>
                <button
                  type="button"
                  onClick={() =>
                    ask(selectedBranches.length, 'makeUnavailable')
                  }
                  className="h-9 px-3 rounded-md border border-gray-border text-text-gray hover:bg-gray-shadow10 text-sm"
                >
                  Stop selling
                </button>
              </span>
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default ProductAvailabilityDetails;
