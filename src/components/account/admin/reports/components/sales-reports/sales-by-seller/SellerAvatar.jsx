import React, { useState } from 'react';
import Image from 'next/image';
import { initials } from '@/utilities/stringUtils';

// The seller's profile picture; without one (or when it fails to load), their initials in a circle,
// its colour picked from their id so a seller keeps the same colour.
const COLORS = [
  '#739400',
  '#003399',
  '#EE7D00',
  '#1FA2C4',
  '#8E44AD',
  '#C0392B',
];

const colorOf = (id = '') =>
  COLORS[
    [...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length
  ];

const SellerAvatar = ({ id, name, photo, size = 36 }) => {
  const [failed, setFailed] = useState(false);

  if (photo && !failed) {
    return (
      <Image
        src={photo}
        alt=""
        width={size}
        height={size}
        onError={() => setFailed(true)}
        className="rounded-full object-cover shrink-0 border border-gray-border"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="inline-flex items-center justify-center rounded-full text-white font-semibold shrink-0"
      style={{
        backgroundColor: colorOf(id),
        width: size,
        height: size,
        fontSize: size * 0.38,
      }}
      aria-hidden="true"
    >
      {initials(name, '?')}
    </span>
  );
};

export default SellerAvatar;
