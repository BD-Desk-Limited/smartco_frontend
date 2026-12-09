import React from 'react';
import Image from 'next/image';
import { FaMedal } from 'react-icons/fa';

// gold, silver, bronze for the top three
export const MEDAL_COLORS = ['#E5A800', '#9AA3AD', '#C0702F'];

export const RankBadge = ({ rank }) =>
  rank <= 3 ? (
    <FaMedal
      className="text-lg shrink-0"
      style={{ color: MEDAL_COLORS[rank - 1] }}
      title={`${rank === 1 ? '1st' : rank === 2 ? '2nd' : '3rd'} place`}
    />
  ) : (
    <span className="text-xs font-semibold text-text-gray">
      {rank}
      {rank % 10 === 1 && rank !== 11
        ? 'st'
        : rank % 10 === 2 && rank !== 12
          ? 'nd'
          : rank % 10 === 3 && rank !== 13
            ? 'rd'
            : 'th'}
    </span>
  );

/*
  "Top products by revenue / quantity": the best sellers as cards in a row that scrolls sideways.
  products: already ranked; metric: { key, label }.
*/
const ProductRanking = ({
  title,
  products,
  metric,
  money,
  limit = 10,
  accent,
}) => {
  const top = products.filter((p) => p[metric.key] > 0).slice(0, limit);
  return (
    <div className="flex flex-col gap-2 min-w-0">
      <p
        className="text-sm font-semibold"
        style={accent ? { color: accent } : undefined}
      >
        {title}
      </p>
      {top.length === 0 ? (
        <p className="text-sm text-text-gray">Nothing sold.</p>
      ) : (
        <ol className="flex gap-2 overflow-x-auto pb-1 snap-x">
          {top.map((p, i) => (
            <li
              key={p._id}
              className="snap-start shrink-0 w-32 rounded-xl border border-gray-border bg-white p-2 flex flex-col items-center text-center gap-1"
            >
              <RankBadge rank={i + 1} />
              <span className="h-10 w-10 rounded-lg bg-gray-shadow10 overflow-hidden flex items-center justify-center">
                {p.imageURL ? (
                  <Image
                    src={p.imageURL}
                    alt=""
                    width={40}
                    height={40}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Image
                    src="/assets/shopping-bag.png"
                    alt=""
                    width={18}
                    height={18}
                  />
                )}
              </span>
              <span className="text-sm font-semibold leading-tight line-clamp-2 break-words">
                {p.name}
              </span>
              <span className="text-xs text-text-gray">{money(p.revenue)}</span>
              <span className="text-xs text-text-gray">
                {Number(p.quantity).toLocaleString('en')} unit
                {p.quantity === 1 ? '' : 's'}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};

export default ProductRanking;
