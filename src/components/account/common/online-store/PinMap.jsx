'use client';
import React, { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';

/*
  A map with one pin to place (the branch's Location tab). Leaflet with OpenStreetMap tiles; another
  tile service: NEXT_PUBLIC_MAP_TILES (and NEXT_PUBLIC_MAP_ATTRIBUTION).
    pin        { lat, lng } | null
    onChange   ({ lat, lng }) when the pin is dragged or the map is clicked (editable only)
  Without a pin the map opens on Lagos; the first click puts the pin down.
*/
const TILES =
  process.env.NEXT_PUBLIC_MAP_TILES ||
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const LAGOS = [6.5244, 3.3792];

// a pin drawn in CSS (Leaflet's own pin pictures don't survive bundling)
const pinIcon = (L) =>
  L.divIcon({
    className: '',
    html: '<span style="display:block;width:26px;height:26px;border-radius:50% 50% 50% 0;background:#003399;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></span>',
    iconSize: [26, 26],
    iconAnchor: [13, 26],
  });

const PinMap = ({ pin, onChange, editable = true, height = 320 }) => {
  const box = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const leaflet = useRef(null);
  const changed = useRef(onChange);
  const latest = useRef(pin);

  useEffect(() => {
    changed.current = onChange;
    latest.current = pin;
  });

  // put the pin where `p` is (or take it away), and keep it in view
  const place = (p) => {
    const L = leaflet.current;
    const m = map.current;
    if (!L || !m) return;
    if (!p) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (!marker.current) {
      marker.current = L.marker([p.lat, p.lng], {
        icon: pinIcon(L),
        draggable: editable,
      }).addTo(m);
      marker.current.on('dragend', () => {
        const at = marker.current.getLatLng();
        changed.current?.({ lat: at.lat, lng: at.lng });
      });
    } else {
      marker.current.setLatLng([p.lat, p.lng]);
    }
    if (!m.getBounds().contains([p.lat, p.lng]) || m.getZoom() < 14) {
      m.setView([p.lat, p.lng], Math.max(m.getZoom(), 16));
    }
  };

  // the map, once (Leaflet needs the browser, so it loads here)
  useEffect(() => {
    let alive = true;
    import('leaflet').then((mod) => {
      if (!alive || !box.current || map.current) return;
      const L = mod.default || mod;
      leaflet.current = L;
      const p = latest.current;
      const m = L.map(box.current, { scrollWheelZoom: false }).setView(
        p ? [p.lat, p.lng] : LAGOS,
        p ? 16 : 11
      );
      L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
      if (editable) {
        m.on('click', (e) =>
          changed.current?.({ lat: e.latlng.lat, lng: e.latlng.lng })
        );
      }
      map.current = m;
      place(latest.current);
    });
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the pin follows `pin`
  useEffect(() => {
    place(pin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin?.lat, pin?.lng]);

  return (
    <div
      ref={box}
      style={{ height }}
      className="z-0 w-full overflow-hidden rounded-xl border border-gray-border"
      role="application"
      aria-label={
        editable
          ? 'Map: click to place the pin, or drag the pin'
          : 'Map of the branch'
      }
    />
  );
};

export default PinMap;
