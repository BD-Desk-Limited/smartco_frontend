'use client';
import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  FaCrosshairs,
  FaMapMarkerAlt,
  FaSearch,
  FaTrashAlt,
} from 'react-icons/fa';
import {
  reversePlaceService,
  searchPlacesService,
  setBranchLocationService,
} from '@/services/onlineStoreServices';

// Leaflet needs the browser: the map loads there only
const PinMap = dynamic(() => import('./PinMap'), {
  ssr: false,
  loading: () => (
    <div className="h-80 w-full animate-pulse rounded-xl bg-background-1" />
  ),
});

/*
  A branch's map pin (the Location tab): where customers find it. The customer app uses it for the
  closest branch, the store's map and directions, and (when the business chose it, on the overview's
  Home page tab) to suggest the store to customers nearby.
    find it    search the address (starts from the branch's typed address), or "Use this device's
               location" while at the branch, then drag the pin or click the map to be exact
    town       suggested from the pin; customers who don't share their location pick a town
  Admins and the branch's managers.
*/
const btn =
  'inline-flex items-center gap-2 rounded-lg border border-gray-border px-3 py-1.5 text-sm hover:bg-background-1 disabled:opacity-50';
const near = (a, b) =>
  a && b && Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.lng - b.lng) < 1e-6;

const StoreLocation = ({ branchId, data, confirm, onSaved }) => {
  const saved = data.branch.location;
  const [pin, setPin] = useState(
    saved ? { lat: saved.lat, lng: saved.lng } : null
  );
  const [city, setCity] = useState(saved?.city || '');
  const [cityTyped, setCityTyped] = useState(Boolean(saved?.city));
  const [query, setQuery] = useState(data.address || '');
  const [places, setPlaces] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null); // { error, text }
  const asked = useRef(false);

  const search = async (q = query) => {
    if (q.trim().length < 3) {
      setNote({ error: true, text: 'Type at least 3 letters of the address.' });
      return;
    }
    setBusy(true);
    setNote(null);
    const response = await searchPlacesService(q.trim());
    setBusy(false);
    if (response.error) {
      setNote({ error: true, text: response.error });
      return;
    }
    setPlaces(response.data.places);
    if (!response.data.places.length) {
      setNote({
        error: false,
        text: 'Nothing found. Try the street and area, or click the map where the branch is.',
      });
    }
  };

  // no pin yet: look up the typed address once, to start from
  useEffect(() => {
    if (saved || asked.current || (data.address || '').trim().length < 3)
      return;
    asked.current = true;
    searchPlacesService(data.address.trim()).then((response) => {
      if (!response.error) setPlaces(response.data.places);
    });
  }, [saved, data.address]);

  // a moved pin: suggest its town (until someone types one)
  const movePin = async (next) => {
    setPin(next);
    if (cityTyped) return;
    const response = await reversePlaceService(next.lat, next.lng);
    if (!response.error && response.data.city) setCity(response.data.city);
  };

  const choose = (place) => {
    setPin({ lat: place.lat, lng: place.lng });
    if (!cityTyped && place.city) setCity(place.city);
    setPlaces(null);
  };

  const here = () => {
    if (!navigator.geolocation) {
      setNote({ error: true, text: 'This device cannot share its location.' });
      return;
    }
    setNote({ error: false, text: 'Finding this device…' });
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setNote({
          error: false,
          text: `Found, to about ${Math.round(p.coords.accuracy)} m. Drag the pin if it is off.`,
        });
        movePin({ lat: p.coords.latitude, lng: p.coords.longitude });
      },
      () =>
        setNote({
          error: true,
          text: 'The location was not shared. Search the address or click the map.',
        }),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const save = async () => {
    setBusy(true);
    setNote(null);
    const response = await setBranchLocationService(branchId, {
      ...pin,
      city: city.trim(),
    });
    setBusy(false);
    if (response.error) setNote({ error: true, text: response.error });
    else onSaved(response.data, response.message);
  };

  const remove = async () => {
    const yes = await confirm({
      title: 'Remove the map pin?',
      message:
        'Customers will no longer see this branch on the map, get directions to it, or find it as the closest branch.',
      confirmText: 'Remove',
      danger: true,
    });
    if (!yes) return;
    setBusy(true);
    const response = await setBranchLocationService(branchId, {
      remove: true,
    });
    setBusy(false);
    if (response.error) setNote({ error: true, text: response.error });
    else onSaved(response.data, response.message);
  };

  const unchanged =
    near(pin, saved) && city.trim() === (saved?.city || '').trim();

  return (
    <div className="flex flex-col gap-4 p-3">
      <p className="text-xs text-text-gray">
        Where customers find this branch: the customer app shows it on a map,
        gives directions, and suggests the closest branch.
        {data.showNearby
          ? ' Your store is also suggested to new customers nearby.'
          : ' An admin can also have it suggested to new customers nearby (Home page tab on the overview).'}
      </p>

      <div className="flex flex-col gap-2">
        <label htmlFor="store-address" className="text-sm font-medium">
          Find the address
        </label>
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
        >
          <input
            id="store-address"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Street, area, town"
            maxLength={200}
            className="min-w-0 flex-1 rounded-lg border border-gray-border px-3 py-1.5 text-sm"
          />
          <button type="submit" disabled={busy} className={btn}>
            <FaSearch /> Search
          </button>
          <button type="button" onClick={here} disabled={busy} className={btn}>
            <FaCrosshairs /> Use this device&apos;s location
          </button>
        </form>
        <p className="text-xs text-text-gray">
          &quot;Use this device&apos;s location&quot; works best while standing
          at the branch.
        </p>
        {places?.length > 0 && (
          <ul className="flex flex-col divide-y divide-gray-border rounded-lg border border-gray-border">
            {places.map((p) => (
              <li key={`${p.lat},${p.lng}`}>
                <button
                  type="button"
                  onClick={() => choose(p)}
                  className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-background-1"
                >
                  <FaMapMarkerAlt className="mt-0.5 shrink-0 text-brand-blue" />
                  <span>{p.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <PinMap pin={pin} onChange={movePin} />
      <p className="text-xs text-text-gray">
        {pin
          ? 'Drag the pin, or click the map, to put it exactly on the entrance.'
          : 'Click the map where the branch is to put the pin down.'}
      </p>

      <div className="flex flex-col gap-1">
        <label htmlFor="store-city" className="text-sm font-medium">
          Town or area
        </label>
        <input
          id="store-city"
          value={city}
          maxLength={60}
          onChange={(e) => {
            setCity(e.target.value);
            setCityTyped(true);
          }}
          placeholder="e.g. Lekki"
          className="max-w-xs rounded-lg border border-gray-border px-3 py-1.5 text-sm"
        />
        <span className="text-xs text-text-gray">
          Customers who don&apos;t share their location choose a town to see its
          stores.
        </span>
      </div>

      {note && (
        <p
          className={`text-sm ${note.error ? 'text-red-700' : 'text-text-gray'}`}
        >
          {note.text}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={busy || !pin || unchanged}
          className="rounded-lg bg-brand-blue px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          Save the pin
        </button>
        {saved && (
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-text-gray hover:text-red-700 hover:underline disabled:opacity-50"
          >
            <FaTrashAlt /> Remove the pin
          </button>
        )}
      </div>
    </div>
  );
};

export default StoreLocation;
