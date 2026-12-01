'use client';
import React, {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { FaBarcode, FaCamera, FaTimes } from 'react-icons/fa';

/*
  A product's barcode, three ways:
    - a barcode scanner (USB / Bluetooth): it types the code into the focused box and presses
      Enter. Enter here only ends the scan (it never submits or moves on).
    - typing it in
    - the device camera ("Scan"), where the browser can read barcodes (BarcodeDetector: Chrome,
      Edge, Android). The button does not show where it cannot.
  value / onChange(value): the barcode as text ('' = none)
*/
const canUseCamera = () =>
  typeof window !== 'undefined' &&
  'BarcodeDetector' in window &&
  Boolean(navigator.mediaDevices?.getUserMedia);

const noSubscription = () => () => {};

const BarcodeField = ({ value, onChange, bad = false, hint }) => {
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
        Barcode <span className="font-normal text-text-gray">(optional)</span>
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

// the camera, until a barcode is seen (or closed)
const CameraScanner = ({ onDetected, onClose }) => {
  const videoRef = useRef(null);
  const [error, setError] = useState(null);
  // the latest callbacks, so the camera is not restarted when they change
  const done = useRef({ onDetected, onClose });
  useEffect(() => {
    done.current = { onDetected, onClose };
  });

  useEffect(() => {
    let stream;
    let timer;
    let stopped = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (stopped) return;
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        const detector = new window.BarcodeDetector();
        const look = async () => {
          if (stopped) return;
          try {
            const found = await detector.detect(video);
            const code = found.find((b) => b.rawValue)?.rawValue;
            if (code) {
              done.current.onDetected(code.trim());
              return;
            }
          } catch {
            // a frame that could not be read: try the next one
          }
          timer = setTimeout(look, 250);
        };
        look();
      } catch (err) {
        setError(
          err?.name === 'NotAllowedError'
            ? 'The camera is blocked. Allow it in the browser settings, or use a barcode scanner.'
            : 'Could not open the camera. Use a barcode scanner or type the code instead.'
        );
      }
    })();
    const onKey = (e) => e.key === 'Escape' && done.current.onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Scan a barcode"
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl w-full max-w-md p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-text-black">Scan a barcode</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 text-text-gray hover:text-text-black"
          >
            <FaTimes />
          </button>
        </div>
        {error ? (
          <p className="text-sm text-error">{error}</p>
        ) : (
          <>
            <video
              ref={videoRef}
              muted
              playsInline
              className="w-full aspect-video rounded-lg bg-black object-cover"
            />
            <p className="text-sm text-text-gray">
              Hold the barcode inside the picture, steady and well lit.
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default BarcodeField;
