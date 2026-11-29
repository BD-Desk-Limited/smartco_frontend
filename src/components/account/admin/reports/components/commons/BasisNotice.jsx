import React from 'react';

/*
  One line under the report toolbar saying what the figures are, so a switch is never misread:
    "Gross, including ₦12,000 of tax · Before discounts: includes ₦8,500 given as cash discount
     (% offers ₦6,000 · fixed-amount offers ₦2,500)"
  basis: { tax, discounts } as the server used it. tax / discounts: amounts when known.
  discounts: a number, or { total, percent, fixed, other }. showDiscounts: false for tabs without
  that switch (Sales by Product).
*/
const BasisNotice = ({
  basis,
  tax = null,
  discounts = null,
  money,
  showDiscounts = true,
  taxNote,
}) => {
  if (!basis) return null;
  const gross = basis.tax !== 'net';
  const d = typeof discounts === 'number' ? { total: discounts } : discounts;
  const parts = d
    ? [
        d.percent > 0 && `% offers ${money(d.percent)}`,
        d.fixed > 0 && `fixed-amount offers ${money(d.fixed)}`,
        d.other > 0 && `other ${money(d.other)}`,
      ].filter(Boolean)
    : [];
  const split =
    parts.length > 1 || (parts.length === 1 && !parts[0].startsWith('other'))
      ? ` (${parts.join(' · ')})`
      : '';

  return (
    <p className="mx-3 sm:mx-5 mt-3 rounded-lg border border-gray-border bg-gray-shadow10 px-3 py-2 text-xs text-text-black leading-snug">
      <span className="font-semibold">{gross ? 'Gross' : 'Net'}</span>
      {taxNote
        ? `: ${taxNote}`
        : gross
          ? `, including${tax !== null ? ` ${money(tax)} of` : ''} tax`
          : `, excluding${tax !== null ? ` ${money(tax)} of` : ''} tax`}
      {showDiscounts && d && (
        <>
          {' · '}
          <span className="font-semibold">
            {basis.discounts === 'exclude'
              ? 'After discounts'
              : 'Before discounts'}
          </span>
          {d.total > 0
            ? basis.discounts === 'exclude'
              ? `: excludes ${money(d.total)} of cash discounts${split}`
              : `: includes ${money(d.total)} given as cash discount${split}`
            : ': no cash discounts in this period'}
        </>
      )}
    </p>
  );
};

export default BasisNotice;
