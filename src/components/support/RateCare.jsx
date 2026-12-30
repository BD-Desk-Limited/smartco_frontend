'use client';

/*
  "How did we do?" on a closed complaint in the Chatbox: 1 to 5 stars and a short comment, once, for
  7 days (Backend internals/utilities/caseRating.js). After rating it shows what was given.
    rating   { canRate, until, stars, comment } from the conversation
    onRate(stars, comment) -> the API's answer ({ data: { rating } } | { error })
*/
import React, { useState } from 'react';

const LABELS = ['Very poor', 'Poor', 'Okay', 'Good', 'Excellent'];

const Stars = ({ value }) => (
  <span aria-label={`${value} of 5 stars`} className="text-lg leading-none">
    {[1, 2, 3, 4, 5].map((n) => (
      <span
        key={n}
        aria-hidden="true"
        className={n <= value ? 'text-amber-400' : 'text-gray-300'}
      >
        ★
      </span>
    ))}
  </span>
);

const RateCare = ({ rating, onRate }) => {
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  const given = done || (rating?.stars ? rating : null);
  if (given)
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-snug">
        <p className="font-semibold">Thank you for rating us</p>
        <div className="mt-2 flex items-center gap-2">
          <Stars value={given.stars} />
          <span className="text-xs text-gray-shadow4">
            {LABELS[given.stars - 1]}
          </span>
        </div>
        {given.comment && (
          <p className="mt-2 whitespace-pre-wrap text-xs text-gray-shadow4">
            “{given.comment}”
          </p>
        )}
      </div>
    );
  if (!rating?.canRate) return null;

  const save = async (e) => {
    e.preventDefault();
    if (!stars || saving) return;
    setSaving(true);
    setError('');
    const r = await onRate(stars, comment.trim());
    setSaving(false);
    if (r.error) return setError(r.error);
    setDone(r.data.rating);
  };

  const shown = hover || stars;
  return (
    <form
      onSubmit={save}
      className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-snug"
    >
      <p className="font-semibold">How did SmartCo care do?</p>
      <p className="mt-1 text-xs text-gray-shadow4">
        Rate it once, until{' '}
        {new Date(rating.until).toLocaleDateString(undefined, {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        })}
        .
      </p>
      <div
        role="radiogroup"
        aria-label="Stars"
        className="mt-3 flex items-center gap-1"
        onMouseLeave={() => setHover(0)}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={stars === n}
            aria-label={`${n} star${n === 1 ? '' : 's'}: ${LABELS[n - 1]}`}
            onClick={() => setStars(n)}
            onMouseEnter={() => setHover(n)}
            className={`text-3xl leading-none ${
              n <= shown ? 'text-amber-400' : 'text-gray-300'
            }`}
          >
            ★
          </button>
        ))}
        {shown > 0 && (
          <span className="ml-2 text-xs text-gray-shadow4">
            {LABELS[shown - 1]}
          </span>
        )}
      </div>
      {stars > 0 && (
        <>
          <textarea
            rows={2}
            maxLength={500}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Anything to add? (optional)"
            aria-label="Comment"
            className="mt-3 w-full resize-none rounded-xl border border-gray-border bg-white px-3 py-2 text-sm leading-snug outline-none focus:border-brand-blue"
          />
          {error && (
            <p role="alert" className="mt-1 text-xs leading-snug text-error">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="mt-2 h-10 rounded-full bg-brand-blue px-5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? '…' : 'Send rating'}
          </button>
        </>
      )}
    </form>
  );
};

export default RateCare;
