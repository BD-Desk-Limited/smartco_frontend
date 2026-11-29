import React from 'react';

/*
  Which figure the sales reports show, as two switches in the toolbar (tabs list theirs in `toggles`):
    'tax'        Gross (including tax, what customers paid) | Net (excluding all tax)
    'discounts'  Before discounts (what was sold at full price) | After discounts (the money taken)
*/
const SWITCHES = {
  tax: {
    field: 'taxBasis',
    label: 'Tax',
    options: [
      {
        value: 'gross',
        label: 'Gross',
        hint: 'Including tax: what customers paid',
      },
      { value: 'net', label: 'Net', hint: 'Excluding all tax' },
    ],
  },
  discounts: {
    field: 'discounts',
    label: 'Cash discounts',
    options: [
      {
        value: 'include',
        label: 'Before discounts',
        hint: 'Sales at full price: cash discounts added back',
      },
      {
        value: 'exclude',
        label: 'After discounts',
        hint: 'Cash discounts taken off: the money actually taken',
      },
    ],
  },
};

const BasisToggles = ({ toggles = [], filters, setFilters }) => (
  <>
    {toggles
      .filter((key) => SWITCHES[key])
      .map((key) => {
        const s = SWITCHES[key];
        return (
          <div
            key={key}
            role="group"
            aria-label={s.label}
            className="h-9 flex rounded-md border border-gray-border bg-white p-0.5"
          >
            {s.options.map((o) => {
              const on = (filters[s.field] || s.options[0].value) === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  title={o.hint}
                  aria-pressed={on}
                  onClick={() =>
                    setFilters((prev) => ({ ...prev, [s.field]: o.value }))
                  }
                  className={`px-2.5 rounded text-sm font-semibold whitespace-nowrap ${
                    on
                      ? 'bg-brand-green text-white'
                      : 'text-text-gray hover:bg-gray-shadow10'
                  }`}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        );
      })}
  </>
);

export default BasisToggles;
