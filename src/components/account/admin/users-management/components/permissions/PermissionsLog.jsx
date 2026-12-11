'use client';
import React, { useCallback, useEffect, useState } from 'react';
import Spinner from '@/components/account/common/Spinner';
import { fetchPermissionsLogService } from '@/services/usersServices';
import { actionText, formatTime, VIA } from './permissionText';

// every permission change, newest first; filter by the person changed or the person who changed it
const PermissionsLog = ({ people }) => {
  const [filter, setFilter] = useState({ user: '', by: '' });
  const [items, setItems] = useState([]);
  const [next, setNext] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(null); // the filter the list shows

  const show = useCallback((data, failed, older) => {
    setLoading(false);
    if (failed) return setError(failed);
    setError(null);
    setItems((old) => (older ? [...old, ...data.items] : data.items));
    setNext(data.more ? data.next : null);
  }, []);

  // the first page, again whenever the filter changes
  useEffect(() => {
    let current = true;
    fetchPermissionsLogService(filter).then(({ data, error: failed }) => {
      if (!current) return;
      show(data, failed, false);
      setLoaded(filter);
    });
    return () => {
      current = false;
    };
  }, [filter, show]);

  const changeFilter = (field, value) => {
    setLoading(true);
    setFilter((f) => ({ ...f, [field]: value }));
  };

  const older = async () => {
    setLoading(true);
    const { data, error: failed } = await fetchPermissionsLogService({
      ...loaded,
      before: next,
    });
    show(data, failed, true);
  };

  const select =
    'h-9 rounded-md border border-gray-border px-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {[
          ['user', 'Changes to'],
          ['by', 'Changes by'],
        ].map(([field, text]) => (
          <label
            key={field}
            className="flex flex-col gap-1 text-xs text-text-gray"
          >
            {text}
            <select
              value={filter[field]}
              onChange={(e) => changeFilter(field, e.target.value)}
              className={select}
            >
              <option value="">Anyone</option>
              {people.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.fullName}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {!loading && items.length === 0 && !error ? (
        <p className="text-sm text-text-gray py-6 text-center">
          No changes yet. Every change from now on is listed here.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-gray-border border border-gray-border rounded-lg text-sm">
          {items.map((i) => (
            <li key={i._id} className="px-3 py-2 flex flex-col">
              <span>
                <span className="font-medium">
                  {i.by?.fullName || 'Someone'}
                </span>{' '}
                {actionText(i)}
              </span>
              <span className="text-xs text-text-gray">
                {formatTime(i.at)} · {VIA[i.via] || i.via}
                {i.note ? ` · ${i.note}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}

      {loading ? (
        <div className="flex justify-center py-4">
          <Spinner />
        </div>
      ) : (
        next && (
          <button
            type="button"
            onClick={older}
            className="self-center text-sm text-brand-blue hover:underline"
          >
            Show older
          </button>
        )
      )}
    </div>
  );
};

export default PermissionsLog;
