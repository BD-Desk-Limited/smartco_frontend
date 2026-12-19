import React from 'react';
import { PHONE_HINT } from '@/utilities/verifyInput';

// Under every phone number field: the format expected, before the user types (verifyPhoneNumber).
const PhoneHint = ({ id, className = '' }) => (
  <span id={id} className={`text-xs text-text-gray font-normal ${className}`}>
    {PHONE_HINT}
  </span>
);

export default PhoneHint;
