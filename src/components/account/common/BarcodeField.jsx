'use client';
import React, {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { FaBarcode, FaCamera, FaTimes } from 'react-icons/fa';
import CameraScanner from './CameraScanner';
import { cameraAvailable } from '@/utilities/barcodeReader';

/*
  A product's barcode, three ways:
    - a barcode scanner (USB / Bluetooth): it types the code into the focused box and presses
      Enter. Enter here only ends the scan (it never submits or moves on).
    - typing it in
    - the device camera ("Scan"): built into Chrome, Edge and Android, and loaded for iPhone and
      Firefox (utilities/barcodeReader.jsx). The button does not show without a camera.
  value / onChange(value): the barcode as text ('' = none)
  label: what it is the barcode of (default "Barcode")
*/
const canUseCamera = cameraAvailable;

const noSubscription = () => () => {};

const BarcodeField = ({
  value,
  onChange,
  bad = false,
  hint,
  label = 'Barcode',
}) => {
  const inputRef = useRef(null);
  const inputId = useId();
  const [scanning, setScanning] = useState(false);
  const [justScanned, setJustScanned] = useState(false);

  // read in the browser only (false in the server render)
  const camera = useSyncExternalStore(
    noSubscription,
    canUseCamera,
    () => false
  );

  useEffect(() => {
    if (!justScanned) return undefined;
    const timer = setTimeout(() => setJustScanned(false), 2000);
    return () => clearTimeout(timer);
  }, [justScanned]);

  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={inputId} className="font-medium">
        {label} <span className="font-normal text-text-gray">(optional)</span>
      </label>
      <div className="flex gap-2">
        <span className="relative flex-1 min-w-0">
          <FaBarcode
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-gray"
            aria-hidden
          />
          <input
            ref={inputRef}
            id={inputId}
            value={value || ''}
            onChange={(e) => onChange(e.target.value.replace(/\s+/g, ''))}
            onKeyDown={(e) => {
              // a scanner ends every code with Enter
              if (e.key === 'Enter') {
                e.preventDefault();
                if (value) setJustScanned(true);
              }
            }}
            maxLength={64}
            inputMode="text"
            autoComplete="off"
            spellCheck={false}
            placeholder="Scan with a barcode scanner or type it"
            className={`w-full h-11 rounded-md border pl-9 pr-8 text-text-black bg-white tracking-wide ${bad ? 'border-error' : 'border-gray-border'}`}
          />
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                inputRef.current?.focus();
              }}
              aria-label="Clear the barcode"
              title="Clear"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-text-gray hover:text-error"
            >
              <FaTimes className="text-xs" />
            </button>
          )}
        </span>
        {camera && (
          <button
            type="button"
            onClick={() => setScanning(true)}
            className="h-11 px-3 rounded-md border border-brand-blue text-brand-blue hover:bg-brand-blue hover:text-white flex items-center gap-1 shrink-0"
          >
            <FaCamera /> Scan
          </button>
        )}
      </div>
      {justScanned ? (
        <span className="text-xs text-green-700">Barcode added.</span>
      ) : (
        hint && <span className="text-xs text-error">{hint}</span>
      )}

      {scanning && (
        <CameraScanner
          onDetected={(code) => {
            onChange(code);
            setScanning(false);
            setJustScanned(true);
          }}
          onClose={() => setScanning(false)}
        />
      )}
    </div>
  );
};

export default BarcodeField;
