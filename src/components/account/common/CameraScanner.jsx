'use client';
import React, { useEffect, useRef, useState } from 'react';
import { FaTimes } from 'react-icons/fa';
import { loadBarcodeDetector } from '@/utilities/barcodeReader';

/*
  The device camera, reading barcodes.
    onDetected(code): a barcode was read
    continuous: keep reading (stock counts: scan item after item; the same code is taken again once
      it has left the picture or after a pause), otherwise stop at the first one
    status: a line under the picture (e.g. what the last scan did)
*/
const REPEAT_AFTER_MS = 1500;

const CameraScanner = ({
  onDetected,
  onClose,
  continuous = false,
  status = null,
  title = 'Scan a barcode',
}) => {
  const videoRef = useRef(null);
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(true);
  // the latest callbacks, so the camera is not restarted when they change
  const done = useRef({ onDetected, onClose });
  useEffect(() => {
    done.current = { onDetected, onClose };
  });

  useEffect(() => {
    let stream;
    let timer;
    let stopped = false;
    let last = { code: null, at: 0 };
    (async () => {
      try {
        const Detector = await loadBarcodeDetector();
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (stopped) return;
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        setStarting(false);
        const detector = new Detector();
        const look = async () => {
          if (stopped) return;
          try {
            const found = await detector.detect(video);
            const code = found.find((b) => b.rawValue)?.rawValue?.trim();
            const now = Date.now();
            if (
              code &&
              (code !== last.code || now - last.at > REPEAT_AFTER_MS)
            ) {
              done.current.onDetected(code);
              if (!continuous) return;
            }
            if (code) last = { code, at: now };
            else if (now - last.at > 400) last = { code: null, at: last.at };
          } catch {
            // a frame that could not be read: try the next one
          }
          timer = setTimeout(look, 200);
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
  }, [continuous]);

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl w-full max-w-md p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-text-black">{title}</h2>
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
              {starting
                ? 'Starting the camera…'
                : 'Hold the barcode inside the picture, steady and well lit.'}
            </p>
            {status && (
              <p
                role="status"
                className={`text-sm font-medium ${status.error ? 'text-error' : 'text-green-700'}`}
              >
                {status.text}
              </p>
            )}
            {continuous && (
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-md bg-brand-blue text-white text-sm"
              >
                Done scanning
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default CameraScanner;
